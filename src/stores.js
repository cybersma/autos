// CyberSMA Autos — Make.com-style Multi-Table Data Stores on Shared D1 (prefix: autos_).
// Supports typed columns (text, number, boolean, date), opaque 16-char Base62 IDs,
// batch inline-grid save, filtering/search, and workflow node CRUD operations.

import { generateOpaqueId } from './crypto.js';

export const MAX_STORES_PER_WORKSPACE = 20;
export const MAX_COLUMNS_PER_STORE = 30;
export const MAX_RECORDS_PER_STORE = 1000;
export const MAX_RECORD_DATA_BYTES = 32 * 1024;
export const MAX_RECORD_KEY_LEN = 160;

export const STORE_NODE_OPS = new Set([
  'add_replace',
  'get_record',
  'search_records',
  'update_record',
  'delete_record',
  'count_records',
]);

const ALLOWED_COL_TYPES = new Set(['text', 'number', 'boolean', 'date']);
const COL_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,47}$/;
const RESERVED_COL_NAMES = new Set(['key', 'record_key', 'createdat', 'updatedat']);

function httpErr(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function parseJsonSafe(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeColumns(rawCols) {
  let list = rawCols;
  if (typeof rawCols === 'string') {
    list = rawCols
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(part => {
        const [name, type] = part.split(':').map(x => String(x || '').trim());
        return { name, type: type || 'text' };
      });
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (out.length >= MAX_COLUMNS_PER_STORE) break;
    const rawName = typeof item === 'string' ? item.trim() : String(item?.name || '').trim();
    if (!rawName) continue;
    if (!COL_NAME_RE.test(rawName)) {
      throw httpErr(`Tên cột "${rawName}" không hợp lệ (chỉ dùng chữ cái, số, dấu gạch dưới; bắt đầu bằng chữ cái hoặc _).`, 400);
    }
    const low = rawName.toLowerCase();
    if (RESERVED_COL_NAMES.has(low)) {
      throw httpErr(`Tên cột "${rawName}" là tên hệ thống (key / createdAt / updatedAt).`, 400);
    }
    if (seen.has(low)) continue;
    seen.add(low);
    const rawType = typeof item === 'string' ? 'text' : String(item?.type || 'text').trim().toLowerCase();
    const type = ALLOWED_COL_TYPES.has(rawType) ? rawType : 'text';
    out.push({ name: rawName, type });
  }
  return out;
}

export function coerceRecordData(rawData, columns = []) {
  const input = rawData && typeof rawData === 'object' && !Array.isArray(rawData) ? rawData : {};
  const colTypeMap = new Map(columns.map(c => [c.name, c.type]));
  const out = {};

  for (const [k, rawVal] of Object.entries(input)) {
    const cleanKey = String(k || '').trim();
    if (!cleanKey || RESERVED_COL_NAMES.has(cleanKey.toLowerCase())) continue;
    const colType = colTypeMap.get(cleanKey);
    if (colType === 'number') {
      if (rawVal === '' || rawVal === null || rawVal === undefined) {
        out[cleanKey] = null;
      } else {
        const num = Number(rawVal);
        out[cleanKey] = Number.isFinite(num) ? num : null;
      }
    } else if (colType === 'boolean') {
      if (typeof rawVal === 'boolean') out[cleanKey] = rawVal;
      else if (rawVal === 1 || rawVal === '1' || String(rawVal).trim().toLowerCase() === 'true') out[cleanKey] = true;
      else if (rawVal === 0 || rawVal === '0' || String(rawVal).trim().toLowerCase() === 'false') out[cleanKey] = false;
      else out[cleanKey] = Boolean(rawVal);
    } else if (colType === 'date' || colType === 'text') {
      out[cleanKey] = rawVal === null || rawVal === undefined ? '' : String(rawVal);
    } else {
      // Extra un-declared field: preserve scalar or JSON-safe value
      out[cleanKey] = rawVal === undefined ? null : rawVal;
    }
  }

  const serialized = JSON.stringify(out);
  if (new TextEncoder().encode(serialized).byteLength > MAX_RECORD_DATA_BYTES) {
    throw httpErr('Dữ liệu dòng vượt quá giới hạn 32 KB.', 400);
  }
  return { data: out, dataJson: serialized };
}

function formatStore(row, recordCount = 0, usedByCount = 0) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    columns: parseJsonSafe(row.columns_json, []),
    recordCount: Number(recordCount || 0),
    usedByCount: Number(usedByCount || 0),
    createdBy: row.created_by || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function formatRecord(row) {
  return {
    key: row.record_key,
    data: parseJsonSafe(row.data_json, {}),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function matchesColumnFilter(value, operator, expectedRaw) {
  const op = String(operator || 'equals').toLowerCase();
  if (op === 'exists') {
    return value !== undefined && value !== null && String(value).trim() !== '';
  }
  if (op === 'not_exists') {
    return value === undefined || value === null || String(value).trim() === '';
  }
  if (value === undefined || value === null) return false;
  const aStr = String(value).trim().toLowerCase();
  const eStr = String(expectedRaw ?? '').trim().toLowerCase();
  if (op === 'equals') return aStr === eStr;
  if (op === 'not_equals') return aStr !== eStr;
  if (op === 'contains') return aStr.includes(eStr);
  if (op === 'not_contains') return !aStr.includes(eStr);
  if (op === 'gt') return Number(value) > Number(expectedRaw);
  if (op === 'gte') return Number(value) >= Number(expectedRaw);
  if (op === 'lt') return Number(value) < Number(expectedRaw);
  if (op === 'lte') return Number(value) <= Number(expectedRaw);
  return false;
}

export async function listStores(db, workspaceId) {
  const [storesRes, countsRes, flowsRes] = await Promise.all([
    db.prepare(
      'SELECT id, name, description, columns_json, created_by, created_at, updated_at FROM autos_stores WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT 50',
    ).bind(workspaceId).all(),
    db.prepare(
      'SELECT store_id, COUNT(*) AS cnt FROM autos_store_records WHERE workspace_id = ? GROUP BY store_id',
    ).bind(workspaceId).all().catch(() => ({ results: [] })),
    db.prepare(
      'SELECT id, steps_json FROM autos_flows WHERE workspace_id = ? LIMIT 100',
    ).bind(workspaceId).all().catch(() => ({ results: [] })),
  ]);
  const countMap = new Map();
  for (const r of countsRes?.results || []) {
    countMap.set(r.store_id, Number(r.cnt || 0));
  }
  const flowSteps = (flowsRes?.results || []).map(f => String(f.steps_json || ''));
  return (storesRes?.results || []).map(row => {
    const used = flowSteps.filter(raw => raw.includes(row.id)).length;
    return formatStore(row, countMap.get(row.id) || 0, used);
  });
}

export async function getStore(db, workspaceId, storeId) {
  const cleanId = String(storeId || '').trim();
  if (!cleanId) return null;
  const row = await db.prepare(
    'SELECT id, name, description, columns_json, created_by, created_at, updated_at FROM autos_stores WHERE workspace_id = ? AND id = ? LIMIT 1',
  ).bind(workspaceId, cleanId).first();
  if (!row) return null;
  const cntRow = await db.prepare(
    'SELECT COUNT(*) AS cnt FROM autos_store_records WHERE workspace_id = ? AND store_id = ?',
  ).bind(workspaceId, cleanId).first();
  const flowsRes = await db.prepare(
    'SELECT id, steps_json FROM autos_flows WHERE workspace_id = ? LIMIT 100',
  ).bind(workspaceId).all().catch(() => ({ results: [] }));
  const used = (flowsRes?.results || []).filter(f => String(f.steps_json || '').includes(cleanId)).length;
  return formatStore(row, Number(cntRow?.cnt || 0), used);
}

export async function createStore(db, workspaceId, { name, description = '', columns = [], createdBy = '' }, nowSec = Math.floor(Date.now() / 1000)) {
  const cleanName = String(name || '').trim().slice(0, 120);
  if (!cleanName) throw httpErr('Vui lòng nhập tên bảng dữ liệu.', 400);
  const cntRow = await db.prepare(
    'SELECT COUNT(*) AS cnt FROM autos_stores WHERE workspace_id = ?',
  ).bind(workspaceId).first();
  if (Number(cntRow?.cnt || 0) >= MAX_STORES_PER_WORKSPACE) {
    throw httpErr(`Workspace đã đạt giới hạn ${MAX_STORES_PER_WORKSPACE} bảng dữ liệu.`, 409);
  }
  const cleanCols = sanitizeColumns(columns);
  const id = generateOpaqueId(16);
  const cleanDesc = String(description || '').trim().slice(0, 400);
  await db.prepare(
    `INSERT INTO autos_stores (workspace_id, id, name, description, columns_json, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(workspaceId, id, cleanName, cleanDesc, JSON.stringify(cleanCols), String(createdBy || ''), nowSec, nowSec).run();
  return {
    id,
    name: cleanName,
    description: cleanDesc,
    columns: cleanCols,
    recordCount: 0,
    usedByCount: 0,
    createdBy: String(createdBy || ''),
    createdAt: nowSec,
    updatedAt: nowSec,
  };
}

export async function updateStore(db, workspaceId, storeId, patch = {}, nowSec = Math.floor(Date.now() / 1000)) {
  const existing = await getStore(db, workspaceId, storeId);
  if (!existing) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const nextName = patch.name !== undefined ? String(patch.name || '').trim().slice(0, 120) : existing.name;
  if (!nextName) throw httpErr('Tên bảng dữ liệu không được để trống.', 400);
  const nextDesc = patch.description !== undefined ? String(patch.description || '').trim().slice(0, 400) : existing.description;
  const nextCols = patch.columns !== undefined ? sanitizeColumns(patch.columns) : existing.columns;
  await db.prepare(
    'UPDATE autos_stores SET name = ?, description = ?, columns_json = ?, updated_at = ? WHERE workspace_id = ? AND id = ?',
  ).bind(nextName, nextDesc, JSON.stringify(nextCols), nowSec, workspaceId, existing.id).run();
  return {
    ...existing,
    name: nextName,
    description: nextDesc,
    columns: nextCols,
    updatedAt: nowSec,
  };
}

export async function deleteStore(db, workspaceId, storeId) {
  const cleanId = String(storeId || '').trim();
  const existing = await getStore(db, workspaceId, cleanId);
  if (!existing) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  await db.batch([
    db.prepare('DELETE FROM autos_store_records WHERE workspace_id = ? AND store_id = ?').bind(workspaceId, cleanId),
    db.prepare('DELETE FROM autos_stores WHERE workspace_id = ? AND id = ?').bind(workspaceId, cleanId),
  ]);
  return { ok: true, deleted: true, id: cleanId };
}

export async function listRecords(db, workspaceId, storeId, { q = '', column = '', operator = 'equals', value = '', limit = 200 } = {}) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const res = await db.prepare(
    'SELECT record_key, data_json, created_at, updated_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? ORDER BY updated_at DESC LIMIT 1000',
  ).bind(workspaceId, store.id).all();
  let rows = (res?.results || []).map(formatRecord);
  const total = rows.length;

  const cleanQ = String(q || '').trim().toLowerCase();
  if (cleanQ) {
    rows = rows.filter(r => {
      if (r.key.toLowerCase().includes(cleanQ)) return true;
      return Object.values(r.data || {}).some(v => String(v ?? '').toLowerCase().includes(cleanQ));
    });
  }
  const cleanCol = String(column || '').trim();
  if (cleanCol) {
    rows = rows.filter(r => {
      const targetVal = cleanCol === 'key' || cleanCol === 'record_key' ? r.key : r.data?.[cleanCol];
      return matchesColumnFilter(targetVal, operator, value);
    });
  }
  const cap = Math.max(1, Math.min(1000, Number(limit || 200)));
  return {
    store,
    records: rows.slice(0, cap),
    matched: rows.length,
    total,
  };
}

export async function getRecord(db, workspaceId, storeId, key) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const cleanKey = String(key || '').trim();
  if (!cleanKey) throw httpErr('Thiếu khóa dòng (key).', 400);
  const row = await db.prepare(
    'SELECT record_key, data_json, created_at, updated_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ? LIMIT 1',
  ).bind(workspaceId, store.id, cleanKey).first();
  if (!row) return { exists: false, key: cleanKey, record: null, data: null };
  const rec = formatRecord(row);
  return { exists: true, key: rec.key, record: rec, data: rec.data };
}

export async function upsertRecord(db, workspaceId, storeId, { key = '', data = {} } = {}, nowSec = Math.floor(Date.now() / 1000)) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const rawKey = String(key || '').trim().slice(0, MAX_RECORD_KEY_LEN);
  const cleanKey = rawKey || generateOpaqueId(16);
  const existing = await db.prepare(
    'SELECT record_key, created_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ? LIMIT 1',
  ).bind(workspaceId, store.id, cleanKey).first();
  if (!existing) {
    const cntRow = await db.prepare(
      'SELECT COUNT(*) AS cnt FROM autos_store_records WHERE workspace_id = ? AND store_id = ?',
    ).bind(workspaceId, store.id).first();
    if (Number(cntRow?.cnt || 0) >= MAX_RECORDS_PER_STORE) {
      throw httpErr(`Bảng "${store.name}" đã đạt giới hạn ${MAX_RECORDS_PER_STORE} dòng.`, 409);
    }
  }
  const coerced = coerceRecordData(data, store.columns);
  const createdAt = existing ? Number(existing.created_at || nowSec) : nowSec;
  await db.prepare(
    `INSERT INTO autos_store_records (workspace_id, store_id, record_key, data_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(workspace_id, store_id, record_key) DO UPDATE SET
       data_json = excluded.data_json,
       updated_at = excluded.updated_at`,
  ).bind(workspaceId, store.id, cleanKey, coerced.dataJson, createdAt, nowSec).run();
  await db.prepare(
    'UPDATE autos_stores SET updated_at = ? WHERE workspace_id = ? AND id = ?',
  ).bind(nowSec, workspaceId, store.id).run();
  return {
    record: { key: cleanKey, data: coerced.data, createdAt, updatedAt: nowSec },
    created: !existing,
  };
}

export async function updateRecord(db, workspaceId, storeId, key, { data = {}, merge = true } = {}, nowSec = Math.floor(Date.now() / 1000)) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const cleanKey = String(key || '').trim();
  if (!cleanKey) throw httpErr('Thiếu khóa dòng (key).', 400);
  const existingRow = await db.prepare(
    'SELECT record_key, data_json, created_at FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ? LIMIT 1',
  ).bind(workspaceId, store.id, cleanKey).first();
  if (!existingRow) throw httpErr(`Không tìm thấy dòng có khóa "${cleanKey}".`, 404);
  const prevData = parseJsonSafe(existingRow.data_json, {});
  const nextRaw = merge && data && typeof data === 'object' ? { ...prevData, ...data } : (data || {});
  const coerced = coerceRecordData(nextRaw, store.columns);
  await db.prepare(
    'UPDATE autos_store_records SET data_json = ?, updated_at = ? WHERE workspace_id = ? AND store_id = ? AND record_key = ?',
  ).bind(coerced.dataJson, nowSec, workspaceId, store.id, cleanKey).run();
  await db.prepare(
    'UPDATE autos_stores SET updated_at = ? WHERE workspace_id = ? AND id = ?',
  ).bind(nowSec, workspaceId, store.id).run();
  return {
    record: { key: cleanKey, data: coerced.data, createdAt: Number(existingRow.created_at || nowSec), updatedAt: nowSec },
  };
}

export async function deleteRecords(db, workspaceId, storeId, keys = []) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);
  const cleanKeys = [...new Set((Array.isArray(keys) ? keys : [keys]).map(k => String(k || '').trim()).filter(Boolean))];
  if (!cleanKeys.length) return { deleted: 0 };
  const stmts = cleanKeys.map(k =>
    db.prepare('DELETE FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?')
      .bind(workspaceId, store.id, k),
  );
  const results = await db.batch(stmts);
  const deleted = results.reduce((sum, r) => sum + Number(r?.meta?.changes || 0), 0);
  return { deleted };
}

export async function batchSaveRecords(db, workspaceId, storeId, { upserts = [], deletes = [] } = {}, nowSec = Math.floor(Date.now() / 1000)) {
  const store = await getStore(db, workspaceId, storeId);
  if (!store) throw httpErr('Không tìm thấy bảng dữ liệu.', 404);

  if (Array.isArray(deletes) && deletes.length > 0) {
    await deleteRecords(db, workspaceId, store.id, deletes);
  }
  for (const item of Array.isArray(upserts) ? upserts : []) {
    if (!item || typeof item !== 'object') continue;
    const origKey = String(item.origKey || '').trim();
    const nextKey = String(item.key || '').trim().slice(0, MAX_RECORD_KEY_LEN);
    if (origKey && nextKey && origKey !== nextKey) {
      await db.prepare(
        'DELETE FROM autos_store_records WHERE workspace_id = ? AND store_id = ? AND record_key = ?',
      ).bind(workspaceId, store.id, origKey).run();
    }
    await upsertRecord(db, workspaceId, store.id, { key: nextKey || origKey, data: item.data || {} }, nowSec);
  }
  return listRecords(db, workspaceId, store.id, { limit: MAX_RECORDS_PER_STORE });
}

// --- Workflow Node Runner for Make.com-style Data Store operations ---
export async function runStoreNodeOp(db, workspaceId, cfg, context, { renderTemplate }, nowSec = Math.floor(Date.now() / 1000)) {
  const op = String(cfg.operation || 'add_replace').toLowerCase();
  const storeId = String(renderTemplate(cfg.storeId || '', context)).trim();
  if (!storeId) throw httpErr('Vui lòng chọn Bảng dữ liệu (Data Store).', 400);

  const rawKey = String(renderTemplate(cfg.key || '', context)).trim();
  const renderRecordObj = rawObj => {
    const src = rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj) ? rawObj : {};
    const out = {};
    for (const [k, v] of Object.entries(src)) {
      if (typeof v === 'string') out[k] = renderTemplate(v, context);
      else out[k] = v;
    }
    return out;
  };

  if (op === 'add_replace') {
    const data = renderRecordObj(cfg.record);
    const res = await upsertRecord(db, workspaceId, storeId, { key: rawKey, data }, nowSec);
    return {
      data: {
        storeId,
        key: res.record.key,
        created: res.created,
        record: res.record.data,
        createdAt: res.record.createdAt,
        updatedAt: res.record.updatedAt,
      },
      message: `${res.created ? 'Đã thêm dòng' : 'Đã ghi đè dòng'} "${res.record.key}".`,
    };
  }
  if (op === 'get_record') {
    const res = await getRecord(db, workspaceId, storeId, rawKey);
    return {
      data: {
        storeId,
        exists: res.exists,
        key: res.key,
        record: res.data,
        createdAt: res.record?.createdAt || null,
        updatedAt: res.record?.updatedAt || null,
      },
      message: res.exists ? `Đã lấy dòng "${res.key}".` : `Không tìm thấy dòng "${res.key}".`,
    };
  }
  if (op === 'update_record') {
    const data = renderRecordObj(cfg.record);
    const res = await updateRecord(db, workspaceId, storeId, rawKey, { data, merge: true }, nowSec);
    return {
      data: {
        storeId,
        key: res.record.key,
        record: res.record.data,
        updatedAt: res.record.updatedAt,
      },
      message: `Đã cập nhật dòng "${res.record.key}".`,
    };
  }
  if (op === 'delete_record') {
    const res = await deleteRecords(db, workspaceId, storeId, [rawKey]);
    return {
      data: { storeId, key: rawKey, deleted: res.deleted > 0 },
      message: res.deleted > 0 ? `Đã xóa dòng "${rawKey}".` : `Không có dòng "${rawKey}" để xóa.`,
    };
  }
  if (op === 'search_records' || op === 'count_records') {
    const column = String(renderTemplate(cfg.filterColumn || '', context)).trim();
    const operator = String(cfg.filterOperator || 'equals').toLowerCase();
    const value = String(renderTemplate(cfg.filterValue ?? '', context));
    const q = String(renderTemplate(cfg.query || '', context)).trim();
    const limit = Math.max(1, Math.min(200, Number(cfg.limit || 50)));
    const res = await listRecords(db, workspaceId, storeId, { q, column, operator, value, limit });
    if (op === 'count_records') {
      return {
        data: { storeId, count: res.matched, total: res.total },
        message: `Đếm được ${res.matched} dòng khớp (tổng ${res.total}).`,
      };
    }
    return {
      data: {
        storeId,
        count: res.matched,
        total: res.total,
        records: res.records.map(r => ({ key: r.key, ...r.data, createdAt: r.createdAt, updatedAt: r.updatedAt })),
        first: res.records[0] ? { key: res.records[0].key, ...res.records[0].data } : null,
      },
      message: `Tìm thấy ${res.matched} dòng khớp.`,
    };
  }
  throw httpErr(`Thao tác Bảng dữ liệu không hợp lệ: "${op}".`, 400);
}
