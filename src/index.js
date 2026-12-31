import {
  canEditFlows,
  createSsoSessionResponse,
  extractTenantAutosSlug,
  getSession,
  isPortalServiceAuthorized,
  publicAuthMe,
  requestOrigin,
  upsertSsoUser,
  verifyPlatformSsoToken,
} from './auth.js';
import { clearSessionCookie, decryptJson, encryptJson, generateOpaqueId, randomToken, safeEqual, sha256Hex } from './crypto.js';
import { countRunsToday, datastoreOp, executeFlow, getLimits, isSafeExternalUrl, normalizeFlowGraph } from './engine.js';
import {
  destroyWorkspaceData,
  exportWorkspaceSnapshot,
  getWorkspaceLifecycle,
  restoreWorkspaceSnapshot,
  setWorkspaceLifecycle,
} from './lifecycle.js';
import { AUTOS_TEMPLATES } from './templates.js';
import { evaluateScheduleBucket } from './schedule.js';
import { sharedAutosUsage } from './usage.js';
import {
  batchSaveRecords,
  createStore,
  deleteRecords,
  deleteStore,
  getStore,
  listRecords,
  listStores,
  MAX_RECORDS_PER_STORE,
  MAX_STORES_PER_WORKSPACE,
  updateStore,
  upsertRecord,
} from './stores.js';

const APP_VERSION = '0.4.0';
const MAX_VARIABLES_PER_WORKSPACE = 100;
const MAX_VARIABLE_VALUE_BYTES = 4096;
const VAR_KEY_RE = /^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/;
const ALLOWED_TRIGGERS = new Set([
  'manual',
  'webhook',
  'schedule',
  'desk.ticket.created',
  'desk.sla.breached',
  'pulse.monitor.down',
  'pulse.monitor.recovered',
  'it_asset.ticket.created',
]);
const ALLOWED_CONN_KINDS = new Set([
  'slack',
  'teams',
  'telegram',
  'discord',
  'http',
  'n8n',
  'google_sheets',
  'ai_gemini',
  'ai_openai',
]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function healthResponse() {
  return json({
    status: 'ok',
    product: 'autos',
    version: APP_VERSION,
    contractVersion: '1',
    deploymentStatus: 'active',
    db: 'cybersma-saas-shared',
    prefix: 'autos',
    timestamp: new Date().toISOString(),
  });
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function trackUsage(ctx, env, workspaceId, startMs, readRows = 1, writeRows = 0) {
  sharedAutosUsage.record(workspaceId, {
    requests: 1,
    cpuMs: Math.max(1, Date.now() - startMs),
    d1ReadRows: readRows,
    d1WriteRows: writeRows,
  });
  const promise = sharedAutosUsage.maybeFlush(env);
  if (ctx?.waitUntil) ctx.waitUntil(promise);
  else promise.catch(() => {});
}

function parseJsonSafe(raw, fallback) {
  try {
    const parsed = JSON.parse(raw || '');
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function mapFlow(row, origin = '') {
  const rawSteps = parseJsonSafe(row.steps_json, []);
  const graph = normalizeFlowGraph(rawSteps);
  return {
    id: row.id,
    flowCode: row.flow_code,
    name: row.name,
    description: row.description || '',
    enabled: Number(row.enabled || 0) === 1,
    triggerType: row.trigger_type || 'manual',
    triggerConfig: parseJsonSafe(row.trigger_config_json, {}),
    webhookUrl: origin ? `${origin}/wh/${encodeURIComponent(row.id)}` : `/wh/${encodeURIComponent(row.id)}`,
    hasWebhookToken: Boolean(row.webhook_token_hash),
    graph,
    steps: graph.nodes,
    runCount: Number(row.run_count || 0),
    lastRunAt: row.last_run_at ? Number(row.last_run_at) : null,
    lastStatus: row.last_status || null,
    createdBy: row.created_by || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapRun(row) {
  return {
    id: row.id,
    flowId: row.flow_id,
    flowName: row.flow_name || '',
    triggerSource: row.trigger_source || 'manual',
    status: row.status,
    durationMs: Number(row.duration_ms || 0),
    stepsExecuted: Number(row.steps_executed || 0),
    triggerPayload: parseJsonSafe(row.trigger_payload_json, {}),
    stepsLog: parseJsonSafe(row.steps_log_json, []),
    errorMessage: row.error_message || '',
    createdAt: Number(row.created_at || 0),
  };
}

async function requireSession(request, env, { write = false } = {}) {
  const session = await getSession(request, env);
  if (!session) return { error: json({ error: 'Chưa đăng nhập CyberSMA SSO.' }, 401) };
  const lifecycle = await getWorkspaceLifecycle(env.DB, session.workspaceId);
  if (lifecycle !== 'active') return { error: json({ error: `Autos của workspace đang ${lifecycle}.` }, 503) };
  if (write) {
    if (!canEditFlows(session)) return { error: json({ error: 'Tài khoản Viewer chỉ có quyền xem quy trình và nhật ký.' }, 403) };
    const allowed = await sharedAutosUsage.ensureAllowed(env, session.workspaceId);
    if (!allowed) {
      return {
        error: json({
          error: 'Workspace đã chạm 100% hạn mức tài nguyên. Bật x2 hạn mức trong CyberSMA Portal để tiếp tục.',
          errorCode: 'WORKSPACE_QUOTA_EXCEEDED',
        }, 429),
      };
    }
  }
  return { session };
}

async function nextFlowCode(db, workspaceId, nowSec) {
  const settings = await db.prepare(
    'SELECT next_seq FROM autos_workspace_settings WHERE workspace_id = ? LIMIT 1',
  ).bind(workspaceId).first();
  const seq = Math.max(1, Number(settings?.next_seq || 1));
  await db.prepare(
    'UPDATE autos_workspace_settings SET next_seq = ?, updated_at = ? WHERE workspace_id = ?',
  ).bind(seq + 1, nowSec, workspaceId).run();
  return `AUT-${String(seq).padStart(4, '0')}`;
}

async function countActiveFlows(db, workspaceId, excludeId = '') {
  const res = excludeId
    ? await db.prepare('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ? AND enabled = 1 AND id != ?').bind(workspaceId, excludeId).first()
    : await db.prepare('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ? AND enabled = 1').bind(workspaceId).first();
  return Number(res?.cnt || 0);
}

export async function handleRequest(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const startMs = Date.now();

  if (path === '/api/health') return healthResponse();

  // Interactive demo on autos-demo.<domain> serves the exact real Autos UI with in-browser demo-shim.js
  // (zero D1 reads/writes, zero login, zero external calls)
  const isDemoHost = extractTenantAutosSlug(request) === 'demo';
  if ((isDemoHost && request.method === 'GET' && (path === '/' || path === '/demo' || path === '/demo.html'))
    || (request.method === 'GET' && (path === '/demo' || path === '/demo.html'))) {
    if (env.ASSETS) {
      const assetUrl = new URL('/index.html', request.url);
      let res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET', headers: request.headers }));
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (loc) {
          const nextUrl = new URL(loc, request.url);
          res = await env.ASSETS.fetch(new Request(nextUrl.toString(), { method: 'GET', headers: request.headers }));
        }
      }
      const headers = new Headers(res.headers);
      headers.set('cache-control', 'no-store');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return new Response('CyberSMA Autos Demo', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  if (isDemoHost && (path.startsWith('/api/') || path.startsWith('/wh/'))) {
    return json({ error: 'Bản demo chạy dữ liệu giả lập trên trình duyệt.', demo: true }, 403);
  }

  // --- Portal integration endpoints (Service Token) ---
  if (path.startsWith('/api/integrations/portal/')) {
    if (!isPortalServiceAuthorized(request, env)) {
      return json({ error: 'Portal service chưa được xác thực' }, 401);
    }
    if (path === '/api/integrations/portal/health' && request.method === 'GET') return healthResponse();
    const body = await readJson(request);
    const workspaceId = String(body.workspaceId || '').trim();
    try {
      if (path === '/api/integrations/portal/lifecycle' && request.method === 'POST') {
        return json(await setWorkspaceLifecycle(env.DB, workspaceId, String(body.action || 'resume'), String(body.workspaceSlug || '')));
      }
      if (path === '/api/integrations/portal/snapshot' && request.method === 'POST') {
        return json(await exportWorkspaceSnapshot(env.DB, workspaceId, {
          includeSecrets: Boolean(body.includeSecrets),
          secret: env.AUTOS_SESSION_SECRET || '',
        }));
      }
      if (path === '/api/integrations/portal/destroy' && request.method === 'POST') {
        return json(await destroyWorkspaceData(env.DB, workspaceId));
      }
      if (path === '/api/integrations/portal/restore' && request.method === 'POST') {
        return json(await restoreWorkspaceSnapshot(env.DB, workspaceId, body.snapshot, {
          secret: env.AUTOS_SESSION_SECRET || '',
        }));
      }
    } catch (err) {
      return json({ error: err?.message || 'Portal operation failed' }, err?.status || 400);
    }
    return json({ error: 'Not found' }, 404);
  }

  // --- Future cross-SaaS event ingest endpoint (Desk / Pulse / IT Asset) ---
  if (path === '/api/integrations/events/ingest' && request.method === 'POST') {
    if (!isPortalServiceAuthorized(request, env)) {
      return json({ error: 'Event service chưa được xác thực' }, 401);
    }
    const body = await readJson(request);
    const workspaceId = String(body.workspaceId || '').trim();
    const eventType = String(body.eventType || '').trim();
    if (!workspaceId || !eventType) return json({ error: 'Thiếu workspaceId hoặc eventType.' }, 400);
    const lifecycle = await getWorkspaceLifecycle(env.DB, workspaceId);
    if (lifecycle !== 'active') return json({ ok: true, triggered: 0, skipped: lifecycle });
    const depth = Number(request.headers.get('x-cybersma-autos-depth') || 0);
    const flowsRes = await env.DB.prepare(
      'SELECT * FROM autos_flows WHERE workspace_id = ? AND trigger_type = ? AND enabled = 1 LIMIT 20',
    ).bind(workspaceId, eventType).all();
    const flows = flowsRes?.results || [];
    const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, workspaceId);
    const results = [];
    for (const flow of flows) {
      try {
        results.push(await executeFlow(env, workspaceId, flow, body.payload || {}, { triggerSource: eventType, depth, unlimited }));
      } catch (err) {
        results.push({ ok: false, flowId: flow.id, status: 'failed', errorMessage: err?.message || 'error' });
      }
    }
    trackUsage(ctx, env, workspaceId, startMs, 3 + flows.length, results.length * 2);
    return json({ ok: true, triggered: results.length, results });
  }

  // --- Platform Cron Schedule tick (every 5 minutes) ---
  if (path === '/api/integrations/schedule/tick' && request.method === 'POST') {
    if (!isPortalServiceAuthorized(request, env)) {
      return json({ error: 'Schedule service chưa được xác thực' }, 401);
    }
    const body = await readJson(request);
    const nowSec = Number(body.nowSec || Math.floor(Date.now() / 1000));
    const res = await env.DB.prepare(
      "SELECT * FROM autos_flows WHERE trigger_type = 'schedule' AND enabled = 1 LIMIT 50",
    ).all();
    const flows = res?.results || [];
    let triggered = 0;
    let skipped = 0;
    const results = [];
    for (const flow of flows) {
      const lifecycle = await getWorkspaceLifecycle(env.DB, flow.workspace_id);
      if (lifecycle !== 'active') { skipped += 1; continue; }
      const trigCfg = parseJsonSafe(flow.trigger_config_json, {});
      const evalRes = evaluateScheduleBucket(trigCfg, nowSec);
      if (!evalRes.due || flow.last_scheduled_bucket === evalRes.bucket) {
        skipped += 1;
        continue;
      }
      await env.DB.prepare(
        'UPDATE autos_flows SET last_scheduled_bucket = ? WHERE workspace_id = ? AND id = ?',
      ).bind(evalRes.bucket, flow.workspace_id, flow.id).run();
      try {
        const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, flow.workspace_id);
        const out = await executeFlow(env, flow.workspace_id, flow, {
          scheduledAt: new Date(nowSec * 1000).toISOString(),
          localTime: evalRes.localTime,
          bucket: evalRes.bucket,
          mode: trigCfg.mode || 'daily_at',
        }, { triggerSource: 'schedule', nowSec, unlimited });
        triggered += 1;
        results.push({ flowId: flow.id, status: out.status, bucket: evalRes.bucket });
      } catch (err) {
        results.push({ flowId: flow.id, status: 'failed', errorMessage: err?.message || 'error' });
      }
    }
    return json({ ok: true, checked: flows.length, triggered, skipped, results });
  }

  // --- Incoming public webhook endpoint ---
  const whMatch = /^\/wh\/([^/]+)$/.exec(path);
  if (whMatch && request.method === 'POST') {
    const flowId = decodeURIComponent(whMatch[1]);
    const slug = extractTenantAutosSlug(request);
    if (!slug) return json({ error: 'Hostname Autos không hợp lệ.' }, 400);
    const ws = await env.DB.prepare(
      'SELECT workspace_id, lifecycle_status FROM autos_workspace_settings WHERE lower(workspace_slug) = lower(?) LIMIT 1',
    ).bind(slug).first();
    if (!ws || ws.lifecycle_status !== 'active') {
      return json({ error: 'Workspace Autos không hoạt động.' }, 404);
    }
    const flow = await env.DB.prepare(
      'SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1',
    ).bind(ws.workspace_id, flowId).first();
    if (!flow) return json({ error: 'Không tìm thấy quy trình.' }, 404);
    if (Number(flow.enabled || 0) !== 1) return json({ error: 'Quy trình đang tạm tắt.' }, 409);

    const token = String(request.headers.get('x-autos-token') || url.searchParams.get('token') || '').trim();
    if (token) {
      const providedHash = await sha256Hex(token);
      if (!flow.webhook_token_hash || !safeEqual(providedHash, flow.webhook_token_hash)) {
        return json({ error: 'Webhook token không hợp lệ.' }, 401);
      }
    }

    const depth = Number(request.headers.get('x-cybersma-autos-depth') || 0);
    const payload = await readJson(request);
    try {
      const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, ws.workspace_id);
      const result = await executeFlow(env, ws.workspace_id, flow, payload, { triggerSource: 'webhook', depth, unlimited });
      trackUsage(ctx, env, ws.workspace_id, startMs, 3, 3);
      if (result.webhookResponse) {
        const wr = result.webhookResponse;
        const bodyText = typeof wr.body === 'string' ? wr.body : JSON.stringify(wr.body);
        return new Response(bodyText, {
          status: wr.statusCode || 200,
          headers: {
            'content-type': wr.contentType || 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        });
      }
      return json(result, result.ok ? 200 : 502);
    } catch (err) {
      return json({ error: err?.message || 'Lỗi thực thi quy trình.' }, err?.status || 500);
    }
  }

  // --- CyberSMA SSO ---
  if (path === '/__autos_access' && request.method === 'GET') {
    const access = url.searchParams.get('access') || '';
    if (access) {
      return Response.redirect(`${requestOrigin(request)}/__autos_sso_callback?access=${encodeURIComponent(access)}`, 302);
    }
    const startUrl = env.PLATFORM_SSO_START_URL;
    if (!startUrl) return new Response('SSO Platform chưa được cấu hình', { status: 503 });
    const target = new URL(startUrl);
    target.searchParams.set('product', 'autos');
    target.searchParams.set('return_to', `${requestOrigin(request)}/__autos_sso_callback`);
    return Response.redirect(target.toString(), 302);
  }
  if (path === '/__autos_sso_callback' && request.method === 'GET') {
    const access = url.searchParams.get('access') || '';
    if (!access) return Response.redirect(`${requestOrigin(request)}/__autos_access`, 302);
    try {
      const identity = await verifyPlatformSsoToken(access, env);
      const userId = await upsertSsoUser(env.DB, identity);
      return await createSsoSessionResponse(identity, userId, env, '/');
    } catch (err) {
      return new Response(err?.message || 'SSO không thành công', { status: 401 });
    }
  }
  if (path === '/api/auth/me' && request.method === 'GET') {
    return json(publicAuthMe(await getSession(request, env)));
  }
  if (path === '/api/auth/logout' && request.method === 'POST') {
    return new Response(JSON.stringify({ authenticated: false }), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'set-cookie': clearSessionCookie(),
      },
    });
  }

function extractSafeConnectionMeta(kind, config = {}) {
  let host = '';
  if (config?.url) {
    try { host = new URL(config.url).hostname; } catch { host = ''; }
  }
  const authType = kind === 'slack'
    ? (config?.authType || (config?.accessToken ? 'bot_token' : 'webhook'))
    : (config?.authType || '');
  return {
    host,
    authType,
    defaultChannel: config?.defaultChannel || '',
    model: config?.model || '',
    clientEmail: config?.clientEmail || '',
    spreadsheetId: config?.spreadsheetId || '',
    chatId: config?.chatId || '',
    hasSigningSecret: Boolean(config?.signingSecret),
    hasSecret: Boolean(config?.bearerToken || config?.apiKey || config?.privateKeyPem || config?.accessToken || config?.signingSecret),
  };
}

function pemToPkcs8Bytes(pem) {
  const clean = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

// --- Overview & Templates ---
  if (path === '/api/overview' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
    const limits = getLimits(env, { unlimited });
    const nowSec = Math.floor(Date.now() / 1000);
    const sevenDaysAgo = nowSec - 7 * 86400;
    const [activeFlows, runsToday, totalFlowsRes, totalConnsRes, runs7dRes, varsCountRes] = await Promise.all([
      countActiveFlows(env.DB, auth.session.workspaceId),
      countRunsToday(env.DB, auth.session.workspaceId, nowSec),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ?').bind(auth.session.workspaceId).first(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM autos_connections WHERE workspace_id = ?').bind(auth.session.workspaceId).first(),
      env.DB.prepare('SELECT status, duration_ms FROM autos_runs WHERE workspace_id = ? AND created_at >= ? LIMIT 1000').bind(auth.session.workspaceId, sevenDaysAgo).all(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM autos_variables WHERE workspace_id = ?').bind(auth.session.workspaceId).first().catch(() => ({ cnt: 0 })),
    ]);
    const recentRuns = runs7dRes?.results || [];
    const totalRuns7d = recentRuns.length;
    const failedRuns7d = recentRuns.filter(r => r.status === 'failed').length;
    const failureRate = totalRuns7d > 0 ? Math.round((failedRuns7d / totalRuns7d) * 1000) / 10 : 0;
    const avgDurationMs = totalRuns7d > 0
      ? Math.round(recentRuns.reduce((acc, r) => acc + Number(r.duration_ms || 0), 0) / totalRuns7d)
      : 0;
    return json({
      workspaceSlug: auth.session.workspaceSlug || '',
      limits: { ...limits, maxVariables: limits.maxVariables },
      metrics: {
        activeFlows,
        totalFlows: Number(totalFlowsRes?.cnt || 0),
        runsToday,
        connections: Number(totalConnsRes?.cnt || 0),
        variablesCount: Number(varsCountRes?.cnt || 0),
        totalRuns7d,
        failedRuns7d,
        failureRate,
        avgDurationMs,
      },
    });
  }
  if (path === '/api/templates' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    return json({ templates: AUTOS_TEMPLATES });
  }

  // --- Flows CRUD ---
  if (path === '/api/flows' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const res = await env.DB.prepare(
      'SELECT * FROM autos_flows WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT 100',
    ).bind(auth.session.workspaceId).all();
    const origin = requestOrigin(request);
    trackUsage(ctx, env, auth.session.workspaceId, startMs, 5, 0);
    return json({ flows: (res?.results || []).map(row => mapFlow(row, origin)) });
  }

  if (path === '/api/flows' && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const body = await readJson(request);
    const name = String(body.name || '').trim().slice(0, 140);
    if (!name) return json({ error: 'Vui lòng nhập tên quy trình.' }, 400);
    const triggerType = ALLOWED_TRIGGERS.has(body.triggerType) ? body.triggerType : 'webhook';
    const graphToSave = body.graph && typeof body.graph === 'object'
      ? normalizeFlowGraph(body.graph)
      : normalizeFlowGraph(body.steps || []);
    const wantEnabled = Boolean(body.enabled);
    if (wantEnabled) {
      const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
      const limits = getLimits(env, { unlimited });
      const activeCount = await countActiveFlows(env.DB, auth.session.workspaceId);
      if (activeCount >= limits.maxActiveFlows) {
        return json({ error: `Workspace đã đạt giới hạn ${limits.maxActiveFlows} quy trình đang bật.` }, 409);
      }
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const id = generateOpaqueId(16);
    const flowCode = await nextFlowCode(env.DB, auth.session.workspaceId, nowSec);
    const rawWebhookToken = randomToken(24);
    const webhookHash = await sha256Hex(rawWebhookToken);
    await env.DB.prepare(`INSERT INTO autos_flows
      (workspace_id, id, flow_code, name, description, enabled, trigger_type, trigger_config_json, webhook_token_hash, steps_json,
       run_count, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`)
      .bind(
        auth.session.workspaceId, id, flowCode, name, String(body.description || '').trim().slice(0, 400),
        wantEnabled ? 1 : 0, triggerType, JSON.stringify(body.triggerConfig || {}), webhookHash,
        JSON.stringify(graphToSave), auth.session.email, nowSec, nowSec,
      ).run();
    const row = await env.DB.prepare('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
    trackUsage(ctx, env, auth.session.workspaceId, startMs, 2, 2);
    return json({
      ok: true,
      flow: mapFlow(row, requestOrigin(request)),
      webhookToken: rawWebhookToken,
    }, 201);
  }

  const toggleMatch = /^\/api\/flows\/([^/]+)\/toggle$/.exec(path);
  if (toggleMatch && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const id = decodeURIComponent(toggleMatch[1]);
    const existing = await env.DB.prepare('SELECT id, enabled FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
    if (!existing) return json({ error: 'Không tìm thấy quy trình.' }, 404);
    const body = await readJson(request);
    const nextEnabled = body.enabled !== undefined ? Boolean(body.enabled) : Number(existing.enabled || 0) !== 1;
    if (nextEnabled) {
      const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
      const limits = getLimits(env, { unlimited });
      const activeCount = await countActiveFlows(env.DB, auth.session.workspaceId, id);
      if (activeCount >= limits.maxActiveFlows) {
        return json({ error: `Workspace đã đạt giới hạn ${limits.maxActiveFlows} quy trình đang bật.` }, 409);
      }
    }
    await env.DB.prepare('UPDATE autos_flows SET enabled = ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
      .bind(nextEnabled ? 1 : 0, Math.floor(Date.now() / 1000), auth.session.workspaceId, id).run();
    trackUsage(ctx, env, auth.session.workspaceId, startMs, 1, 1);
    return json({ ok: true, id, enabled: nextEnabled });
  }

  const rotateMatch = /^\/api\/flows\/([^/]+)\/rotate-webhook$/.exec(path);
  if (rotateMatch && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const id = decodeURIComponent(rotateMatch[1]);
    const existing = await env.DB.prepare('SELECT id FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
    if (!existing) return json({ error: 'Không tìm thấy quy trình.' }, 404);
    const rawWebhookToken = randomToken(24);
    const webhookHash = await sha256Hex(rawWebhookToken);
    await env.DB.prepare('UPDATE autos_flows SET webhook_token_hash = ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
      .bind(webhookHash, Math.floor(Date.now() / 1000), auth.session.workspaceId, id).run();
    return json({ ok: true, id, webhookToken: rawWebhookToken, webhookUrl: `${requestOrigin(request)}/wh/${encodeURIComponent(id)}` });
  }

  const testMatch = /^\/api\/flows\/([^/]+)\/test$/.exec(path);
  if (testMatch && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const id = decodeURIComponent(testMatch[1]);
    const flow = await env.DB.prepare('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
    if (!flow) return json({ error: 'Không tìm thấy quy trình.' }, 404);
    const body = await readJson(request);
    const payload = body.payload && typeof body.payload === 'object' ? body.payload : {
      title: 'Sự kiện chạy thử từ CyberSMA Autos',
      message: 'Kiểm tra kết nối và các bước trong quy trình.',
      severity: 'high',
      fullName: auth.session.name || 'IT Admin',
      email: auth.session.email,
    };
    try {
      const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
      const result = await executeFlow(env, auth.session.workspaceId, flow, payload, { triggerSource: 'test', depth: 0, unlimited });
      trackUsage(ctx, env, auth.session.workspaceId, startMs, 3, 3);
      return json(result);
    } catch (err) {
      return json({ error: err?.message || 'Lỗi chạy thử quy trình.' }, err?.status || 500);
    }
  }

  const flowMatch = /^\/api\/flows\/([^/]+)$/.exec(path);
  if (flowMatch) {
    const id = decodeURIComponent(flowMatch[1]);
    if (request.method === 'GET') {
      const auth = await requireSession(request, env);
      if (auth.error) return auth.error;
      const row = await env.DB.prepare('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
      if (!row) return json({ error: 'Không tìm thấy quy trình.' }, 404);
      return json({ flow: mapFlow(row, requestOrigin(request)) });
    }
    if (request.method === 'PUT') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      const existing = await env.DB.prepare('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
      if (!existing) return json({ error: 'Không tìm thấy quy trình.' }, 404);
      const body = await readJson(request);
      const name = String(body.name ?? existing.name).trim().slice(0, 140);
      if (!name) return json({ error: 'Tên quy trình không được để trống.' }, 400);
      const triggerType = ALLOWED_TRIGGERS.has(body.triggerType) ? body.triggerType : existing.trigger_type;
      const storedToSave = body.graph && typeof body.graph === 'object'
        ? normalizeFlowGraph(body.graph)
        : (body.steps !== undefined ? normalizeFlowGraph(body.steps) : normalizeFlowGraph(parseJsonSafe(existing.steps_json, [])));
      await env.DB.prepare(`UPDATE autos_flows
        SET name = ?, description = ?, trigger_type = ?, trigger_config_json = ?, steps_json = ?, updated_at = ?
        WHERE workspace_id = ? AND id = ?`)
        .bind(
          name,
          String(body.description ?? existing.description).trim().slice(0, 400),
          triggerType,
          JSON.stringify(body.triggerConfig ?? parseJsonSafe(existing.trigger_config_json, {})),
          JSON.stringify(storedToSave),
          Math.floor(Date.now() / 1000),
          auth.session.workspaceId,
          id,
        ).run();
      const updated = await env.DB.prepare('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ? LIMIT 1').bind(auth.session.workspaceId, id).first();
      trackUsage(ctx, env, auth.session.workspaceId, startMs, 1, 1);
      return json({ ok: true, flow: mapFlow(updated, requestOrigin(request)) });
    }
    if (request.method === 'DELETE') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      await env.DB.batch([
        env.DB.prepare('DELETE FROM autos_runs WHERE workspace_id = ? AND flow_id = ?').bind(auth.session.workspaceId, id),
        env.DB.prepare('DELETE FROM autos_flows WHERE workspace_id = ? AND id = ?').bind(auth.session.workspaceId, id),
      ]);
      trackUsage(ctx, env, auth.session.workspaceId, startMs, 1, 2);
      return json({ ok: true, deleted: true });
    }
  }

  // --- Runs (7-day retention) ---
  if (path === '/api/runs' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const flowId = url.searchParams.get('flowId') || '';
    const res = flowId
      ? await env.DB.prepare('SELECT * FROM autos_runs WHERE workspace_id = ? AND flow_id = ? ORDER BY created_at DESC LIMIT 100').bind(auth.session.workspaceId, flowId).all()
      : await env.DB.prepare('SELECT * FROM autos_runs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100').bind(auth.session.workspaceId).all();
    trackUsage(ctx, env, auth.session.workspaceId, startMs, 10, 0);
    return json({ runs: (res?.results || []).map(mapRun) });
  }

  // --- Data Store (persistent key/value state per workspace) ---
  if (path === '/api/datastore' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const nowSec = Math.floor(Date.now() / 1000);
    const res = await env.DB.prepare(
      'SELECT store_key, value_json, expires_at, updated_at FROM autos_datastore WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT 200',
    ).bind(auth.session.workspaceId).all();
    const items = (res?.results || [])
      .filter(r => !r.expires_at || Number(r.expires_at) > nowSec)
      .map(r => ({
        key: r.store_key,
        value: parseJsonSafe(r.value_json, r.value_json),
        expiresAt: r.expires_at ? Number(r.expires_at) : null,
        updatedAt: Number(r.updated_at || 0),
      }));
    const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
    return json({ items, maxKeys: getLimits(env, { unlimited }).maxDatastoreKeys });
  }
  const dsMatch = /^\/api\/datastore\/([^/]+)$/.exec(path);
  if (dsMatch) {
    const key = decodeURIComponent(dsMatch[1]);
    if (request.method === 'PUT') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      const body = await readJson(request);
      try {
        const result = await datastoreOp(env.DB, auth.session.workspaceId, {
          operation: 'set', key, value: body.value, ttlSeconds: body.ttlSeconds,
        });
        return json({ ok: true, item: result });
      } catch (err) {
        return json({ error: err?.message || 'Không thể lưu khóa Data Store.' }, 400);
      }
    }
    if (request.method === 'DELETE') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      await datastoreOp(env.DB, auth.session.workspaceId, { operation: 'delete', key });
      return json({ ok: true, deleted: true });
    }
  }

  // --- Multi-Table Data Stores (Make.com-style structured tables on Shared D1) ---
  if (path === '/api/stores' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const stores = await listStores(env.DB, auth.session.workspaceId);
    const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
    const limits = getLimits(env, { unlimited });
    return json({ stores, maxStores: limits.maxStores, maxRecordsPerStore: MAX_RECORDS_PER_STORE });
  }
  if (path === '/api/stores' && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const body = await readJson(request);
    try {
      const store = await createStore(env.DB, auth.session.workspaceId, {
        name: body.name,
        description: body.description,
        columns: body.columns,
        createdBy: auth.session.email,
      });
      return json({ ok: true, store }, 201);
    } catch (err) {
      return json({ error: err?.message || 'Không thể tạo bảng dữ liệu.' }, err?.status || 400);
    }
  }
  const storeBatchMatch = /^\/api\/stores\/([^/]+)\/records\/batch$/.exec(path);
  if (storeBatchMatch && request.method === 'PUT') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const storeId = decodeURIComponent(storeBatchMatch[1]);
    const body = await readJson(request);
    try {
      const out = await batchSaveRecords(env.DB, auth.session.workspaceId, storeId, {
        upserts: body.upserts,
        deletes: body.deletes,
      });
      return json({ ok: true, ...out });
    } catch (err) {
      return json({ error: err?.message || 'Không thể lưu thay đổi bảng dữ liệu.' }, err?.status || 400);
    }
  }
  const storeRecKeyMatch = /^\/api\/stores\/([^/]+)\/records\/([^/]+)$/.exec(path);
  if (storeRecKeyMatch && request.method === 'DELETE') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const storeId = decodeURIComponent(storeRecKeyMatch[1]);
    const key = decodeURIComponent(storeRecKeyMatch[2]);
    try {
      const res = await deleteRecords(env.DB, auth.session.workspaceId, storeId, [key]);
      return json({ ok: true, ...res });
    } catch (err) {
      return json({ error: err?.message || 'Không thể xóa dòng.' }, err?.status || 400);
    }
  }
  const storeRecsMatch = /^\/api\/stores\/([^/]+)\/records$/.exec(path);
  if (storeRecsMatch) {
    const storeId = decodeURIComponent(storeRecsMatch[1]);
    if (request.method === 'GET') {
      const auth = await requireSession(request, env);
      if (auth.error) return auth.error;
      try {
        const out = await listRecords(env.DB, auth.session.workspaceId, storeId, {
          q: url.searchParams.get('q') || '',
          column: url.searchParams.get('column') || '',
          operator: url.searchParams.get('operator') || 'equals',
          value: url.searchParams.get('value') || '',
          limit: Number(url.searchParams.get('limit') || 1000),
        });
        return json({ ok: true, ...out });
      } catch (err) {
        return json({ error: err?.message || 'Không thể đọc dòng dữ liệu.' }, err?.status || 400);
      }
    }
    if (request.method === 'POST') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      const body = await readJson(request);
      try {
        const out = await upsertRecord(env.DB, auth.session.workspaceId, storeId, {
          key: body.key,
          data: body.data,
        });
        return json({ ok: true, ...out }, out.created ? 201 : 200);
      } catch (err) {
        return json({ error: err?.message || 'Không thể thêm dòng dữ liệu.' }, err?.status || 400);
      }
    }
  }
  const storeMatch = /^\/api\/stores\/([^/]+)$/.exec(path);
  if (storeMatch) {
    const storeId = decodeURIComponent(storeMatch[1]);
    if (request.method === 'GET') {
      const auth = await requireSession(request, env);
      if (auth.error) return auth.error;
      const store = await getStore(env.DB, auth.session.workspaceId, storeId);
      if (!store) return json({ error: 'Không tìm thấy bảng dữ liệu.' }, 404);
      return json({ store });
    }
    if (request.method === 'PUT') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      const body = await readJson(request);
      try {
        const store = await updateStore(env.DB, auth.session.workspaceId, storeId, {
          name: body.name,
          description: body.description,
          columns: body.columns,
        });
        return json({ ok: true, store });
      } catch (err) {
        return json({ error: err?.message || 'Không thể cập nhật bảng dữ liệu.' }, err?.status || 400);
      }
    }
    if (request.method === 'DELETE') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      try {
        const out = await deleteStore(env.DB, auth.session.workspaceId, storeId);
        return json(out);
      } catch (err) {
        return json({ error: err?.message || 'Không thể xóa bảng dữ liệu.' }, err?.status || 400);
      }
    }
  }

  // --- Workspace Variables (available in every flow via {{vars.<KEY>}}) ---
  if (path === '/api/variables' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const res = await env.DB.prepare(
      'SELECT var_key, var_value, description, updated_by, updated_at FROM autos_variables WHERE workspace_id = ? ORDER BY var_key ASC LIMIT 100',
    ).bind(auth.session.workspaceId).all();
    return json({
      variables: (res?.results || []).map(r => ({
        key: r.var_key,
        value: r.var_value ?? '',
        description: r.description || '',
        updatedBy: r.updated_by || '',
        updatedAt: Number(r.updated_at || 0),
      })),
      maxVariables: getLimits(env, { unlimited: await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId) }).maxVariables,
    });
  }
  const varMatch = /^\/api\/variables\/([^/]+)$/.exec(path);
  if (varMatch) {
    const key = decodeURIComponent(varMatch[1]).trim();
    if (request.method === 'PUT') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      if (!VAR_KEY_RE.test(key)) {
        return json({ error: 'Tên biến chỉ gồm chữ, số, dấu "_", ".", "-" và bắt đầu bằng chữ cái hoặc "_".' }, 400);
      }
      const body = await readJson(request);
      const value = String(body.value ?? '');
      if (new TextEncoder().encode(value).byteLength > MAX_VARIABLE_VALUE_BYTES) {
        return json({ error: 'Giá trị biến vượt quá giới hạn 4 KB.' }, 400);
      }
      const description = String(body.description || '').trim().slice(0, 240);
      const existing = await env.DB.prepare(
        'SELECT var_key FROM autos_variables WHERE workspace_id = ? AND var_key = ? LIMIT 1',
      ).bind(auth.session.workspaceId, key).first();
      if (!existing) {
        const cntRow = await env.DB.prepare(
          'SELECT COUNT(*) AS cnt FROM autos_variables WHERE workspace_id = ?',
        ).bind(auth.session.workspaceId).first();
        const unlimited = await sharedAutosUsage.isUnlimitedSaasLimits(env, auth.session.workspaceId);
        const maxVars = getLimits(env, { unlimited }).maxVariables;
        if (Number(cntRow?.cnt || 0) >= maxVars) {
          return json({ error: `Workspace đã đạt giới hạn ${maxVars} biến môi trường.` }, 409);
        }
      }
      const nowSec = Math.floor(Date.now() / 1000);
      await env.DB.prepare(`INSERT INTO autos_variables (workspace_id, var_key, var_value, description, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(workspace_id, var_key) DO UPDATE SET
          var_value = excluded.var_value,
          description = excluded.description,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at`)
        .bind(auth.session.workspaceId, key, value, description, auth.session.email, nowSec).run();
      trackUsage(ctx, env, auth.session.workspaceId, startMs, 1, 1);
      return json({
        ok: true,
        variable: { key, value, description, updatedBy: auth.session.email, updatedAt: nowSec },
      });
    }
    if (request.method === 'DELETE') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      await env.DB.prepare('DELETE FROM autos_variables WHERE workspace_id = ? AND var_key = ?')
        .bind(auth.session.workspaceId, key).run();
      trackUsage(ctx, env, auth.session.workspaceId, startMs, 1, 1);
      return json({ ok: true, deleted: true });
    }
  }

  // --- Connections / Credentials (AES-256-GCM encrypted at rest; secrets never returned to UI) ---
  if (path === '/api/connections' && request.method === 'GET') {
    const auth = await requireSession(request, env);
    if (auth.error) return auth.error;
    const secret = env.AUTOS_ENCRYPTION_KEY || env.AUTOS_SESSION_SECRET;
    const [res, flowsRes] = await Promise.all([
      env.DB.prepare(
        'SELECT id, name, kind, config_encrypted, config_iv, created_by, created_at, updated_at FROM autos_connections WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 50',
      ).bind(auth.session.workspaceId).all(),
      env.DB.prepare(
        'SELECT id, steps_json FROM autos_flows WHERE workspace_id = ? LIMIT 100',
      ).bind(auth.session.workspaceId).all(),
    ]);
    const flowSteps = (flowsRes?.results || []).map(f => String(f.steps_json || ''));
    const connections = [];
    for (const r of res?.results || []) {
      let meta = { host: '', authType: '', defaultChannel: '', model: '', clientEmail: '', spreadsheetId: '', chatId: '', hasSigningSecret: false, hasSecret: false };
      if (r.config_encrypted && r.config_iv) {
        try {
          const dec = await decryptJson(r.config_encrypted, r.config_iv, secret);
          meta = extractSafeConnectionMeta(r.kind, dec);
        } catch {
          // Ignore decryption issues for legacy entries
        }
      }
      const usedByCount = flowSteps.filter(raw => raw.includes(r.id)).length;
      connections.push({
        id: r.id,
        name: r.name,
        kind: r.kind,
        meta,
        usedByCount,
        createdBy: r.created_by,
        createdAt: Number(r.created_at || 0),
        updatedAt: Number(r.updated_at || 0),
      });
    }
    return json({ connections });
  }
  if (path === '/api/connections' && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const body = await readJson(request);
    const name = String(body.name || '').trim().slice(0, 120);
    const kind = ALLOWED_CONN_KINDS.has(body.kind) ? body.kind : 'http';
    const rawUrl = String(body.url || '').trim();
    const requestedAuthType = String(body.authType || '').trim().toLowerCase();
    const rawAccessToken = String(body.accessToken || '').trim();
    const slackAuthType = kind === 'slack'
      ? (requestedAuthType === 'webhook'
        ? 'webhook'
        : (requestedAuthType === 'bot_token' || rawAccessToken ? 'bot_token' : (rawUrl ? 'webhook' : 'bot_token')))
      : '';
    const isSlackBot = kind === 'slack' && slackAuthType === 'bot_token';
    const isUrlOptional = kind === 'google_sheets' || kind === 'ai_gemini' || kind === 'ai_openai' || isSlackBot;
    if (!name) return json({ error: 'Vui lòng nhập tên kết nối.' }, 400);
    if (isSlackBot && !rawAccessToken) {
      return json({ error: 'Vui lòng nhập Slack Access Token (xoxb-...).' }, 400);
    }
    if (!isUrlOptional && !rawUrl) return json({ error: 'Vui lòng nhập URL HTTPS.' }, 400);

    let safeUrl = '';
    if (rawUrl) {
      const safe = isSafeExternalUrl(rawUrl);
      if (!safe.ok) return json({ error: safe.reason }, 400);
      safeUrl = safe.url;
    }

    const secretPayload = {
      url: safeUrl,
      authType: slackAuthType || requestedAuthType,
      accessToken: rawAccessToken,
      signingSecret: String(body.signingSecret || '').trim(),
      defaultChannel: String(body.defaultChannel || '').trim(),
      bearerToken: String(body.bearerToken || '').trim(),
      chatId: String(body.chatId || '').trim(),
      apiKey: String(body.apiKey || '').trim(),
      model: String(body.model || '').trim(),
      clientEmail: String(body.clientEmail || '').trim(),
      privateKeyPem: String(body.privateKeyPem || '').trim(),
      spreadsheetId: String(body.spreadsheetId || '').trim(),
    };
    if (kind === 'google_sheets' && (!secretPayload.clientEmail || !secretPayload.privateKeyPem)) {
      return json({ error: 'Kết nối Google Sheets cần Service Account Email và Private Key PEM.' }, 400);
    }
    if ((kind === 'ai_gemini' || kind === 'ai_openai') && !secretPayload.apiKey && !secretPayload.bearerToken) {
      return json({ error: 'Vui lòng nhập API Key cho kết nối AI.' }, 400);
    }

    const secret = env.AUTOS_ENCRYPTION_KEY || env.AUTOS_SESSION_SECRET;
    const enc = await encryptJson(secretPayload, secret);
    const id = generateOpaqueId(16);
    const nowSec = Math.floor(Date.now() / 1000);
    await env.DB.prepare(`INSERT INTO autos_connections
      (workspace_id, id, name, kind, config_encrypted, config_iv, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(auth.session.workspaceId, id, name, kind, enc.ciphertext, enc.iv, auth.session.email, nowSec, nowSec).run();
    return json({
      ok: true,
      connection: {
        id, name, kind,
        meta: extractSafeConnectionMeta(kind, secretPayload),
        usedByCount: 0,
        createdBy: auth.session.email,
        createdAt: nowSec,
        updatedAt: nowSec,
      },
    }, 201);
  }
  const connTestMatch = /^\/api\/connections\/([^/]+)\/test$/.exec(path);
  if (connTestMatch && request.method === 'POST') {
    const auth = await requireSession(request, env, { write: true });
    if (auth.error) return auth.error;
    const id = decodeURIComponent(connTestMatch[1]);
    const row = await env.DB.prepare(
      'SELECT id, name, kind, config_encrypted, config_iv FROM autos_connections WHERE workspace_id = ? AND id = ? LIMIT 1',
    ).bind(auth.session.workspaceId, id).first();
    if (!row) return json({ error: 'Không tìm thấy kết nối.' }, 404);
    const t0 = Date.now();
    const secret = env.AUTOS_ENCRYPTION_KEY || env.AUTOS_SESSION_SECRET;
    try {
      const cfg = await decryptJson(row.config_encrypted, row.config_iv, secret);
      let message = 'Cấu hình hợp lệ và giải mã AES-256-GCM thành công.';
      const extraMeta = {};
      if (row.kind === 'slack' && cfg.accessToken) {
        const res = await fetch('https://slack.com/api/auth.test', {
          method: 'POST',
          headers: {
            authorization: `Bearer ${cfg.accessToken}`,
            'content-type': 'application/json; charset=utf-8',
          },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok !== true) {
          throw new Error(`Slack auth.test thất bại (${data?.error || `HTTP ${res.status}`}).`);
        }
        extraMeta.team = data.team || '';
        extraMeta.botUser = data.user || '';
        message = `Kết nối Slack thành công (Workspace: ${data.team || 'Slack'} · Bot: @${data.user || 'bot'}).`;
      } else if (row.kind === 'google_sheets') {
        if (!cfg.clientEmail || !cfg.privateKeyPem) throw new Error('Thiếu Service Account Email hoặc Private Key PEM.');
        await crypto.subtle.importKey(
          'pkcs8',
          pemToPkcs8Bytes(cfg.privateKeyPem),
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
          false,
          ['sign'],
        );
        message = `Khóa RS256 Google Sheets hợp lệ (${cfg.clientEmail}).`;
      } else if (row.kind === 'ai_gemini' || row.kind === 'ai_openai') {
        if (!cfg.apiKey && !cfg.bearerToken) throw new Error('Thiếu API Key.');
        if (cfg.url) {
          const safe = isSafeExternalUrl(cfg.url);
          if (!safe.ok) throw new Error(safe.reason);
        }
        message = `Kết nối AI ${row.kind === 'ai_gemini' ? 'Gemini' : 'OpenAI'} hợp lệ${cfg.model ? ` (${cfg.model})` : ''}.`;
      } else {
        const safe = isSafeExternalUrl(cfg.url || '');
        if (!safe.ok) throw new Error(safe.reason);
        if (row.kind === 'telegram' && !cfg.chatId) throw new Error('Thiếu Telegram Chat ID.');
        message = `URL HTTPS hợp lệ (${new URL(safe.url).hostname}), bảo vệ SSRF đạt chuẩn.`;
      }
      return json({ ok: true, message, ...extraMeta, latencyMs: Math.max(1, Date.now() - t0) });
    } catch (err) {
      return json({ ok: false, error: err?.message || 'Kiểm tra kết nối thất bại.', latencyMs: Math.max(1, Date.now() - t0) }, 400);
    }
  }
  const connMatch = /^\/api\/connections\/([^/]+)$/.exec(path);
  if (connMatch) {
    const id = decodeURIComponent(connMatch[1]);
    if (request.method === 'PUT') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      const existing = await env.DB.prepare(
        'SELECT id, name, kind, config_encrypted, config_iv, created_by, created_at FROM autos_connections WHERE workspace_id = ? AND id = ? LIMIT 1',
      ).bind(auth.session.workspaceId, id).first();
      if (!existing) return json({ error: 'Không tìm thấy kết nối.' }, 404);
      const body = await readJson(request);
      const name = String(body.name ?? existing.name).trim().slice(0, 120);
      if (!name) return json({ error: 'Tên kết nối không được để trống.' }, 400);
      const secret = env.AUTOS_ENCRYPTION_KEY || env.AUTOS_SESSION_SECRET;
      const prevCfg = await decryptJson(existing.config_encrypted, existing.config_iv, secret).catch(() => ({}));
      const rawUrl = body.url !== undefined ? String(body.url || '').trim() : String(prevCfg.url || '');
      const prevAuthType = prevCfg.authType || (prevCfg.accessToken ? 'bot_token' : 'webhook');
      const requestedAuthType = String(body.authType || '').trim().toLowerCase();
      const nextAuthType = existing.kind === 'slack'
        ? (requestedAuthType === 'webhook' || requestedAuthType === 'bot_token'
          ? requestedAuthType
          : (String(body.accessToken || '').trim() ? 'bot_token' : prevAuthType))
        : String(prevCfg.authType || '');
      const isSlackBotNext = existing.kind === 'slack' && nextAuthType === 'bot_token';
      const isUrlOptional = existing.kind === 'google_sheets' || existing.kind === 'ai_gemini' || existing.kind === 'ai_openai' || isSlackBotNext;
      if (!isUrlOptional && !rawUrl) return json({ error: 'Vui lòng nhập URL HTTPS.' }, 400);
      let safeUrl = '';
      if (rawUrl) {
        const safe = isSafeExternalUrl(rawUrl);
        if (!safe.ok) return json({ error: safe.reason }, 400);
        safeUrl = safe.url;
      }
      // Blank secret fields intentionally preserve the previously encrypted secret.
      const merged = {
        url: safeUrl,
        authType: nextAuthType,
        accessToken: String(body.accessToken || '').trim() || String(prevCfg.accessToken || ''),
        signingSecret: String(body.signingSecret || '').trim() || String(prevCfg.signingSecret || ''),
        defaultChannel: body.defaultChannel !== undefined ? String(body.defaultChannel || '').trim() : String(prevCfg.defaultChannel || ''),
        bearerToken: String(body.bearerToken || '').trim() || String(prevCfg.bearerToken || ''),
        chatId: body.chatId !== undefined ? String(body.chatId || '').trim() : String(prevCfg.chatId || ''),
        apiKey: String(body.apiKey || '').trim() || String(prevCfg.apiKey || ''),
        model: body.model !== undefined ? String(body.model || '').trim() : String(prevCfg.model || ''),
        clientEmail: body.clientEmail !== undefined ? String(body.clientEmail || '').trim() : String(prevCfg.clientEmail || ''),
        privateKeyPem: String(body.privateKeyPem || '').trim() || String(prevCfg.privateKeyPem || ''),
        spreadsheetId: body.spreadsheetId !== undefined ? String(body.spreadsheetId || '').trim() : String(prevCfg.spreadsheetId || ''),
      };
      if (isSlackBotNext && !merged.accessToken) {
        return json({ error: 'Vui lòng nhập Slack Access Token (xoxb-...).' }, 400);
      }
      const enc = await encryptJson(merged, secret);
      const nowSec = Math.floor(Date.now() / 1000);
      await env.DB.prepare(
        'UPDATE autos_connections SET name = ?, config_encrypted = ?, config_iv = ?, updated_at = ? WHERE workspace_id = ? AND id = ?',
      ).bind(name, enc.ciphertext, enc.iv, nowSec, auth.session.workspaceId, id).run();
      return json({
        ok: true,
        connection: {
          id,
          name,
          kind: existing.kind,
          meta: extractSafeConnectionMeta(existing.kind, merged),
          createdBy: existing.created_by,
          createdAt: Number(existing.created_at || 0),
          updatedAt: nowSec,
        },
      });
    }
    if (request.method === 'DELETE') {
      const auth = await requireSession(request, env, { write: true });
      if (auth.error) return auth.error;
      await env.DB.prepare('DELETE FROM autos_connections WHERE workspace_id = ? AND id = ?')
        .bind(auth.session.workspaceId, id).run();
      return json({ ok: true, deleted: true });
    }
  }

  if (path.startsWith('/api/')) return json({ error: 'Not found' }, 404);
  return env.ASSETS.fetch(request);
}

export default {
  fetch: handleRequest,
};
