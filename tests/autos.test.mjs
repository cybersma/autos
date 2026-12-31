import test from 'node:test';
import assert from 'node:assert/strict';

import { getSession, mapWorkspaceRole, verifyPlatformSsoToken } from '../src/auth.js';
import { buildSessionCookie, decryptJson, encryptJson, generateOpaqueId, signSession } from '../src/crypto.js';
import { datastoreOp, executeFlow, getLimits, isSafeExternalUrl, normalizeFlowGraph, renderTemplate } from '../src/engine.js';
import { sharedAutosUsage } from '../src/usage.js';
import { handleRequest } from '../src/index.js';
import { destroyWorkspaceData, exportWorkspaceSnapshot, restoreWorkspaceSnapshot, setWorkspaceLifecycle } from '../src/lifecycle.js';
import { clearSheetsTokenCache } from '../src/nodes-ext.js';
import { evaluateScheduleBucket } from '../src/schedule.js';

function createMemoryD1() {
  const tables = new Map([
    ['autos_workspace_settings', []],
    ['autos_users', []],
    ['autos_connections', []],
    ['autos_flows', []],
    ['autos_runs', []],
    ['autos_datastore', []],
    ['autos_stores', []],
    ['autos_store_records', []],
    ['autos_variables', []],
  ]);

  function exec(sql, bindings) {
    const q = sql.replace(/\s+/g, ' ').trim();
    if (q.startsWith('SELECT id, name, description, columns_json, created_by, created_at, updated_at FROM autos_stores WHERE workspace_id = ? AND id = ?')) {
      const row = tables.get('autos_stores').find(r => r.workspace_id === bindings[0] && r.id === bindings[1]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT id, name, description, columns_json, created_by, created_at, updated_at FROM autos_stores WHERE workspace_id = ?')) {
      return { results: tables.get('autos_stores').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_stores WHERE workspace_id = ?')) {
      return { results: [{ cnt: tables.get('autos_stores').filter(r => r.workspace_id === bindings[0]).length }], meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_stores')) {
      tables.get('autos_stores').push({
        workspace_id: bindings[0], id: bindings[1], name: bindings[2], description: bindings[3],
        columns_json: bindings[4], created_by: bindings[5], created_at: bindings[6], updated_at: bindings[7],
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('UPDATE autos_stores SET name = ?')) {
      const row = tables.get('autos_stores').find(r => r.workspace_id === bindings[4] && r.id === bindings[5]);
      if (row) { row.name = bindings[0]; row.description = bindings[1]; row.columns_json = bindings[2]; row.updated_at = bindings[3]; }
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('UPDATE autos_stores SET updated_at = ?')) {
      const row = tables.get('autos_stores').find(r => r.workspace_id === bindings[1] && r.id === bindings[2]);
      if (row) row.updated_at = bindings[0];
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('DELETE FROM autos_stores WHERE workspace_id = ? AND id = ?')) {
      const list = tables.get('autos_stores');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.id === bindings[1]));
      tables.set('autos_stores', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('SELECT store_id, COUNT(*) AS cnt FROM autos_store_records WHERE workspace_id = ? GROUP BY store_id')) {
      const counts = new Map();
      for (const r of tables.get('autos_store_records').filter(x => x.workspace_id === bindings[0])) {
        counts.set(r.store_id, (counts.get(r.store_id) || 0) + 1);
      }
      return { results: [...counts.entries()].map(([store_id, cnt]) => ({ store_id, cnt })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_store_records WHERE workspace_id = ? AND store_id = ?')) {
      const cnt = tables.get('autos_store_records').filter(r => r.workspace_id === bindings[0] && r.store_id === bindings[1]).length;
      return { results: [{ cnt }], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT record_key, data_json, created_at, updated_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?')) {
      const row = tables.get('autos_store_records').find(r => r.workspace_id === bindings[0] && r.store_id === bindings[1] && r.record_key === bindings[2]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT record_key, data_json, created_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?')) {
      const row = tables.get('autos_store_records').find(r => r.workspace_id === bindings[0] && r.store_id === bindings[1] && r.record_key === bindings[2]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT record_key, created_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?')) {
      const row = tables.get('autos_store_records').find(r => r.workspace_id === bindings[0] && r.store_id === bindings[1] && r.record_key === bindings[2]);
      return { results: row ? [{ record_key: row.record_key, created_at: row.created_at }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT record_key, data_json, created_at, updated_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ?')) {
      const rows = tables.get('autos_store_records').filter(r => r.workspace_id === bindings[0] && r.store_id === bindings[1]);
      return { results: rows.map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_store_records')) {
      const list = tables.get('autos_store_records');
      const idx = list.findIndex(r => r.workspace_id === bindings[0] && r.store_id === bindings[1] && r.record_key === bindings[2]);
      const row = { workspace_id: bindings[0], store_id: bindings[1], record_key: bindings[2], data_json: bindings[3], created_at: bindings[4], updated_at: bindings[5] };
      if (idx >= 0) list[idx] = row;
      else list.push(row);
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('UPDATE autos_store_records SET data_json = ?')) {
      const row = tables.get('autos_store_records').find(r => r.workspace_id === bindings[2] && r.store_id === bindings[3] && r.record_key === bindings[4]);
      if (row) { row.data_json = bindings[0]; row.updated_at = bindings[1]; }
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('DELETE FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?')) {
      const list = tables.get('autos_store_records');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.store_id === bindings[1] && r.record_key === bindings[2]));
      tables.set('autos_store_records', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('DELETE FROM autos_store_records WHERE workspace_id = ? AND store_id = ?')) {
      const list = tables.get('autos_store_records');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.store_id === bindings[1]));
      tables.set('autos_store_records', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('SELECT var_key, var_value, description, updated_by, updated_at FROM autos_variables')) {
      return { results: tables.get('autos_variables').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT var_key, var_value FROM autos_variables')) {
      return { results: tables.get('autos_variables').filter(r => r.workspace_id === bindings[0]).map(r => ({ var_key: r.var_key, var_value: r.var_value })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT var_key FROM autos_variables WHERE workspace_id = ? AND var_key = ?')) {
      const row = tables.get('autos_variables').find(r => r.workspace_id === bindings[0] && r.var_key === bindings[1]);
      return { results: row ? [{ var_key: row.var_key }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT COUNT(*) AS cnt FROM autos_variables WHERE workspace_id = ?')) {
      return { results: [{ cnt: tables.get('autos_variables').filter(r => r.workspace_id === bindings[0]).length }], meta: { changes: 0 } };
    }
    if (q.startsWith('INSERT INTO autos_variables')) {
      const list = tables.get('autos_variables');
      const idx = list.findIndex(r => r.workspace_id === bindings[0] && r.var_key === bindings[1]);
      const row = {
        workspace_id: bindings[0], var_key: bindings[1], var_value: bindings[2],
        description: bindings[3], updated_by: bindings[4], updated_at: bindings[5],
      };
      if (idx >= 0) list[idx] = row;
      else list.push(row);
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith('DELETE FROM autos_variables WHERE workspace_id = ? AND var_key = ?')) {
      const list = tables.get('autos_variables');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.var_key === bindings[1]));
      tables.set('autos_variables', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
    }
    if (q.startsWith('SELECT status, duration_ms FROM autos_runs WHERE workspace_id = ? AND created_at >= ?')) {
      const rows = tables.get('autos_runs').filter(r => r.workspace_id === bindings[0] && Number(r.created_at) >= Number(bindings[1]));
      return { results: rows.map(r => ({ status: r.status, duration_ms: r.duration_ms })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT id, steps_json FROM autos_flows WHERE workspace_id = ?')) {
      const rows = tables.get('autos_flows').filter(r => r.workspace_id === bindings[0]);
      return { results: rows.map(r => ({ id: r.id, steps_json: r.steps_json })), meta: { changes: 0 } };
    }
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
        run_count: 0, last_run_at: null, last_status: null, last_scheduled_bucket: '', created_by: bindings[10],
        created_at: bindings[11], updated_at: bindings[12],
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (q.startsWith("SELECT * FROM autos_flows WHERE trigger_type = 'schedule' AND enabled = 1")) {
      return {
        results: tables.get('autos_flows').filter(r => r.trigger_type === 'schedule' && Number(r.enabled) === 1).map(r => ({ ...r })),
        meta: { changes: 0 },
      };
    }
    if (q.startsWith('UPDATE autos_flows SET last_scheduled_bucket = ?')) {
      const row = tables.get('autos_flows').find(r => r.workspace_id === bindings[1] && r.id === bindings[2]);
      if (row) row.last_scheduled_bucket = bindings[0];
      return { results: [], meta: { changes: row ? 1 : 0 } };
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
    if (q.startsWith('SELECT id, name, kind, config_encrypted, config_iv, created_by, created_at, updated_at FROM autos_connections')) {
      return { results: tables.get('autos_connections').filter(r => r.workspace_id === bindings[0]).map(r => ({ ...r })), meta: { changes: 0 } };
    }
    if (q.startsWith('SELECT id, name, kind, config_encrypted, config_iv, created_by, created_at FROM autos_connections')) {
      const row = tables.get('autos_connections').find(r => r.workspace_id === bindings[0] && r.id === bindings[1]);
      return { results: row ? [{ ...row }] : [], meta: { changes: 0 } };
    }
    if (q.startsWith('UPDATE autos_connections SET name = ?')) {
      const row = tables.get('autos_connections').find(r => r.workspace_id === bindings[4] && r.id === bindings[5]);
      if (row) { row.name = bindings[0]; row.config_encrypted = bindings[1]; row.config_iv = bindings[2]; row.updated_at = bindings[3]; }
      return { results: [], meta: { changes: row ? 1 : 0 } };
    }
    if (q.startsWith('DELETE FROM autos_connections WHERE workspace_id = ? AND id = ?')) {
      const list = tables.get('autos_connections');
      const kept = list.filter(r => !(r.workspace_id === bindings[0] && r.id === bindings[1]));
      tables.set('autos_connections', kept);
      return { results: [], meta: { changes: list.length - kept.length } };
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

  // Webhook allows direct POST via opaque ID, rejects wrong token if supplied, accepts valid token
  const directWh = await handleRequest(new Request(`https://autos-mkt.cybersma.org/wh/${firstFlow.id}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ hello: 'direct' }),
  }), env);
  assert.equal(directWh.status, 200);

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

test('Schedule evaluator + POST /api/integrations/schedule/tick runs once per bucket', async () => {
  // 2026-12-29 01:05:00 UTC === 2026-12-29 08:05:00 Asia/Ho_Chi_Minh (Tuesday = 2)
  const ts = Math.floor(Date.parse('2026-12-29T01:05:00Z') / 1000);
  const dailyDue = evaluateScheduleBucket({ mode: 'daily_at', time: '08:00', timezone: 'Asia/Ho_Chi_Minh' }, ts);
  assert.equal(dailyDue.due, true);
  assert.match(dailyDue.bucket, /^daily:2026-12-29:/);

  const dailyMiss = evaluateScheduleBucket({ mode: 'daily_at', time: '09:00', timezone: 'Asia/Ho_Chi_Minh' }, ts);
  assert.equal(dailyMiss.due, false);

  const weeklyDue = evaluateScheduleBucket({ mode: 'weekly_at', dayOfWeek: 2, time: '08:00', timezone: 'Asia/Ho_Chi_Minh' }, ts);
  assert.equal(weeklyDue.due, true);

  const every15 = evaluateScheduleBucket({ mode: 'every_15m', timezone: 'Asia/Ho_Chi_Minh' }, ts);
  assert.equal(every15.due, true);
  assert.equal(every15.bucket, '15m:2026-12-29:08:00');

  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  db.__tables.get('autos_flows').push({
    workspace_id: 'ws_mkt', id: 'f-sched', flow_code: 'AUT-0099', name: 'Morning Digest',
    enabled: 1, trigger_type: 'schedule',
    trigger_config_json: JSON.stringify({ mode: 'daily_at', time: '08:00', timezone: 'Asia/Ho_Chi_Minh' }),
    steps_json: JSON.stringify([{ type: 'transform', name: 'Ping', output: { ok: true } }]),
    run_count: 0, last_scheduled_bucket: '',
  });

  const unauth = await handleRequest(new Request('https://cybersma-autos.internal/api/integrations/schedule/tick', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nowSec: ts }),
  }), env);
  assert.equal(unauth.status, 401);

  const firstTick = await (await handleRequest(new Request('https://cybersma-autos.internal/api/integrations/schedule/tick', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-portal-service-token': 'autos-service-token' },
    body: JSON.stringify({ nowSec: ts }),
  }), env)).json();
  assert.equal(firstTick.triggered, 1);

  const secondTick = await (await handleRequest(new Request('https://cybersma-autos.internal/api/integrations/schedule/tick', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-portal-service-token': 'autos-service-token' },
    body: JSON.stringify({ nowSec: ts + 300 }),
  }), env)).json();
  assert.equal(secondTick.triggered, 0);
  assert.equal(secondTick.skipped, 1);
});

test('CyberSMA native nodes (it_asset_lookup, docs_search, desk_action) and webhook_response over /wh/:id', async () => {
  const db = createMemoryD1();
  const seen = [];
  const env = makeEnv(db, {
    PLATFORM_SERVICE: {
      async fetch(req) {
        const u = new URL(req.url);
        seen.push(u.pathname);
        if (u.pathname === '/api/internal/it-asset/directory') {
          return new Response(JSON.stringify({ ok: true, employees: [{ fullName: 'Nguyễn A', department: 'IT', status: 'ACTIVE' }] }), { status: 200 });
        }
        if (u.pathname === '/api/internal/docs/search') {
          return new Response(JSON.stringify({ ok: true, items: [{ title: 'VPN guide', url: 'https://docs-mkt.cybersma.org/#vpn' }] }), { status: 200 });
        }
        if (u.pathname === '/api/internal/desk/actions') {
          const b = JSON.parse(await req.text());
          return new Response(JSON.stringify({ ok: true, ticket: { id: 'dk-1', ticketCode: 'DSK-2026-0001' }, action: b.action }), { status: 201 });
        }
        return new Response('ok', { status: 200 });
      },
    },
  });
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  const created = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/flows', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'CyberSMA Mini API',
      enabled: true,
      triggerType: 'webhook',
      graph: {
        version: 2,
        nodes: [
          { id: 'ia', type: 'it_asset_lookup', name: 'Lookup', config: { query: '{{trigger.email}}' } },
          { id: 'dc', type: 'docs_search', name: 'Docs', config: { query: 'vpn' } },
          { id: 'dk', type: 'desk_action', name: 'Desk', config: { action: 'add_comment', ticketCode: 'DSK-1', body: 'hi' } },
          { id: 'wr', type: 'webhook_response', name: 'Reply', config: { statusCode: 202, body: { ok: true, emp: '{{nodes.ia.data.employee.department}}', doc: '{{nodes.dc.data.top.title}}' } } },
        ],
        edges: [
          { id: 'e1', source: 'trigger', target: 'ia' },
          { id: 'e2', source: 'ia', target: 'dc' },
          { id: 'e3', source: 'dc', target: 'dk' },
          { id: 'e4', source: 'dk', target: 'wr' },
        ],
      },
    }),
  }), env)).json();

  const whRes = await handleRequest(new Request(`https://autos-mkt.cybersma.org/wh/${created.flow.id}`, {
    method: 'POST',
    headers: { 'x-autos-token': created.webhookToken, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'a@company.com' }),
  }), env);
  assert.equal(whRes.status, 202);
  const whBody = await whRes.json();
  assert.equal(whBody.emp, 'IT');
  assert.equal(whBody.doc, 'VPN guide');
  assert.deepEqual(seen, ['/api/internal/it-asset/directory', '/api/internal/docs/search', '/api/internal/desk/actions']);
});

test('v0.3.0 universal nodes: chat_notify, html_extract, rss_reader dedup, net_probe, data_format, crypto_util', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const now = 1_800_000_000;
  const chatPayloads = [];

  const mockFetch = async (url, init) => {
    const u = String(url);
    if (u.includes('hooks.teams.example')) { chatPayloads.push({ ch: 'teams', body: JSON.parse(init.body) }); return new Response('1', { status: 200 }); }
    if (u.includes('hooks.slack.com')) { chatPayloads.push({ ch: 'slack', body: JSON.parse(init.body) }); return new Response('ok', { status: 200 }); }
    if (u.includes('api.telegram.org')) { chatPayloads.push({ ch: 'telegram', body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); }
    if (u.includes('example.org/page')) {
      return new Response('<html><head><title>Status Page</title><meta name="description" content="Edge status"></head><body><h1>All Good</h1><span class="price">100k</span></body></html>', { status: 200 });
    }
    if (u.includes('example.org/feed.rss')) {
      return new Response('<rss><channel><item><guid>g1</guid><title>CVE-2026-0001</title><link>https://example.org/1</link><description>Test advisory</description></item></channel></rss>', { status: 200 });
    }
    if (u.includes('cloudflare-dns.com/dns-query')) {
      return new Response(JSON.stringify({ Status: 0, Answer: [{ name: 'cybersma.org', type: 1, TTL: 300, data: '1.2.3.4' }] }), { status: 200 });
    }
    if (u.includes('example.org/health')) {
      return new Response('service ok', { status: 200 });
    }
    return new Response('not found', { status: 404 });
  };

  // Compute real HMAC for verify test
  const enc = new TextEncoder();
  const hKey = await crypto.subtle.importKey('raw', enc.encode('my-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigHex = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', hKey, enc.encode('payload-1'))), b => b.toString(16).padStart(2, '0')).join('');

  const flow = {
    id: 'f-univ', name: 'Universal Flow',
    steps: [
      { type: 'chat_notify', name: 'Teams', channel: 'teams', url: 'https://hooks.teams.example/hook', severity: 'critical', title: 'Alert', message: 'Down!' },
      { type: 'chat_notify', name: 'Slack', channel: 'slack', url: 'https://hooks.slack.com/services/T/B/X', severity: 'warn', title: 'Warn', message: 'Slow' },
      { type: 'chat_notify', name: 'TG', channel: 'telegram', url: 'https://api.telegram.org/botX/sendMessage', chatId: '12345', severity: 'info', title: '<b>Safe</b>', message: 'Hi' },
      { type: 'html_extract', name: 'HTML', url: 'https://example.org/page', selectors: { h1: 'h1', price: '.price' } },
      { type: 'rss_reader', name: 'RSS', url: 'https://example.org/feed.rss', dedup: true, storePrefix: 'cve' },
      { type: 'net_probe', name: 'HTTP Probe', mode: 'http', url: 'https://example.org/health', expectedStatus: 200, containsText: 'service ok' },
      { type: 'net_probe', name: 'DNS Probe', mode: 'dns', domain: 'cybersma.org', recordType: 'A' },
      { type: 'data_format', name: 'Parse JSON', operation: 'json_parse', input: '{"a":1}' },
      { type: 'data_format', name: 'HTML Table', operation: 'html_table', sourceField: 'trigger.rows', columns: 'name,note' },
      { type: 'data_format', name: 'CSV', operation: 'csv_build', sourceField: 'trigger.rows', columns: 'name,note' },
      { type: 'data_format', name: 'MD', operation: 'markdown_html', input: '# Tiêu đề\n- **Đậm** <script>alert(1)</script>' },
      { type: 'crypto_util', name: 'SHA', operation: 'sha256', input: 'abc' },
      { type: 'crypto_util', name: 'HMAC Sign', operation: 'hmac_sha256', input: 'payload-1', secret: 'my-secret' },
      { type: 'crypto_util', name: 'HMAC Verify', operation: 'hmac_verify', input: 'payload-1', secret: 'my-secret', signature: `sha256=${sigHex}` },
    ],
  };
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-univ', name: 'Universal Flow', run_count: 0 });
  const r1 = await executeFlow(env, 'ws_mkt', flow, {
    rows: [{ name: '<img src=x>', note: 'a, "b"' }],
  }, { fetchImpl: mockFetch, nowSec: now });
  assert.equal(r1.ok, true);
  assert.equal(chatPayloads[0].body.attachments[0].content.type, 'AdaptiveCard');
  assert.equal(chatPayloads[1].body.blocks[0].type, 'header');
  assert.ok(chatPayloads[2].body.text.includes('&lt;b&gt;Safe&lt;/b&gt;'));
  assert.equal(r1.stepsLog[3].data.title, 'Status Page');
  assert.deepEqual(r1.stepsLog[3].data.extracted.price, ['100k']);
  assert.equal(r1.stepsLog[4].data.newCount, 1);
  assert.equal(r1.stepsLog[5].data.ok, true);
  assert.deepEqual(r1.stepsLog[6].data.values, ['1.2.3.4']);
  assert.equal(r1.stepsLog[7].data.parsed.a, 1);
  assert.ok(r1.stepsLog[8].data.html.includes('&lt;img src=x&gt;'));
  assert.ok(r1.stepsLog[9].data.csv.includes('"a, ""b"""'));
  assert.ok(r1.stepsLog[10].data.html.includes('&lt;script&gt;'));
  assert.equal(r1.stepsLog[12].data.value, sigHex);
  assert.equal(r1.stepsLog[13].data.valid, true);

  // Second run: RSS dedup sees 0 new items!
  const r2 = await executeFlow(env, 'ws_mkt', { id: 'f-univ', name: 'RSS2', steps: [flow.steps[4]] }, {}, { fetchImpl: mockFetch, nowSec: now + 60 });
  assert.equal(r2.stepsLog[0].data.count, 1);
  assert.equal(r2.stepsLog[0].data.newCount, 0);

  // Bad HMAC fails cleanly
  const badHmac = await executeFlow(env, 'ws_mkt', {
    id: 'f-univ', name: 'Bad HMAC', steps: [{ type: 'crypto_util', operation: 'hmac_verify', input: 'x', secret: 's', signature: 'deadbeef' }],
  }, {}, { nowSec: now });
  assert.equal(badHmac.ok, false);
});

test('Google Sheets WebCrypto RS256 JWT + AI Node (Workers AI quota + BYOK Gemini/OpenAI)', async () => {
  clearSheetsTokenCache();
  const db = createMemoryD1();
  let aiCalls = 0;
  const env = makeEnv(db, {
    MAX_AI_CALLS_PER_DAY: '1',
    AI: {
      async run(model, opts) {
        aiCalls += 1;
        assert.ok(opts.messages.length >= 2);
        return { response: '```json\n{"category":"network","priority":"high","reason":"Mất VPN"}\n```' };
      },
    },
  });
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);
  const now = 1_800_000_000;

  // Generate a real RSA keypair in WebCrypto for Google Sheets JWT signing
  const kp = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
  const pemBody = btoa(String.fromCharCode(...pkcs8)).match(/.{1,64}/g).join('\n');
  const privateKeyPem = `-----BEGIN PRIVATE KEY-----\n${pemBody}\n-----END PRIVATE KEY-----`;

  const gsConn = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Sheets IT', kind: 'google_sheets', clientEmail: 'bot@proj.iam.gserviceaccount.com', privateKeyPem, spreadsheetId: 'sheet-123' }),
  }), env)).json();
  const gemConn = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Gemini', kind: 'ai_gemini', apiKey: 'gem-secret', model: 'gemini-2.0-flash' }),
  }), env)).json();
  const oaiConn = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'OpenAI', kind: 'ai_openai', apiKey: 'sk-secret', model: 'gpt-4o-mini' }),
  }), env)).json();
  assert.equal(gsConn.ok, true);
  assert.equal(gemConn.ok, true);
  assert.equal(oaiConn.ok, true);

  const mockExt = async (url, init) => {
    const u = String(url);
    if (u === 'https://oauth2.googleapis.com/token') {
      assert.ok(String(init.body).includes('assertion='));
      return new Response(JSON.stringify({ access_token: 'gs-tok', expires_in: 3600 }), { status: 200 });
    }
    if (u.includes('sheets.googleapis.com') && u.includes(':append')) {
      return new Response(JSON.stringify({ updates: { updatedRange: 'Sheet1!A2:B2', updatedRows: 1 } }), { status: 200 });
    }
    if (u.includes('sheets.googleapis.com')) {
      return new Response(JSON.stringify({ values: [['Email', 'Dept'], ['a@company.com', 'MKT']] }), { status: 200 });
    }
    if (u.includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Tóm tắt Gemini' }] } }] }), { status: 200 });
    }
    if (u.includes('api.openai.com')) {
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Xin chào từ OpenAI' } }] }), { status: 200 });
    }
    return new Response('unexpected', { status: 500 });
  };

  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-ai', name: 'Sheets & AI', run_count: 0 });
  const res = await executeFlow(env, 'ws_mkt', {
    id: 'f-ai', name: 'Sheets & AI',
    steps: [
      { type: 'google_sheets', operation: 'append_row', connectionId: gsConn.connection.id, range: 'Sheet1!A:B', values: ['a@company.com', 'MKT'] },
      { type: 'google_sheets', operation: 'read_rows', connectionId: gsConn.connection.id, range: 'Sheet1!A:B' },
      { type: 'google_sheets', operation: 'lookup_row', connectionId: gsConn.connection.id, range: 'Sheet1!A:B', matchColumn: 'Email', matchValue: 'a@company.com' },
      { type: 'ai_node', provider: 'workers_ai', task: 'classify', input: 'VPN lỗi' },
      { type: 'ai_node', provider: 'gemini', connectionId: gemConn.connection.id, task: 'summarize', input: 'Long text' },
      { type: 'ai_node', provider: 'openai', connectionId: oaiConn.connection.id, task: 'translate_vi', input: 'Hello world' },
    ],
  }, {}, { fetchImpl: mockExt, nowSec: now });

  assert.equal(res.ok, true);
  assert.equal(res.stepsLog[0].data.updatedRange, 'Sheet1!A2:B2');
  assert.equal(res.stepsLog[1].data.rowCount, 1);
  assert.equal(res.stepsLog[2].data.row.Dept, 'MKT');
  assert.equal(res.stepsLog[3].data.json.category, 'network');
  assert.equal(res.stepsLog[4].data.text, 'Tóm tắt Gemini');
  assert.equal(res.stepsLog[5].data.text, 'Xin chào từ OpenAI');
  assert.equal(aiCalls, 1);

  // Workers AI daily quota (1/day) blocks 2nd call
  const quotaHit = await executeFlow(env, 'ws_mkt', {
    id: 'f-ai', name: 'Quota', steps: [{ type: 'ai_node', provider: 'workers_ai', task: 'summarize', input: 'Again' }],
  }, {}, { fetchImpl: mockExt, nowSec: now });
  assert.equal(quotaHit.ok, false);
  assert.ok(quotaHit.errorMessage.includes('giới hạn'));
});

test('v0.4.0 Overview KPIs, Workspace Variables CRUD + injection, Credentials edit/test/usedByCount, and snapshot', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  // 1. Workspace Variables CRUD & validation
  const badVar = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/variables/123bad', {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ value: 'x' }),
  }), env);
  assert.equal(badVar.status, 400);

  const putVar = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/variables/IT_ALERT_EMAIL', {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ value: 'noc@cybersma.org', description: 'Hộp thư trực IT' }),
  }), env);
  assert.equal(putVar.status, 200);

  const varsList = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/variables', {
    headers: { cookie },
  }), env)).json();
  assert.equal(varsList.variables.length, 1);
  assert.equal(varsList.variables[0].value, 'noc@cybersma.org');

  // Auto-injected into executeFlow via {{vars.IT_ALERT_EMAIL}}
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-var', name: 'Var Flow', run_count: 0 });
  const varRun = await executeFlow(env, 'ws_mkt', {
    id: 'f-var', name: 'Var Flow',
    steps: [{ type: 'transform', name: 'UseVar', output: { target: '{{vars.IT_ALERT_EMAIL}}' } }],
  }, {});
  assert.equal(varRun.ok, true);
  assert.equal(varRun.stepsLog[0].data.target, 'noc@cybersma.org');

  // 2. Credentials safe meta, usedByCount, edit preserves blank secret, and test endpoint
  const createdConn = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Teams IT', kind: 'teams', url: 'https://outlook.office.com/webhook/abc', bearerToken: 'keep-me-secret' }),
  }), env)).json();
  const cid = createdConn.connection.id;

  // Create a flow referencing this connectionId
  await handleRequest(new Request('https://autos-mkt.cybersma.org/api/flows', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Alert Teams', enabled: true, triggerType: 'webhook',
      steps: [{ type: 'chat_notify', name: 'Notify', connectionId: cid, title: 'Hi', message: 'Test' }],
    }),
  }), env);

  const listConns = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    headers: { cookie },
  }), env)).json();
  assert.equal(listConns.connections[0].meta.host, 'outlook.office.com');
  assert.equal(listConns.connections[0].meta.hasSecret, true);
  assert.equal(listConns.connections[0].usedByCount, 1);
  assert.equal(listConns.connections[0].bearerToken, undefined);

  // Edit name with blank bearerToken -> must preserve original encrypted secret!
  const updConn = await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/connections/${cid}`, {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Teams IT (Prod)', url: 'https://outlook.office.com/webhook/abc', bearerToken: '' }),
  }), env);
  assert.equal(updConn.status, 200);
  const rawConn = db.__tables.get('autos_connections').find(r => r.id === cid);
  const decConn = await decryptJson(rawConn.config_encrypted, rawConn.config_iv, env.AUTOS_ENCRYPTION_KEY);
  assert.equal(decConn.bearerToken, 'keep-me-secret');
  assert.equal(rawConn.name, 'Teams IT (Prod)');

  // Test connection endpoint validates URL & SSRF
  const testConn = await (await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/connections/${cid}/test`, {
    method: 'POST', headers: { cookie },
  }), env)).json();
  assert.equal(testConn.ok, true);
  assert.ok(testConn.message.includes('outlook.office.com'));

  // 3. Overview KPIs include 7-day execution metrics & variablesCount
  const ov = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/overview', {
    headers: { cookie },
  }), env)).json();
  assert.equal(ov.metrics.variablesCount, 1);
  assert.equal(ov.metrics.totalRuns7d, 1);
  assert.equal(ov.metrics.failedRuns7d, 0);
  assert.equal(ov.metrics.failureRate, 0);

  // 4. Snapshot includes autos_variables
  const snap = await exportWorkspaceSnapshot(db, 'ws_mkt');
  assert.equal(snap.counts.autos_variables, 1);

  const delVar = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/variables/IT_ALERT_EMAIL', {
    method: 'DELETE', headers: { cookie },
  }), env);
  assert.equal(delVar.status, 200);
});

test('Slack Bot Access Token credential, auth.test, chat.postMessage, and signingSecret HMAC fallback', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  // Rejects bot_token without accessToken
  const missingTok = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Slack Bot Bad', kind: 'slack', authType: 'bot_token' }),
  }), env);
  assert.equal(missingTok.status, 400);

  // Creates Slack Bot Token credential without URL
  const createRes = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Slack CyberSMA Bot',
      kind: 'slack',
      authType: 'bot_token',
      accessToken: 'xoxb-test-token-123',
      signingSecret: 'slack-sign-secret-xyz',
      defaultChannel: '#it-alerts',
    }),
  }), env);
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const cid = created.connection.id;
  assert.equal(created.connection.meta.authType, 'bot_token');
  assert.equal(created.connection.meta.defaultChannel, '#it-alerts');
  assert.equal(created.connection.meta.hasSigningSecret, true);
  assert.equal(created.connection.meta.hasSecret, true);
  assert.equal(created.connection.accessToken, undefined);

  // PUT with blank secrets preserves accessToken and signingSecret
  const updRes = await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/connections/${cid}`, {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Slack Bot Prod', authType: 'bot_token', accessToken: '', signingSecret: '', defaultChannel: 'C0123456' }),
  }), env);
  assert.equal(updRes.status, 200);
  const rawConn = db.__tables.get('autos_connections').find(r => r.id === cid);
  const decConn = await decryptJson(rawConn.config_encrypted, rawConn.config_iv, env.AUTOS_ENCRYPTION_KEY);
  assert.equal(decConn.accessToken, 'xoxb-test-token-123');
  assert.equal(decConn.signingSecret, 'slack-sign-secret-xyz');
  assert.equal(decConn.defaultChannel, 'C0123456');

  // POST /api/connections/:id/test calls real slack.com/api/auth.test
  const origFetch = globalThis.fetch;
  let seenAuthHeader = '';
  let slackOkMode = true;
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://slack.com/api/auth.test');
    seenAuthHeader = init?.headers?.authorization || '';
    if (slackOkMode) {
      return new Response(JSON.stringify({ ok: true, team: 'CyberSMA HQ', user: 'autos_bot' }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false, error: 'invalid_auth' }), { status: 200 });
  };
  try {
    const okTest = await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/connections/${cid}/test`, {
      method: 'POST', headers: { cookie },
    }), env);
    assert.equal(okTest.status, 200);
    const okBody = await okTest.json();
    assert.equal(okBody.ok, true);
    assert.equal(okBody.team, 'CyberSMA HQ');
    assert.equal(okBody.botUser, 'autos_bot');
    assert.equal(seenAuthHeader, 'Bearer xoxb-test-token-123');

    slackOkMode = false;
    const failTest = await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/connections/${cid}/test`, {
      method: 'POST', headers: { cookie },
    }), env);
    assert.equal(failTest.status, 400);
    const failBody = await failTest.json();
    assert.equal(failBody.ok, false);
    assert.ok(failBody.error.includes('invalid_auth'));
  } finally {
    globalThis.fetch = origFetch;
  }

  // chat_notify uses slack.com/api/chat.postMessage with Bearer token + channel fallback
  const enc = new TextEncoder();
  const hKey = await crypto.subtle.importKey('raw', enc.encode('slack-sign-secret-xyz'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigHex = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', hKey, enc.encode('evt-1'))), b => b.toString(16).padStart(2, '0')).join('');

  let postPayload = null;
  let postAuth = '';
  let postOk = true;
  const mockSlackFetch = async (url, init) => {
    assert.equal(String(url), 'https://slack.com/api/chat.postMessage');
    postAuth = init?.headers?.authorization || '';
    postPayload = JSON.parse(init.body);
    if (postOk) {
      return new Response(JSON.stringify({ ok: true, channel: postPayload.channel, ts: '1700000.123', message: { text: postPayload.text, bot_id: 'B1' } }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false, error: 'channel_not_found' }), { status: 200 });
  };

  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-slack', name: 'Slack Bot Flow', run_count: 0 });
  const runOk = await executeFlow(env, 'ws_mkt', {
    id: 'f-slack', name: 'Slack Bot Flow',
    steps: [
      { type: 'crypto_util', name: 'Verify Slack Sig', operation: 'hmac_verify', connectionId: cid, input: 'evt-1', signature: `sha256=${sigHex}` },
      { type: 'chat_notify', name: 'Post Slack', connectionId: cid, channel: 'slack', severity: 'critical', title: 'Alert', message: 'Server down' },
    ],
  }, {}, { fetchImpl: mockSlackFetch });
  assert.equal(runOk.ok, true);
  assert.equal(runOk.stepsLog[0].data.valid, true);
  assert.equal(postAuth, 'Bearer xoxb-test-token-123');
  assert.equal(postPayload.channel, 'C0123456');
  assert.equal(postPayload.blocks[0].type, 'header');
  assert.equal(runOk.stepsLog[1].data.ok, true);
  assert.equal(runOk.stepsLog[1].data.channel, 'C0123456');
  assert.equal(runOk.stepsLog[1].data.mode, 'bot_token');

  // Simple Text Message + threadTs (matching n8n)
  const runText = await executeFlow(env, 'ws_mkt', {
    id: 'f-slack', name: 'Slack Text Flow',
    steps: [
      { type: 'chat_notify', name: 'Simple Slack', connectionId: cid, channel: 'slack', messageType: 'text', slackChannel: 'C0C932XEAMP', message: 'Email đã được tạo.', threadTs: '1700000.001' },
    ],
  }, {}, { fetchImpl: mockSlackFetch });
  assert.equal(runText.ok, true);
  assert.equal(postPayload.channel, 'C0C932XEAMP');
  assert.equal(postPayload.text, 'Email đã được tạo.');
  assert.equal(postPayload.thread_ts, '1700000.001');
  assert.equal(postPayload.blocks, undefined);
  assert.equal(runText.stepsLog[0].data.message.bot_id, 'B1');

  // not_in_channel -> auto conversations.join succeeds -> retry chat.postMessage succeeds
  let attempt = 0;
  const calls = [];
  const joinOkFetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).endsWith('/chat.postMessage')) {
      attempt += 1;
      if (attempt === 1) return new Response(JSON.stringify({ ok: false, error: 'not_in_channel' }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, channel: 'C0JOINED', ts: '1700001.234', message: { text: 'ok' } }), { status: 200 });
    }
    if (String(url).endsWith('/conversations.join')) {
      assert.equal(JSON.parse(init.body).channel, 'C0JOINED');
      return new Response(JSON.stringify({ ok: true, channel: { id: 'C0JOINED' } }), { status: 200 });
    }
    throw new Error(`Unexpected URL ${url}`);
  };
  const runJoinOk = await executeFlow(env, 'ws_mkt', {
    id: 'f-slack', name: 'Slack Auto Join',
    steps: [{ type: 'chat_notify', name: 'Join & Post', connectionId: cid, channel: 'slack', messageType: 'text', slackChannel: 'C0JOINED', message: 'Hello' }],
  }, {}, { fetchImpl: joinOkFetch });
  assert.equal(runJoinOk.ok, true);
  assert.deepEqual(calls, [
    'https://slack.com/api/chat.postMessage',
    'https://slack.com/api/conversations.join',
    'https://slack.com/api/chat.postMessage',
  ]);

  // not_in_channel when conversations.join fails -> clear /invite error message
  const joinFailFetch = async url => {
    if (String(url).endsWith('/chat.postMessage')) {
      return new Response(JSON.stringify({ ok: false, error: 'not_in_channel' }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false, error: 'missing_scope' }), { status: 200 });
  };
  const runJoinFail = await executeFlow(env, 'ws_mkt', {
    id: 'f-slack', name: 'Slack Join Fail',
    steps: [{ type: 'chat_notify', name: 'Post', connectionId: cid, channel: 'slack', slackChannel: 'C0D0RF8D17Y', message: 'Hello' }],
  }, {}, { fetchImpl: joinFailFetch });
  assert.equal(runJoinFail.ok, false);
  assert.ok(runJoinFail.errorMessage.includes('not_in_channel'));
  assert.ok(runJoinFail.errorMessage.includes('/invite'));

  // Override slackChannel per node & handle Slack HTTP 200 ok:false error
  postOk = false;
  const runFail = await executeFlow(env, 'ws_mkt', {
    id: 'f-slack', name: 'Slack Fail',
    steps: [
      { type: 'chat_notify', name: 'Post Slack Bad', connectionId: cid, channel: 'slack', slackChannel: '#missing', title: 'Hi', message: 'Test' },
    ],
  }, {}, { fetchImpl: mockSlackFetch });
  assert.equal(runFail.ok, false);
  assert.equal(postPayload.channel, '#missing');
  assert.ok(runFail.errorMessage.includes('channel_not_found'));
});

test('Make-style OR-of-AND edge filters (gte/lte/contains/exists/not_exists) and disabled edges', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-flt', name: 'Filter Groups Flow', run_count: 0 });

  const flow = {
    id: 'f-flt',
    name: 'Filter Groups Flow',
    graph: {
      version: 2,
      nodes: [
        { id: 'n1', type: 'transform', name: 'Match OR/AND', config: { output: { hit: true } } },
        { id: 'n2', type: 'transform', name: 'Disabled Target', config: { output: { hit: 'should-not-run' } } },
      ],
      edges: [
        {
          id: 'e1',
          source: 'trigger',
          target: 'n1',
          filter: {
            groups: [
              // Group 1 (AND): score >= 80 AND title contains "vip"
              [
                { field: 'trigger.score', operator: 'gte', value: '80' },
                { field: 'trigger.title', operator: 'contains', value: 'vip' },
              ],
              // Group 2 (OR fallback AND): retry <= 2 AND email exists AND deletedAt not_exists
              [
                { field: 'trigger.retry', operator: 'lte', value: '2' },
                { field: 'trigger.email', operator: 'exists', value: '' },
                { field: 'trigger.deletedAt', operator: 'not_exists', value: '' },
              ],
            ],
          },
        },
        {
          id: 'e2',
          source: 'trigger',
          target: 'n2',
          disabled: true,
        },
      ],
    },
  };

  // Matches Group 1; disabled edge e2 must NOT run
  const r1 = await executeFlow(env, 'ws_mkt', flow, { score: 80, title: 'Khách VIP' });
  assert.equal(r1.ok, true);
  assert.equal(r1.stepsLog.some(s => s.nodeId === 'n1'), true);
  assert.equal(r1.stepsLog.some(s => s.nodeId === 'n2'), false);

  // Fails Group 1, matches Group 2
  const r2 = await executeFlow(env, 'ws_mkt', flow, { score: 10, title: 'normal', retry: 2, email: 'a@cybersma.org' });
  assert.equal(r2.ok, true);
  assert.equal(r2.stepsLog.some(s => s.nodeId === 'n1'), true);

  // Fails both groups (deletedAt exists)
  const r3 = await executeFlow(env, 'ws_mkt', flow, { score: 10, title: 'normal', retry: 1, email: 'a@cybersma.org', deletedAt: '2026-01-01' });
  assert.equal(r3.status, 'skipped');
  assert.equal(r3.stepsLog.some(s => s.nodeId === 'n1'), false);

  // Disabled error route must not trigger
  const errDisabled = await executeFlow(env, 'ws_mkt', {
    id: 'f-flt',
    name: 'Disabled Error Edge',
    graph: {
      version: 2,
      nodes: [
        { id: 'bad', type: 'http_request', name: 'Bad', config: { url: 'https://127.0.0.1/boom' } },
        { id: 'err', type: 'transform', name: 'Err', config: { output: { ok: true } } },
      ],
      edges: [
        { id: 'e1', source: 'trigger', target: 'bad' },
        { id: 'e2', source: 'bad', target: 'err', isErrorRoute: true, disabled: true },
      ],
    },
  }, {});
  assert.equal(errDisabled.ok, false);
  assert.equal(errDisabled.stepsLog.some(s => s.nodeId === 'err'), false);
});

test('Opaque 16-char Base62 random IDs used for flows, connections, and runs', async () => {
  const re = /^[0-9A-Za-z]{16}$/;
  const samples = new Set();
  for (let i = 0; i < 50; i += 1) {
    const id = generateOpaqueId(16);
    assert.match(id, re);
    samples.add(id);
  }
  assert.equal(samples.size, 50);

  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  const conn = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/connections', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Opaque Conn', kind: 'slack', authType: 'bot_token', accessToken: 'xoxb-123' }),
  }), env)).json();
  assert.match(conn.connection.id, re);

  const flow = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/flows', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Opaque Flow', enabled: true, triggerType: 'manual', steps: [{ type: 'transform', name: 'OK', output: { ok: true } }] }),
  }), env)).json();
  assert.match(flow.flow.id, re);

  const run = await executeFlow(env, 'ws_mkt', flow.flow, {});
  assert.match(run.runId, re);
});

test('Make.com-style multi-table Data Stores: CRUD, typed columns, batch save, workflow ops, and snapshot', async () => {
  const db = createMemoryD1();
  const env = makeEnv(db);
  await setWorkspaceLifecycle(db, 'ws_mkt', 'resume', 'mkt');
  const cookie = await adminCookie(env);

  // Reject reserved column name "key"
  const badStore = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/stores', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Bad', columns: 'key:text' }),
  }), env);
  assert.equal(badStore.status, 400);

  // Create store with typed columns -> opaque 16-char ID
  const createdRes = await handleRequest(new Request('https://autos-mkt.cybersma.org/api/stores', {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Slack message',
      description: 'Theo dõi thread Slack',
      columns: 'ticket_id:text, slack_time:number, active:boolean, sent_date:date',
    }),
  }), env);
  assert.equal(createdRes.status, 201);
  const { store } = await createdRes.json();
  assert.match(store.id, /^[0-9A-Za-z]{16}$/);
  assert.equal(store.columns.length, 4);

  // Workflow datastore ops: add_replace, get_record, update_record, search_records, count_records, delete_record
  db.__tables.get('autos_flows').push({ workspace_id: 'ws_mkt', id: 'f-store', name: 'Store Flow', steps_json: store.id, run_count: 0 });
  const run = await executeFlow(env, 'ws_mkt', {
    id: 'f-store', name: 'Store Flow',
    steps: [
      { type: 'datastore', name: 'Add 1', operation: 'add_replace', storeId: store.id, key: 'tck-1', record: { ticket_id: '{{trigger.tid}}', slack_time: '1793010', active: 'true', sent_date: '2026-12-30' } },
      { type: 'datastore', name: 'Add 2', operation: 'add_replace', storeId: store.id, key: '', record: { ticket_id: 'TCK-2', slack_time: 1793020, active: false } },
      { type: 'datastore', name: 'Get 1', operation: 'get_record', storeId: store.id, key: 'tck-1' },
      { type: 'datastore', name: 'Update 1', operation: 'update_record', storeId: store.id, key: 'tck-1', record: { slack_time: '1793099' } },
      { type: 'datastore', name: 'Search', operation: 'search_records', storeId: store.id, filterColumn: 'slack_time', filterOperator: 'gte', filterValue: '1793050' },
      { type: 'datastore', name: 'Count', operation: 'count_records', storeId: store.id, filterColumn: 'active', filterOperator: 'equals', filterValue: 'true' },
      { type: 'datastore', name: 'Delete 1', operation: 'delete_record', storeId: store.id, key: 'tck-1' },
    ],
  }, { tid: 'TCK-1' });
  assert.equal(run.ok, true);
  assert.equal(run.stepsLog[0].data.record.slack_time, 1793010);
  assert.equal(run.stepsLog[0].data.record.active, true);
  assert.match(run.stepsLog[1].data.key, /^[0-9A-Za-z]{16}$/);
  assert.equal(run.stepsLog[2].data.exists, true);
  assert.equal(run.stepsLog[3].data.record.slack_time, 1793099);
  assert.equal(run.stepsLog[4].data.count, 1);
  assert.equal(run.stepsLog[4].data.first.ticket_id, 'TCK-1');
  assert.equal(run.stepsLog[5].data.count, 1);
  assert.equal(run.stepsLog[6].data.deleted, true);

  // Batch save: add + rename + listStores shows usedByCount = 1
  const autoKey = run.stepsLog[1].data.key;
  const batchRes = await (await handleRequest(new Request(`https://autos-mkt.cybersma.org/api/stores/${store.id}/records/batch`, {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      upserts: [{ origKey: autoKey, key: 'renamed-2', data: { ticket_id: 'TCK-2-NEW', slack_time: 99, active: true } }],
      deletes: [],
    }),
  }), env)).json();
  assert.equal(batchRes.records.length, 1);
  assert.equal(batchRes.records[0].key, 'renamed-2');
  assert.equal(batchRes.records[0].data.ticket_id, 'TCK-2-NEW');

  const listRes = await (await handleRequest(new Request('https://autos-mkt.cybersma.org/api/stores', { headers: { cookie } }), env)).json();
  assert.equal(listRes.stores.length, 1);
  assert.equal(listRes.stores[0].usedByCount, 1);
  assert.equal(listRes.stores[0].recordCount, 1);

  // Snapshot & restore includes autos_stores + autos_store_records
  const snap = await exportWorkspaceSnapshot(db, 'ws_mkt');
  assert.equal(snap.counts.autos_stores, 1);
  assert.equal(snap.counts.autos_store_records, 1);
  await destroyWorkspaceData(db, 'ws_mkt');
  assert.equal(db.__tables.get('autos_store_records').length, 0);
  const restored = await restoreWorkspaceSnapshot(db, 'ws_mkt', snap.snapshot);
  assert.equal(restored.restoredCounts.autos_stores, 1);
  assert.equal(restored.restoredCounts.autos_store_records, 1);
});

test('BYOC_WORKSPACE_ID isolates sessions and SSO verification to the pinned workspace', async () => {
  const secret = 'byoc-test-secret-key-0123456789abcdef';
  const nowSec = Math.floor(Date.now() / 1000);
  const env = {
    AUTOS_SESSION_SECRET: secret,
    BYOC_WORKSPACE_ID: 'ws_byoc_acme',
    PLATFORM_SSO_VERIFY_URL: 'https://cybersma.org/api/internal/autos/sso/verify',
    PORTAL_SERVICE_TOKEN: 'ws-scoped-service-token',
    PLATFORM_SERVICE: {
      async fetch() {
        return new Response(JSON.stringify({
          productCode: 'autos',
          user: { userId: 'u_9', email: 'other@co.com', workspaceId: 'ws_other', workspaceSlug: 'other', workspaceRole: 'owner' },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      },
    },
  };

  const tokenOther = await signSession({ userId: 'u_9', email: 'other@co.com', workspaceId: 'ws_other', workspaceSlug: 'other', role: 'SUPER_ADMIN', exp: nowSec + 3600 }, secret);
  const tokenMatch = await signSession({ userId: 'u_1', email: 'owner@acme.com', workspaceId: 'ws_byoc_acme', workspaceSlug: 'acme', role: 'SUPER_ADMIN', exp: nowSec + 3600 }, secret);

  assert.equal(await getSession(new Request('https://autos.acme.com/api/flows', { headers: { cookie: buildSessionCookie(tokenOther) } }), env), null);
  const validSession = await getSession(new Request('https://autos.acme.com/api/flows', { headers: { cookie: buildSessionCookie(tokenMatch) } }), env);
  assert.equal(validSession.workspaceId, 'ws_byoc_acme');

  await assert.rejects(() => verifyPlatformSsoToken('sso-raw', env), /BYOC/);
});

test('exportWorkspaceSnapshot(includeSecrets) and restoreWorkspaceSnapshot re-encrypt autos_connections under target secret', async () => {
  const sourceDb = createMemoryD1();
  const targetDb = createMemoryD1();
  const secretA = 'hosted-secret-aaa-0123456789abcdef';
  const secretB = 'byoc-secret-bbb-fedcba9876543210';
  const nowSec = Math.floor(Date.now() / 1000);
  const encA = await encryptJson({ accessToken: 'xoxb-migrated-slack-token' }, secretA);
  sourceDb.__tables.get('autos_connections').push({
    workspace_id: 'ws_mig',
    id: 'conn_1',
    name: 'Slack Ops',
    kind: 'slack',
    config_encrypted: encA.ciphertext,
    config_iv: encA.iv,
    created_at: nowSec,
    updated_at: nowSec,
  });

  // Normal backup omits plaintext credentials
  const normalSnap = await exportWorkspaceSnapshot(sourceDb, 'ws_mig');
  assert.equal('config_plain' in normalSnap.snapshot.tables.autos_connections[0], false);

  // Migration backup decrypts with secretA and restores re-encrypted under secretB
  const migSnap = await exportWorkspaceSnapshot(sourceDb, 'ws_mig', { includeSecrets: true, secret: secretA });
  assert.equal(migSnap.snapshot.tables.autos_connections[0].config_plain.accessToken, 'xoxb-migrated-slack-token');

  const restored = await restoreWorkspaceSnapshot(targetDb, 'ws_mig', migSnap.snapshot, { secret: secretB });
  assert.equal(restored.restoredCounts.autos_connections, 1);
  const row = targetDb.__tables.get('autos_connections')[0];
  assert.equal('config_plain' in row, false);
  const decB = await decryptJson(row.config_encrypted, row.config_iv, secretB);
  assert.equal(decB.accessToken, 'xoxb-migrated-slack-token');
});

test('autos-demo host serves real index.html without touching DB and blocks API/webhook writes with 403', async () => {
  const fetchedAssets = [];
  const env = {
    DB: new Proxy({}, { get() { throw new Error('DB must not be touched in demo mode'); } }),
    ASSETS: {
      async fetch(req) {
        fetchedAssets.push(new URL(req.url).pathname);
        return new Response('<html><title>CyberSMA Autos</title><div id="app-shell"></div><script src="/demo-shim.js?v=1"></script></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      },
    },
  };

  const pageRes = await handleRequest(new Request('https://autos-demo.cybersma.org/'), env, {});
  assert.equal(pageRes.status, 200);
  assert.equal(fetchedAssets[0], '/index.html');
  const html = await pageRes.text();
  assert.match(html, /id="app-shell"/);
  assert.match(html, /demo-shim\.js\?v=1/);

  const apiRes = await handleRequest(new Request('https://autos-demo.cybersma.org/api/flows', { method: 'POST' }), env, {});
  assert.equal(apiRes.status, 403);
  assert.equal((await apiRes.json()).demo, true);

  const whRes = await handleRequest(new Request('https://autos-demo.cybersma.org/wh/abc', { method: 'POST' }), env, {});
  assert.equal(whRes.status, 403);
  assert.equal((await whRes.json()).demo, true);
});

test('unlimitedSaasLimits flag from PLATFORM_SERVICE unlocks Autos limits', async () => {
  const stdLimits = getLimits({});
  const vipLimits = getLimits({}, { unlimited: true });
  assert.equal(stdLimits.maxActiveFlows, 20);
  assert.equal(stdLimits.unlimited, false);
  assert.equal(vipLimits.maxActiveFlows, 10000);
  assert.equal(vipLimits.maxRunsPerDay, 1000000);
  assert.equal(vipLimits.maxAiCallsPerDay, 100000);
  assert.equal(vipLimits.logRetentionDays, 30);
  assert.equal(vipLimits.unlimited, true);

  const env = {
    PLATFORM_USAGE_STATUS_URL: 'https://cybersma.org/api/internal/usage/status',
    PORTAL_SERVICE_TOKEN: 'svc-tok',
    PLATFORM_SERVICE: {
      async fetch(req) {
        const wsId = new URL(req.url).searchParams.get('workspaceId');
        return new Response(JSON.stringify({ ok: true, status: 'normal', unlimitedSaasLimits: wsId === 'ws_unlim_test' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    },
  };
  assert.equal(await sharedAutosUsage.isUnlimitedSaasLimits(env, 'ws_unlim_test'), true);
  assert.equal(await sharedAutosUsage.isUnlimitedSaasLimits(env, 'ws_std_test'), false);
});
