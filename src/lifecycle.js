import { decryptJson, encryptJson, sha256Hex } from './crypto.js';

export const PRODUCT_PREFIX = 'autos';
export const MAX_D1_SNAPSHOT_BYTES = Math.floor(1.5 * 1024 * 1024);

export const PRODUCT_TABLES = [
  'autos_workspace_settings',
  'autos_users',
  'autos_connections',
  'autos_flows',
  'autos_datastore',
  'autos_stores',
  'autos_store_records',
  'autos_variables',
];

export const DESTROY_ONLY_TABLES = [
  'autos_runs',
];

function assertWorkspaceId(workspaceId) {
  const value = String(workspaceId || '').trim();
  if (!value || value.toLowerCase() === 'legacy') {
    throw Object.assign(new Error('workspaceId không hợp lệ cho CyberSMA Autos.'), { status: 400 });
  }
  return value;
}

export async function getWorkspaceLifecycle(db, workspaceId) {
  const ws = assertWorkspaceId(workspaceId);
  const row = await db.prepare(
    'SELECT lifecycle_status FROM autos_workspace_settings WHERE workspace_id = ? LIMIT 1',
  ).bind(ws).first();
  return row?.lifecycle_status || 'active';
}

export async function setWorkspaceLifecycle(db, workspaceId, action, workspaceSlug = '', nowSec = Math.floor(Date.now() / 1000)) {
  const ws = assertWorkspaceId(workspaceId);
  const target = action === 'pause' ? 'paused' : action === 'stop' ? 'stopped' : 'active';
  const cleanSlug = String(workspaceSlug || '').trim().toLowerCase();
  await db.prepare(`INSERT INTO autos_workspace_settings (workspace_id, workspace_slug, lifecycle_status, site_title, next_seq, updated_at)
    VALUES (?, ?, ?, 'CyberSMA Autos', 1, ?)
    ON CONFLICT(workspace_id) DO UPDATE SET
      lifecycle_status = excluded.lifecycle_status,
      workspace_slug = CASE WHEN excluded.workspace_slug != '' THEN excluded.workspace_slug ELSE autos_workspace_settings.workspace_slug END,
      updated_at = excluded.updated_at`)
    .bind(ws, cleanSlug, target, nowSec)
    .run();
  return { ok: true, status: 'ok', product: 'autos', workspaceId: ws, lifecycleStatus: target };
}

export async function exportWorkspaceSnapshot(db, workspaceId, { includeSecrets = false, secret = '' } = {}) {
  const ws = assertWorkspaceId(workspaceId);
  const results = await db.batch(PRODUCT_TABLES.map(table =>
    db.prepare(`SELECT * FROM ${table} WHERE workspace_id = ?`).bind(ws),
  ));
  const tables = {};
  const counts = {};
  let totalRows = 0;

  for (let idx = 0; idx < PRODUCT_TABLES.length; idx += 1) {
    const table = PRODUCT_TABLES[idx];
    const rows = Array.isArray(results[idx]?.results) ? results[idx].results : [];
    if (table === 'autos_connections' && includeSecrets && secret) {
      const enriched = [];
      for (const row of rows) {
        const copy = { ...row };
        if (copy.config_encrypted && copy.config_iv) {
          try {
            copy.config_plain = await decryptJson(copy.config_encrypted, copy.config_iv, secret);
          } catch {
            // Keep encrypted fields untouched if decryption fails with current secret.
          }
        }
        enriched.push(copy);
      }
      tables[table] = enriched;
    } else {
      tables[table] = rows;
    }
    counts[table] = rows.length;
    totalRows += rows.length;
  }

  const snapshot = {
    format: 'cybersma-autos-workspace-backup',
    version: 1,
    prefix: PRODUCT_PREFIX,
    workspaceId: ws,
    tables,
  };
  const serialized = JSON.stringify(snapshot);
  const sizeBytes = new TextEncoder().encode(serialized).byteLength;
  if (sizeBytes > MAX_D1_SNAPSHOT_BYTES) {
    throw Object.assign(
      new Error('Bản sao lưu Autos vượt quá giới hạn 1.5 MB của D1.'),
      { status: 413 },
    );
  }

  return {
    ok: true,
    status: 'ok',
    hasData: totalRows > 0,
    totalRows,
    sizeBytes,
    checksum: await sha256Hex(serialized),
    counts,
    snapshot,
  };
}

export async function destroyWorkspaceData(db, workspaceId) {
  const ws = assertWorkspaceId(workspaceId);
  const tablesToWipe = [...DESTROY_ONLY_TABLES, ...[...PRODUCT_TABLES].reverse()];
  const results = await db.batch(tablesToWipe.map(table =>
    db.prepare(`DELETE FROM ${table} WHERE workspace_id = ?`).bind(ws),
  ));
  const deletedRows = results.reduce((sum, res) => sum + Number(res?.meta?.changes || 0), 0);
  return { ok: true, status: 'ok', deleted: true, deletedRows };
}

export async function restoreWorkspaceSnapshot(db, workspaceId, snapshot, { secret = '' } = {}) {
  const ws = assertWorkspaceId(workspaceId);
  if (!snapshot || typeof snapshot !== 'object' || snapshot.prefix !== PRODUCT_PREFIX) {
    throw Object.assign(new Error('Snapshot không đúng định dạng Autos.'), { status: 400 });
  }
  const statements = [...PRODUCT_TABLES].reverse().map(table =>
    db.prepare(`DELETE FROM ${table} WHERE workspace_id = ?`).bind(ws),
  );
  const restoredCounts = {};
  for (const table of PRODUCT_TABLES) {
    const rows = Array.isArray(snapshot.tables?.[table]) ? snapshot.tables[table] : [];
    restoredCounts[table] = rows.length;
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const normalized = { ...row, workspace_id: ws };
      if (table === 'autos_connections' && Object.prototype.hasOwnProperty.call(normalized, 'config_plain')) {
        const plain = normalized.config_plain;
        delete normalized.config_plain;
        if (plain && secret) {
          const enc = await encryptJson(plain, secret);
          normalized.config_encrypted = enc.ciphertext;
          normalized.config_iv = enc.iv;
        }
      }
      const cols = Object.keys(normalized);
      const placeholders = cols.map(() => '?').join(', ');
      statements.push(
        db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`)
          .bind(...cols.map(col => normalized[col])),
      );
    }
  }
  await db.batch(statements);
  return { ok: true, status: 'ok', restored: true, restoredCounts };
}
