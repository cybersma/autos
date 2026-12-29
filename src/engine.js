// CyberSMA Autos Flow Execution Engine.
// Free Plan safe: zero Queues/Containers/eval, strict SSRF protection, loop depth guard,
// daily run limit, unlimited steps per flow, and automatic 7-day log retention.
// Cleanly isolated so future Cloudflare Paid (Queues/Workflows) can wrap executeFlow without changing step handlers.

import { decryptJson } from './crypto.js';

export const MAX_RECURSION_DEPTH = 2;
export const DEFAULT_MAX_ACTIVE_FLOWS = 20;
export const DEFAULT_MAX_RUNS_PER_DAY = 1000;
export const DEFAULT_LOG_RETENTION_DAYS = 7;
export const HTTP_TIMEOUT_MS = 5000;

export const ALLOWED_STEP_TYPES = new Set([
  'filter',
  'transform',
  'send_email',
  'http_request',
  'it_asset_ticket',
]);

export function getLimits(env = {}) {
  return {
    maxActiveFlows: Math.max(1, Number(env.MAX_ACTIVE_FLOWS || DEFAULT_MAX_ACTIVE_FLOWS)),
    maxStepsPerFlow: 0, // 0 = không giới hạn
    maxRunsPerDay: Math.max(1, Number(env.MAX_RUNS_PER_DAY || DEFAULT_MAX_RUNS_PER_DAY)),
    logRetentionDays: Math.max(1, Number(env.LOG_RETENTION_DAYS || DEFAULT_LOG_RETENTION_DAYS)),
  };
}

export function isSafeExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'URL không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Chỉ cho phép giao thức https:// để đảm bảo an toàn.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Không được chứa thông tin đăng nhập trong URL.' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return { ok: false, reason: 'Thiếu hostname.' };
  if (
    host === 'localhost'
    || host.endsWith('.localhost')
    || host.endsWith('.local')
    || host.endsWith('.internal')
  ) {
    return { ok: false, reason: 'Chặn kết nối tới hostname nội bộ (SSRF protection).' };
  }
  // IPv4 checks (private, loopback, link-local, unspecified, CGNAT, multicast)
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 0
      || a === 10
      || a === 127
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || a >= 224
    ) {
      return { ok: false, reason: 'Chặn kết nối tới địa chỉ IP nội bộ/riêng tư (SSRF protection).' };
    }
  }
  // IPv6 loopback / ULA / link-local / unspecified
  if (
    host === '::'
    || host === '::1'
    || host.startsWith('fc')
    || host.startsWith('fd')
    || host.startsWith('fe80:')
    || host.startsWith('::ffff:')
  ) {
    return { ok: false, reason: 'Chặn kết nối tới địa chỉ IPv6 nội bộ (SSRF protection).' };
  }
  return { ok: true, url: parsed.toString() };
}

export function getPathValue(obj, pathStr) {
  const parts = String(pathStr || '').split('.').map(p => p.trim()).filter(Boolean);
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = current[part];
  }
  return current;
}

export function renderTemplate(input, context) {
  if (typeof input === 'string') {
    return input.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key) => {
      const val = getPathValue(context, key);
      if (val === undefined || val === null) return '';
      if (typeof val === 'object') return JSON.stringify(val);
      return String(val);
    });
  }
  if (Array.isArray(input)) return input.map(item => renderTemplate(item, context));
  if (input && typeof input === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = renderTemplate(v, context);
    }
    return out;
  }
  return input;
}

export function evaluateFilter(step, context) {
  const actual = getPathValue(context, step.field || '');
  const op = String(step.operator || 'equals').toLowerCase();
  const expectedRaw = step.value;
  if (op === 'exists') {
    return actual !== undefined && actual !== null && String(actual).trim() !== '';
  }
  if (actual === undefined || actual === null) return false;
  const actualStr = String(actual).trim().toLowerCase();
  const expectedStr = String(expectedRaw ?? '').trim().toLowerCase();
  if (op === 'equals') return actualStr === expectedStr;
  if (op === 'not_equals') return actualStr !== expectedStr;
  if (op === 'contains') return actualStr.includes(expectedStr);
  if (op === 'not_contains') return !actualStr.includes(expectedStr);
  if (op === 'gt') return Number(actual) > Number(expectedRaw);
  if (op === 'lt') return Number(actual) < Number(expectedRaw);
  if (op === 'in') {
    const list = Array.isArray(expectedRaw)
      ? expectedRaw.map(v => String(v).trim().toLowerCase())
      : expectedStr.split(',').map(v => v.trim()).filter(Boolean);
    return list.includes(actualStr);
  }
  return false;
}

function platformFetcher(env, fetchImpl = fetch) {
  if (env.PLATFORM_SERVICE?.fetch) {
    return (url, init = {}) => env.PLATFORM_SERVICE.fetch(new Request(String(url), init));
  }
  return fetchImpl;
}

function platformToken(env) {
  return env.PLATFORM_SSO_SERVICE_TOKEN || env.PORTAL_SERVICE_TOKEN || '';
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function utcDayStartSec(nowSec) {
  const d = new Date(nowSec * 1000);
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000);
}

export async function countRunsToday(db, workspaceId, nowSec = Math.floor(Date.now() / 1000)) {
  const start = utcDayStartSec(nowSec);
  const row = await db.prepare(
    'SELECT COUNT(*) AS cnt FROM autos_runs WHERE workspace_id = ? AND created_at >= ?',
  ).bind(workspaceId, start).first();
  return Number(row?.cnt || 0);
}

async function resolveConnectionConfig(env, workspaceId, connectionId) {
  if (!connectionId) return null;
  const row = await env.DB.prepare(
    'SELECT id, name, kind, config_encrypted, config_iv FROM autos_connections WHERE workspace_id = ? AND id = ? LIMIT 1',
  ).bind(workspaceId, connectionId).first();
  if (!row) throw new Error(`Không tìm thấy kết nối "${connectionId}".`);
  const secret = env.AUTOS_ENCRYPTION_KEY || env.AUTOS_SESSION_SECRET;
  const config = await decryptJson(row.config_encrypted, row.config_iv, secret);
  return { id: row.id, name: row.name, kind: row.kind, config };
}

async function runSingleStep(env, workspaceId, step, context, { depth, fetchImpl }) {
  const type = String(step?.type || '').toLowerCase();
  if (!ALLOWED_STEP_TYPES.has(type)) {
    throw new Error(`Loại bước không được hỗ trợ: "${type}".`);
  }

  if (type === 'filter') {
    const matched = evaluateFilter(step, context);
    return {
      status: matched ? 'success' : 'skipped',
      data: { matched, field: step.field || '', operator: step.operator || 'equals' },
      message: matched ? 'Khớp điều kiện lọc.' : 'Không khớp điều kiện lọc — dừng quy trình.',
    };
  }

  if (type === 'transform') {
    const output = renderTemplate(step.output && typeof step.output === 'object' ? step.output : {}, context);
    return {
      status: 'success',
      data: output,
      message: `Đã tạo ${Object.keys(output).length} trường dữ liệu.`,
    };
  }

  if (type === 'send_email') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối dịch vụ Email dùng chung (PLATFORM_SERVICE).');
    const to = String(renderTemplate(step.to || '', context)).trim();
    const subject = String(renderTemplate(step.subject || `[Autos] ${context.flow.name}`, context)).trim();
    const text = String(renderTemplate(step.text || '', context));
    const html = step.html
      ? String(renderTemplate(step.html, context))
      : `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;padding:18px;border:1px solid #dfe5f0;border-radius:10px;color:#152238"><strong style="color:#c9620f">CyberSMA Autos</strong><h3 style="margin:8px 0">${escapeHtml(subject)}</h3><pre style="white-space:pre-wrap;font-family:inherit;font-size:14px;margin:0">${escapeHtml(text)}</pre></div>`;
    const url = env.PLATFORM_MAIL_URL || 'https://cybersma.org/api/internal/mail/send';
    const res = await platformFetcher(env, fetchImpl)(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-portal-service-token': token },
      body: JSON.stringify({ to, subject, text, html, product: 'autos', purpose: 'autos' }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.ok !== true) {
      throw new Error(body?.message || body?.error || `Gửi email thất bại (HTTP ${res.status}).`);
    }
    return {
      status: 'success',
      data: { to, subject, provider: body.provider || 'm365_graph' },
      message: `Đã gửi email tới ${to}.`,
    };
  }

  if (type === 'it_asset_ticket') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối IT Asset qua PLATFORM_SERVICE.');
    const payload = {
      workspaceId,
      title: String(renderTemplate(step.title || `[Autos] ${context.flow.name}`, context)).trim(),
      description: String(renderTemplate(step.description || '', context)).trim(),
      template: String(step.template || 'STANDARD').toUpperCase(),
      category: String(step.category || 'OTHER').toUpperCase(),
      priority: String(step.priority || 'MEDIUM').toUpperCase(),
      fullName: String(renderTemplate(step.fullName || '', context)).trim(),
      email: String(renderTemplate(step.email || '', context)).trim(),
      createdBy: 'cybersma-autos',
    };
    const url = env.PLATFORM_IT_ASSET_TICKETS_URL || 'https://cybersma.org/api/internal/it-asset/tickets';
    const res = await platformFetcher(env, fetchImpl)(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-portal-service-token': token },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.ok !== true || !body?.ticket?.id) {
      throw new Error(body?.message || body?.error || `Tạo ticket IT Asset thất bại (HTTP ${res.status}).`);
    }
    return {
      status: 'success',
      data: body.ticket,
      message: `Đã tạo ticket IT Asset: ${body.ticket.ticketCode || body.ticket.id}.`,
    };
  }

  if (type === 'http_request') {
    const conn = step.connectionId ? await resolveConnectionConfig(env, workspaceId, step.connectionId) : null;
    const rawUrl = String(renderTemplate(step.url || conn?.config?.url || '', context)).trim();
    const safe = isSafeExternalUrl(rawUrl);
    if (!safe.ok) throw new Error(safe.reason);

    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(step.method || 'POST').toUpperCase())
      ? String(step.method || 'POST').toUpperCase()
      : 'POST';
    const headers = {
      'user-agent': 'CyberSMA-Autos/0.1',
      'x-cybersma-autos-depth': String(depth + 1),
    };
    if (conn?.config?.bearerToken) {
      headers.authorization = `Bearer ${conn.config.bearerToken}`;
    }
    if (conn?.config?.headers && typeof conn.config.headers === 'object') {
      for (const [k, v] of Object.entries(conn.config.headers)) {
        if (k && v !== undefined && v !== null) headers[String(k)] = String(renderTemplate(v, context));
      }
    }
    if (step.headers && typeof step.headers === 'object') {
      for (const [k, v] of Object.entries(step.headers)) {
        if (k && v !== undefined && v !== null) headers[String(k)] = String(renderTemplate(v, context));
      }
    }

    let bodyToSend;
    if (method !== 'GET') {
      if (conn?.kind === 'discord' && step.body && !step.body.content && step.body.text) {
        bodyToSend = JSON.stringify({ content: renderTemplate(step.body.text, context) });
      } else if (conn?.kind === 'telegram' && conn?.config?.chatId) {
        const text = renderTemplate(step.body?.text || context.trigger?.message || context.flow.name, context);
        bodyToSend = JSON.stringify({ chat_id: conn.config.chatId, text });
      } else if (step.body !== undefined) {
        const rendered = renderTemplate(step.body, context);
        bodyToSend = typeof rendered === 'string' ? rendered : JSON.stringify(rendered);
      } else {
        bodyToSend = JSON.stringify(context.trigger || {});
      }
      if (!Object.keys(headers).some(k => k.toLowerCase() === 'content-type')) {
        headers['content-type'] = 'application/json';
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
    try {
      const res = await fetchImpl(safe.url, {
        method,
        headers,
        body: bodyToSend,
        signal: controller.signal,
      });
      const text = await res.text().catch(() => '');
      let parsed = text.slice(0, 1000);
      try { parsed = JSON.parse(text); } catch { /* plain text response */ }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} từ đích ${new URL(safe.url).hostname}`);
      }
      return {
        status: 'success',
        data: { httpStatus: res.status, body: parsed },
        message: `${method} ${new URL(safe.url).hostname} → HTTP ${res.status}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(`Loại bước không hợp lệ: "${type}".`);
}

export async function executeFlow(env, workspaceId, flow, triggerPayload = {}, options = {}) {
  const {
    triggerSource = 'manual',
    depth = 0,
    fetchImpl = fetch,
    nowSec = Math.floor(Date.now() / 1000),
  } = options;
  const limits = getLimits(env);

  if (Number(depth) >= MAX_RECURSION_DEPTH) {
    throw Object.assign(new Error(`Đã chặn vòng lặp đệ quy (độ sâu tối đa ${MAX_RECURSION_DEPTH}).`), { status: 400 });
  }

  const runsToday = await countRunsToday(env.DB, workspaceId, nowSec);
  if (runsToday >= limits.maxRunsPerDay) {
    throw Object.assign(
      new Error(`Workspace đã chạm giới hạn ${limits.maxRunsPerDay} lượt chạy/ngày của CyberSMA Autos.`),
      { status: 429 },
    );
  }

  let steps = [];
  try {
    steps = Array.isArray(flow.steps) ? flow.steps : JSON.parse(flow.steps_json || '[]');
  } catch {
    steps = [];
  }

  const startedAt = Date.now();
  const context = {
    flow: { id: flow.id, name: flow.name, code: flow.flow_code || '' },
    trigger: triggerPayload && typeof triggerPayload === 'object' ? triggerPayload : { value: triggerPayload },
    steps: [],
  };
  const stepsLog = [];
  let finalStatus = 'success';
  let errorMessage = '';

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i] || {};
    const stepStart = Date.now();
    try {
      const outcome = await runSingleStep(env, workspaceId, step, context, { depth, fetchImpl });
      context.steps[i] = { status: outcome.status, data: outcome.data };
      stepsLog.push({
        index: i,
        name: step.name || `Bước ${i + 1}`,
        type: step.type,
        status: outcome.status,
        durationMs: Math.max(0, Date.now() - stepStart),
        message: outcome.message || '',
        data: outcome.data,
      });
      if (outcome.status === 'skipped') {
        finalStatus = 'skipped';
        break;
      }
    } catch (err) {
      finalStatus = 'failed';
      errorMessage = String(err?.message || 'Lỗi thực thi bước.').slice(0, 500);
      stepsLog.push({
        index: i,
        name: step.name || `Bước ${i + 1}`,
        type: step.type || 'unknown',
        status: 'failed',
        durationMs: Math.max(0, Date.now() - stepStart),
        message: errorMessage,
      });
      break;
    }
  }

  const durationMs = Math.max(1, Date.now() - startedAt);
  const runId = crypto.randomUUID();
  const retentionCutoff = nowSec - limits.logRetentionDays * 86400;

  await env.DB.batch([
    env.DB.prepare(`INSERT INTO autos_runs
      (workspace_id, id, flow_id, flow_name, trigger_source, status, duration_ms, steps_executed,
       trigger_payload_json, steps_log_json, error_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        workspaceId, runId, flow.id, flow.name || '', triggerSource, finalStatus, durationMs, stepsLog.length,
        JSON.stringify(context.trigger).slice(0, 8000),
        JSON.stringify(stepsLog).slice(0, 16000),
        errorMessage, nowSec,
      ),
    env.DB.prepare(
      'UPDATE autos_flows SET run_count = COALESCE(run_count, 0) + 1, last_run_at = ?, last_status = ?, updated_at = ? WHERE workspace_id = ? AND id = ?',
    ).bind(nowSec, finalStatus, nowSec, workspaceId, flow.id),
    env.DB.prepare('DELETE FROM autos_runs WHERE workspace_id = ? AND created_at < ?')
      .bind(workspaceId, retentionCutoff),
  ]);

  return {
    ok: finalStatus !== 'failed',
    runId,
    flowId: flow.id,
    status: finalStatus,
    durationMs,
    stepsExecuted: stepsLog.length,
    errorMessage,
    stepsLog,
  };
}
