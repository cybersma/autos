import test from 'node:test';
import assert from 'node:assert/strict';

import { mapWorkspaceRole } from '../src/auth.js';
import { buildSessionCookie, decryptJson, encryptJson, signSession } from '../src/crypto.js';
import { datastoreOp, executeFlow, isSafeExternalUrl, normalizeFlowGraph, renderTemplate } from '../src/engine.js';
import { handleRequest } from '../src/index.js';
import { destroyWorkspaceData, exportWorkspaceSnapshot, restoreWorkspaceSnapshot, setWorkspaceLifecycle } from '../src/lifecycle.js';

function createMemoryD1() {
  const tables = new Map([
    ['autos_workspace_settings', []],
    ['autos_users', []],
    ['autos_connections', []],
    ['autos_flows', []],
    ['autos_runs', []],
    ['autos_datastore', []],
  ]);

  function exec(sql, bindings) {
    const q = sql.replace(/\s+/g, ' ').trim();
    if (q.startsWith('SELECT store_key, value_json, expires_at, updated_at FROM autos_datastore WHERE workspace_id = ? AND store_key = ?')) {
      const row = tables.get('autos_datastore').find(r => r.workspace_id === bindings[0] && r.store_key === bindings[1]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT store_key, value_json, expires_at, updated_at FROM autos_datastore WHERE workspace_id = ? ORDER BY')) {
      return { results: tables.get('autos_datastore').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT store_key FROM autos_datastore WHERE workspace_id = ? AND store_key = ?')) {
      const row = tables.get('autos_datastore').find(r => r.workspace_id === bindings[0] && r.store_key === bindings[1]);
      return { results: row ? [{ store_key: row.store_key }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_datastore WHERE workspace_id = ?')) {
      return { results: [{ cnt: tables.get('autos_datastore').filter(r => r.workspace_id === bindings[0]).length }], meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_datastore')) {
      const list = tables.get('autos_datastore');
      const idx = list.findIndex(r => r.workspace_id === bindings[0] && r.store_key === bindings[1]);
      const row = {
        workspace_id: bindings[0],
        store_key: bindings[1],
        value_json: bindings[2],
        expires_at: bindings[3],
        updated_at: bindings[4],
      };
      if (idx >= 0) list[idx] = row;
      else list.push(row);
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('DELETE FROM autos_datastore WHERE workspace_id = ? AND store_key = ?')) {
      const list = tables.get('autos_datastore');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.store_key === bindings[1]));
      tables.set('autos_datastore', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('SELECT lifecycle_status FROM autos_workspace_settings')) {
      const row = tables.get('autos_workspace_settings').find(r => r.workspace_id === bindings[0]);
      return { results: row ? [{ lifecycle_status: row.lifecycle_status }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT workspace_id, lifecycle_status FROM autos_workspace_settings')) {
      const row = tables.get('autos_workspace_settings').find(r => r.workspace_slug === bindings[0]);
      return { results: row ? [{ workspace_id: row.workspace_id, lifecycle_status: row.lifecycle_status }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT next_seq FROM autos_workspace_settings')) {
      const row = tables.get('autos_workspace_settings').find(r => r.workspace_id === bindings[0]);
      return { results: row ? [{ next_seq: row.next_seq }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('UPDATE autos_workspace_settings SET next_seq = ?')) {
      const row = tables.get('autos_workspace_settings').find(r => r.workspace_id === bindings[2]);
      if (row) row.next_seq = bindings[0];
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('INSERT INTO autos_workspace_settings')) {
      const list = tables.get('autos_workspace_settings');
      const idx = list.findIndex(r => r.workspace_id === bindings[0]);
      const row = { workspace_id: bindings[0], workspace_slug: bindings[1] || '', lifecycle_status: bindings[2], site_title: 'CyberSMA Autos', next_seq: 1, updated_at: bindings[3] };
      if (idx >= 0) list[idx] = { ...list[idx], lifecycle_status: row.lifecycle_status, workspace_slug: row.workspace_slug || list[idx].workspace_slug };
      else list.push(row);
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ? AND enabled = 1 AND id != ?')) {
      const cnt = tables.get('autos_flows').filter(r => r.workspace_id === bindings[0] && r.enabled === 1 && r.id !== bindings[1]).length;
      return { results: [{ cnt }], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ? AND enabled = 1')) {
      const cnt = tables.get('autos_flows').filter(r => r.workspace_id === bindings[0] && r.enabled === 1).length;
      return { results: [{ cnt }], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_flows WHERE workspace_id = ?')) {
      return { results: [{ cnt: tables.get('autos_flows').filter(r => r.workspace_id === bindings[0]).length }], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_connections WHERE workspace_id = ?')) {
      return { results: [{ cnt: tables.get('autos_connections').filter(r => r.workspace_id === bindings[0]).length }], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_runs WHERE workspace_id = ? AND created_at >= ?')) {
      const cnt = tables.get('autos_runs').filter(r => r.workspace_id === bindings[0] && Number(r.created_at) >= Number(bindings[1])).length;
      return { results: [{ cnt }], meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_flows')) {
      tables.get('autos_flows').push({
        workspace_id: bindings[0], id: bindings[1], flow_code: bindings[2], name: bindings[3],
        description: bindings[4], enabled: bindings[5], trigger_type: bindings[6],
        trigger_config_json: bindings[7], webhook_token_hash: bindings[8], steps_json: bindings[9],
        run_count: 0, last_run_at: null, last_status: null, created_by: bindings[10],
        created_at: bindings[11], updated_at: bindings[12],
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('SELECT * FROM autos_flows WHERE workspace_id = ? AND id = ?')) {
      const row = tables.get('autos_flows').find(r => r.workspace_id === bindings[0] && r.id === bindings[1]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT id, enabled FROM autos_flows WHERE workspace_id = ? AND id = ?')) {
      const row = tables.get('autos_flows').find(r => r.workspace_id === bindings[0] && r.id === bindings[1]);
      return { results: row ? [{ id: row.id, enabled: row.enabled }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT * FROM autos_flows WHERE workspace_id = ? ORDER BY')) {
      return { results: tables.get('autos_flows').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('UPDATE autos_flows SET enabled = ?')) {
      const row = tables.get('autos_flows').find(r => r.workspace_id === bindings[2] && r.id === bindings[3]);
      if (row) row.enabled = bindings[0];
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('UPDATE autos_flows SET run_count =')) {
      const row = tables.get('autos_flows').find(r => r.workspace_id === bindings[3] && r.id === bindings[4]);
      if (row) { row.run_count = Number(row.run_count || 0) + 1; row.last_run_at = bindings[0]; row.last_status = bindings[1]; }
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('INSERT INTO autos_connections')) {
      tables.get('autos_connections').push({
        workspace_id: bindings[0], id: bindings[1], name: bindings[2], kind: bindings[3],
        config_encrypted: bindings[4], config_iv: bindings[5], created_by: bindings[6],
        created_at: bindings[7], updated_at: bindings[8],
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('SELECT id, name, kind, created_by, created_at, updated_at FROM autos_connections')) {
      return { results: tables.get('autos_connections').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT id, name, kind, config_encrypted, config_iv FROM autos_connections')) {
      const row = tables.get('autos_connections').find(r => r.workspace_id === bindings[0] && r.id === bindings[1]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_runs')) {
      tables.get('autos_runs').push({
        workspace_id: bindings[0], id: bindings[1], flow_id: bindings[2], flow_name: bindings[3],
        trigger_source: bindings[4], status: bindings[5], duration_ms: bindings[6], steps_executed: bindings[7],
        trigger_payload_json: bindings[8], steps_log_json: bindings[9], error_message: bindings[10], created_at: bindings[11],
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('DELETE FROM autos_runs WHERE workspace_id = ? AND created_at < ?')) {
      const list = tables.get('autos_runs');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && Number(r.created_at) < Number(bindings[1])));
      tables.set('autos_runs', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('SELECT * FROM autos_runs WHERE workspace_id = ? ORDER BY')) {
      return { results: tables.get('autos_runs').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    const selectAll = q.match(/^SELECT \* FROM (\w+) WHERE workspace_id = \?$/);
    if (selectAll) {
      return { results: (tables.get(selectAll[1]) || []).filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    const deleteAll = q.match(/^DELETE FROM (\w+) WHERE workspace_id = \?$/);
    if (deleteAll) {
      const list = tables.get(deleteAll[1]) || [];
      const kept = list.filter(r => r.workspace_id !== bindings[0]);
      tables.set(deleteAll[1], kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    const genericInsert = q.match(/^INSERT INTO (\w+) \(([^)]+)\) VALUES/);
    if (genericInsert && tables.has(genericInsert[1])) {
      const cols = genericInsert[2].split(',').map(c => c.trim());
      tables.get(genericInsert[1]).push(Object.fromEntries(cols.map((c, i) => [c, bindings[i]])));
      return { results: [], meta: { changes: 1 } };
    }
    return { results: [], meta: { changes: 0 } };
  }

  return {
    __tables: tables,
    prepare(sql) {
      let args = [];
      return {
        bind(...next) { args = next; return this; },
        async first() { return exec(sql, args).results[0] || null; },
        async all() { return exec(sql, args); },
        async run() { return exec(sql, args); },
        __exec: () => exec(sql, args),
      };
    },
    async batch(stmts) {
      return stmts.map(s => s.__exec());
    },
  };
}

function makeEnv(db, extra = {}) {
  return {
    DB: db,
    ASSETS: { fetch: async () => new Response('autos asset') },
    AUTOS_SESSION_SECRET: 'test-autos-session-secret-0123456789',
    AUTOS_ENCRYPTION_KEY: 'test-autos-encrypt-key-0123456789',
    PORTAL_SERVICE_TOKEN: 'autos-service-token',
    PLATFORM_SSO_SERVICE_TOKEN: 'autos-service-token',
    MAX_ACTIVE_FLOWS: '20',
    MAX_RUNS_PER_DAY: '1000',
    LOG_RETENTION_DAYS: '7',
    PLATFORM_SERVICE: {
      async fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === '/api/internal/mail/send') {
          return new Response(JSON.stringify({ ok: true, provider: 'm365_graph' }), { status: 200 });
        }
        if (u.pathname === '/api/internal/it-asset/tickets') {
          return new Response(JSON.stringify({
            ok: true,
            ticket: { id: 'it-42', ticketCode: 'TCK-2026-0042', title: 'Auto ticket' },
          }), { status: 201 });
        }
        return new Response('ok', { status: 200 });
      },
    },
    ...extra,
  };
}

async function adminCookie(env, wsId = 'ws_mkt', slug = 'mkt') {
  const tok = await signSession({
    userId: 'u1', email: 'admin@cybersma.org', name: 'Admin',
    workspaceId: wsId, workspaceSlug: slug, workspaceRole: 'owner',
    role: mapWorkspaceRole('owner'), exp: Math.floor(Date.now() / 1000) + 3600,
  }, env.AUTOS_SESSION_SECRET);
  return buildSessionCookie(tok).split(';')[0];
}

test('SSRF protection blocks http, localhost, private IPs, and credentials; allows public https', () => {
  assert.equal(isSafeExternalUrl('http://example.com/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://localhost/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://127.0.0.1/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://10.0.0.5/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://192.168.1.1/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(isSafeExternalUrl('https://[::1]/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://user:pass@example.com/hook').ok, false);
  assert.equal(isSafeExternalUrl('https://hooks.slack.com/services/T00/B00/XXX').ok, true);
});

test('AES-256-GCM connection encryption, template rendering, unlimited steps, filter skip, recursion guard, and 7-day pruning', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');

  // Encryption round-trip
  const enc = await encryptJson({ url: 'https://hooks.slack.com/test', bearerToken: 'secret-tok' }, env.AUTOS_ENCRYPTION_KEY);
  assert.ok(!enc.ciphertext.includes('secret-tok'));
  const dec = await decryptJson(enc.ciphertext, enc.iv, env.AUTOS_ENCRYPTION_KEY);
  assert.equal(dec.bearerToken, 'secret-tok');

  // Template rendering
  const rendered = renderTemplate('Hi {{trigger.name}} -> {{steps.0.data.code}}', {
    trigger: { name: 'Mân' },
    steps: [{ data: { code: 'OK' } }],
  });
  assert.equal(rendered, 'Hi Mân -> OK');

  // Seed an old run (> 7 days) to test pruning
  const now = 1_800_000_000;
  db.__tables.get('autos_runs').push({
    workspace_id: 'ws_mkt', id: 'old-run', flow_id: 'f1', flow_name: 'Old',
    trigger_source: 'webhook', status: 'success', duration_ms: 5, steps_executed: 1,
    trigger_payload_json: '{}', steps_log_json: '[]', error_message: '',
    created_at: now - 10 * 86400,
  });

  // Flow with 8 steps (> old 5-step limit -> unlimited steps!)
  const steps = [
    { type: 'transform', name: 'S1', output: { n: '1' } },
    { type: 'transform', name: 'S2', output: { n: '2' } },
    { type: 'transform', name: 'S3', output: { n: '3' } },
    { type: 'transform', name: 'S4', output: { n: '4' } },
    { type: 'transform', name: 'S5', output: { n: '5' } },
    { type: 'transform', name: 'S6', output: { n: '6' } },
    { type: 'send_email', name: 'Email', to: 'admin@cybersma.org', subject: '[Autos] {{trigger.title}}', text: '{{trigger.message}}' },
    { type: 'it_asset_ticket', name: 'Ticket', title: '{{trigger.title}}', description: '{{trigger.message}}', email: 'a@company.com' },
  ];
  const flow = { id: 'f1', flow_code: 'AUT-0001', name: 'Multi-step', steps };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f1', flow_code: 'AUT-0001', name: 'Multi-step', run_count: 0 });

  const runRes = await executeFlow(env, 'ws_mkt', flow, { title: 'Test', message: 'Hello' }, { nowSec: now });
  assert.equal(runRes.ok, true);
  assert.equal(runRes.stepsExecuted, 8);
  assert.equal(db.__tables.get('autos_runs').some(r => r.id === 'old-run'), false);

  // Filter mismatch stops cleanly with skipped status
  const skipped = await executeFlow(env, 'ws_mkt', {
    id: 'f1', name: 'Filtered', steps: [
      { type: 'filter', field: 'trigger.severity', operator: 'equals', value: 'urgent' },
      { type: 'send_email', to: 'admin@cybersma.org', subject: 'No', text: 'No' },
    ],
  }, { severity: 'low' }, { nowSec: now });
  assert.equal(skipped.status, 'skipped');
  assert.equal(skipped.stepsExecuted, 1);

  // Recursion guard rejects depth >= 2
  await assert.rejects(
    () => executeFlow(env, 'ws_mkt', flow, {}, { depth: 2, nowSec: now }),
    err => err.status === 400,
  );
});

test('Autos enforces 20 active flows cap, 1000 runs/day cap, webhook auth, encrypted connections, and snapshot/destroy/restore', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  // Encrypted connection does not leak token in GET
  const connRes = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Slack IT', kind: 'slack', url: 'https://hooks.slack.com/services/T1/B1/X1', bearerToken: 'super-secret' }),
  }), env);
  assert.equal(connRes.status, 201);
  const connList = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', { headers: { cookie } }), env)).json();
  assert.equal(connList.connections[0].bearerToken, undefined);

  // Create 20 active flows, 21st must return 409
  let firstFlow;
  let firstToken;
  for (let i = 1; i <= 20; i += 1) {
    const r = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/flows', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Flow ${i}`,
        enabled: true,
        triggerType: 'webhook',
        steps: [{ type: 'transform', name: 'OK', output: { ok: true } }],
      }),
    }), env);
    assert.equal(r.status, 201);
    const body = await r.json();
    if (i === 1) { firstFlow = body.flow; firstToken = body.webhookToken; }
  }
  const flow21 = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/flows', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Flow 21', enabled: true, triggerType: 'webhook', steps: [] }),
  }), env);
  assert.equal(flow21.status, 409);

  // Webhook rejects bad token, accepts valid token
  const badWh = await handleRequest(new Request(`https://autos-mkt.cybersma.org/wh/${firstFlow.id}`, {
    method: 'POST',
    headers: { 'x-autos-token': 'wrong', 'content-type': 'application/json' },
    body: JSON.stringify({ hello: 'world' }),
  }), env);
  assert.equal(badWh.status, 401);

  const okWh = await handleRequest(new Request(`https://autos-mkt.cybersma.org/wh/${firstFlow.id}`, {
    method: 'POST',
    headers: { 'x-autos-token': firstToken, 'content-type': 'application/json' },
    body: JSON.stringify({ hello: 'world' }),
  }), env);
  assert.equal(okWh.status, 200);

  // Daily 1000 runs cap enforced
  const nowSec = Math.floor(Date.now() / 1000);
  const runs = db.__tables.get('autos_runs');
  while (runs.length < 1000) {
    runs.push({ workspace_id: 'ws_mkt', id: `r-${runs.length}`, flow_id: firstFlow.id, created_at: nowSec });
  }
  await assert.rejects(
    () => executeFlow(env, 'ws_mkt', firstFlow, {}, { nowSec }),
    err => err.status === 429,
  );

  // Snapshot excludes ephemeral autos_runs, destroy wipes all 5 tables
  const snap = await exportWorkspaceSnapshot(db, 'ws_mkt');
  assert.equal(snap.counts.autos_flows, 20);
  assert.equal(snap.counts.autos_connections, 1);
  assert.equal(snap.snapshot.tables.autos_runs, undefined);
  const wiped = await destroyWorkspaceData(db, 'ws_mkt');
  assert.ok(wiped.deletedRows >= 1000);
  assert.equal(db.__tables.get('autos_runs').length, 0);
  const restored = await restoreWorkspaceSnapshot(db, 'ws_mkt', snap.snapshot);
  assert.equal(restored.restoredCounts.autos_flows, 20);
});

test('v2 Graph router, edge filters, fallback branch, and legacy steps normalization', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const now = 1_800_000_000;

  // Legacy linear array normalizes to v2 graph cleanly
  const legacyGraph = normalizeFlowGraph([
    { type: 'transform', name: 'S1', output: { ok: true } },
    { type: 'set_variable', name: 'S2', key: 'flag', value: 'yes' },
  ]);
  assert.equal(legacyGraph.version, 2);
  assert.equal(legacyGraph.nodes.length, 2);
  assert.equal(legacyGraph.edges[0].source, 'trigger');
  assert.equal(legacyGraph.edges[1].source, legacyGraph.nodes[0].id);

  // Router with high/urgent filter branch + fallback branch
  const routerFlow = {
    id: 'f-router',
    name: 'Router Flow',
    graph: {
      version: 2,
      triggerUi: { x: 80, y: 200 },
      nodes: [
        { id: 'r1', type: 'router', name: 'Phân loại', ui: { x: 260, y: 200 }, config: {} },
        { id: 'urg', type: 'transform', name: 'Khẩn cấp', ui: { x: 460, y: 120 }, config: { output: { lane: 'urgent' } } },
        { id: 'norm', type: 'transform', name: 'Thông thường', ui: { x: 460, y: 280 }, config: { output: { lane: 'normal' } } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'r1' },
        { id: 'e2', source: 'r1', target: 'urg', filter: { field: 'trigger.severity', operator: 'in', value: 'high,urgent' } },
        { id: 'e3', source: 'r1', target: 'norm', isFallback: true },
      ],
    },
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-router', name: 'Router Flow', run_count: 0 });

  const highRun = await executeFlow(env, 'ws_mkt', routerFlow, { severity: 'urgent' }, { nowSec: now });
  assert.equal(highRun.ok, true);
  assert.equal(highRun.stepsLog.some(s => s.nodeId === 'urg'), true);
  assert.equal(highRun.stepsLog.some(s => s.nodeId === 'norm'), false);

  const lowRun = await executeFlow(env, 'ws_mkt', routerFlow, { severity: 'low' }, { nowSec: now });
  assert.equal(lowRun.ok, true);
  assert.equal(lowRun.stepsLog.some(s => s.nodeId === 'urg'), false);
  assert.equal(lowRun.stepsLog.some(s => s.nodeId === 'norm'), true);
});

test('v2 Iterator + Aggregator loop, Text Parser, Date/Time, and Set Variable nodes', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const now = 1_800_000_000;

  const flow = {
    id: 'f-iter',
    name: 'Digest Flow',
    graph: {
      version: 2,
      nodes: [
        { id: 'dt', type: 'date_time', name: 'Giờ VN', config: { timezone: 'Asia/Ho_Chi_Minh' } },
        { id: 'tp', type: 'text_parser', name: 'Regex', config: { operation: 'regex_extract', input: '{{trigger.raw}}', pattern: '(TCK-\\d+)' } },
        { id: 'tp2', type: 'text_parser', name: 'Replace', config: { operation: 'replace', input: '{{trigger.raw}}', pattern: 'lỗi', replacement: 'sự cố' } },
        { id: 'tp3', type: 'text_parser', name: 'Split', config: { operation: 'split', input: '{{trigger.tags}}', separator: ',' } },
        { id: 'sv', type: 'set_variable', name: 'Set var', config: { key: 'ticketCode', value: '{{nodes.tp.data.value}}' } },
        { id: 'it', type: 'iterator', name: 'Lặp tags', config: { arrayField: 'nodes.tp3.data.items' } },
        { id: 'fmt', type: 'transform', name: 'Định dạng dòng', config: { output: { line: '{{vars.ticketCode}}#{{index}}:{{item}}' } } },
        { id: 'agg', type: 'aggregator', name: 'Gom digest', config: { separator: ' | ', itemTemplate: '{{item.line}}' } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'dt' },
        { id: 'e2', source: 'dt', target: 'tp' },
        { id: 'e3', source: 'tp', target: 'tp2' },
        { id: 'e4', source: 'tp2', target: 'tp3' },
        { id: 'e5', source: 'tp3', target: 'sv' },
        { id: 'e6', source: 'sv', target: 'it' },
        { id: 'e7', source: 'it', target: 'fmt' },
        { id: 'e8', source: 'fmt', target: 'agg' },
      ],
    },
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-iter', name: 'Digest Flow', run_count: 0 });

  const res = await executeFlow(env, 'ws_mkt', flow, { raw: 'Cảnh báo lỗi TCK-1234', tags: 'vpn, wifi, lan' }, { nowSec: now });
  assert.equal(res.ok, true);
  assert.equal(res.stepsLog.find(s => s.nodeId === 'dt').data.timezone, 'Asia/Ho_Chi_Minh');
  assert.equal(res.stepsLog.find(s => s.nodeId === 'tp').data.value, 'TCK-1234');
  assert.equal(res.stepsLog.find(s => s.nodeId === 'tp2').data.text, 'Cảnh báo sự cố TCK-1234');
  assert.deepEqual(res.stepsLog.find(s => s.nodeId === 'tp3').data.items, ['vpn', 'wifi', 'lan']);
  assert.equal(res.stepsLog.find(s => s.nodeId === 'agg').data.text, 'TCK-1234#0:vpn | TCK-1234#1:wifi | TCK-1234#2:lan');
});

test('Data Store ops (set/get/increment/delete/TTL expiry), /api/datastore CRUD, and snapshot inclusion', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);
  const now = 1_800_000_000;

  // Set with TTL, get, expire, increment, delete
  await datastoreOp(db, 'ws_mkt', { operation: 'set', key: 'dedup:1', value: 'seen', ttlSeconds: 60 }, now);
  const got = await datastoreOp(db, 'ws_mkt', { operation: 'get', key: 'dedup:1' }, now + 10);
  assert.equal(got.exists, true);
  assert.equal(got.value, 'seen');

  const expired = await datastoreOp(db, 'ws_mkt', { operation: 'get', key: 'dedup:1' }, now + 61);
  assert.equal(expired.exists, false);
  assert.equal(expired.value, null);
  assert.equal(expired.expired, true);

  const inc1 = await datastoreOp(db, 'ws_mkt', { operation: 'increment', key: 'cnt:1', delta: 2 }, now);
  const inc2 = await datastoreOp(db, 'ws_mkt', { operation: 'increment', key: 'cnt:1', delta: 3 }, now);
  assert.equal(inc1.value, 2);
  assert.equal(inc2.value, 5);

  const del = await datastoreOp(db, 'ws_mkt', { operation: 'delete', key: 'cnt:1' }, now);
  assert.equal(del.deleted, true);

  // HTTP API CRUD
  const putRes = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/datastore/last_ticket', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ value: { code: 'TCK-9' }, ttlSeconds: 0 }),
  }), env);
  assert.equal(putRes.status, 200);

  const listRes = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/datastore', {
    headers: { cookie },
  }), env)).json();
  assert.equal(listRes.items.length, 1);
  assert.equal(listRes.items[0].key, 'last_ticket');
  assert.equal(listRes.items[0].value.code, 'TCK-9');

  // Snapshot includes autos_datastore
  const snap = await exportWorkspaceSnapshot(db, 'ws_mkt');
  assert.equal(snap.counts.autos_datastore, 1);

  const delRes = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/datastore/last_ticket', {
    method: 'DELETE',
    headers: { cookie },
  }), env);
  assert.equal(delRes.status, 200);
  const listAfter = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/datastore', {
    headers: { cookie },
  }), env)).json();
  assert.equal(listAfter.items.length, 0);
});

test('Node error route (isErrorRoute), onError ignore, and MAX_NODE_EXECUTIONS cycle guard', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const now = 1_800_000_000;

  // Error route catches failed SSRF http_request and sends to fallback node
  const errFlow = {
    id: 'f-err',
    name: 'Error Route Flow',
    graph: {
      version: 2,
      nodes: [
        { id: 'bad', type: 'http_request', name: 'Bad URL', config: { url: 'https://127.0.0.1/boom' } },
        { id: 'okAfter', type: 'transform', name: 'Normal next', config: { output: { ok: true } } },
        { id: 'errHandler', type: 'transform', name: 'Fallback lỗi', config: { output: { caught: '{{error.message}}' } } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'bad' },
        { id: 'e2', source: 'bad', target: 'okAfter' },
        { id: 'e3', source: 'bad', target: 'errHandler', isErrorRoute: true },
      ],
    },
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-err', name: 'Error Route Flow', run_count: 0 });
  const errRes = await executeFlow(env, 'ws_mkt', errFlow, {}, { nowSec: now });
  assert.equal(errRes.ok, true);
  assert.equal(errRes.stepsLog.find(s => s.nodeId === 'bad').status, 'failed');
  assert.equal(errRes.stepsLog.some(s => s.nodeId === 'okAfter'), false);
  assert.equal(errRes.stepsLog.some(s => s.nodeId === 'errHandler'), true);
  assert.ok(errRes.stepsLog.find(s => s.nodeId === 'errHandler').data.caught.includes('SSRF'));

  // onError: 'ignore' continues to next node
  const ignoreFlow = {
    id: 'f-ign',
    name: 'Ignore Flow',
    graph: {
      version: 2,
      nodes: [
        { id: 'bad', type: 'http_request', name: 'Bad URL', onError: 'ignore', config: { url: 'http://insecure.example.com' } },
        { id: 'after', type: 'transform', name: 'Tiếp tục', config: { output: { continued: true } } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'bad' },
        { id: 'e2', source: 'bad', target: 'after' },
      ],
    },
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-ign', name: 'Ignore Flow', run_count: 0 });
  const ignRes = await executeFlow(env, 'ws_mkt', ignoreFlow, {}, { nowSec: now });
  assert.equal(ignRes.ok, true);
  assert.equal(ignRes.stepsLog.some(s => s.nodeId === 'after'), true);

  // Cycle hits MAX_NODE_EXECUTIONS guard cleanly with failed status
  const cycleFlow = {
    id: 'f-cycle',
    name: 'Cycle Flow',
    graph: {
      version: 2,
      nodes: [
        { id: 'a', type: 'transform', name: 'A', config: { output: { a: 1 } } },
        { id: 'b', type: 'transform', name: 'B', config: { output: { b: 2 } } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'a' },
        { id: 'e2', source: 'a', target: 'b' },
        { id: 'e3', source: 'b', target: 'a' },
      ],
    },
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-cycle', name: 'Cycle Flow', run_count: 0 });
  const cycleRes = await executeFlow(env, 'ws_mkt', cycleFlow, {}, { nowSec: now });
  assert.equal(cycleRes.ok, false);
  assert.equal(cycleRes.status, 'failed');
  assert.ok(cycleRes.errorMessage.includes('200'));
});
