// CyberSMA Autos Flow Execution Engine (v2 Graph + Legacy Linear compatible).
// Free Plan safe: zero Queues/Containers/eval, strict SSRF protection, loop depth guard,
// cycle/execution cap, daily run limit, unlimited nodes per flow, and automatic 7-day log retention.

import { decryptJson, generateOpaqueId } from './crypto.js';
import { runStoreNodeOp, STORE_NODE_OPS } from './stores.js';
import {
  runAiNode,
  runChatNotify,
  runCryptoUtil,
  runDataFormat,
  runGoogleSheets,
  runHtmlExtract,
  runNetProbe,
  runRssReader,
} from './nodes-ext.js';

export const MAX_RECURSION_DEPTH = 2;
export const MAX_NODE_EXECUTIONS = 200;
export const MAX_ITERATOR_ITEMS = 50;
export const MAX_DATASTORE_KEYS = 500;
export const MAX_DATASTORE_VALUE_BYTES = 32 * 1024;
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
  'router',
  'iterator',
  'aggregator',
  'datastore',
  'text_parser',
  'date_time',
  'set_variable',
  // v0.3.0 CyberSMA native + Cloudflare universal nodes
  'it_asset_lookup',
  'desk_action',
  'docs_search',
  'chat_notify',
  'webhook_response',
  'html_extract',
  'rss_reader',
  'net_probe',
  'data_format',
  'crypto_util',
  'google_sheets',
  'ai_node',
]);

export function getLimits(env = {}, { unlimited = false } = {}) {
  if (unlimited) {
    return {
      maxActiveFlows: 10000,
      maxStepsPerFlow: 0,
      maxRunsPerDay: 1000000,
      logRetentionDays: 30,
      maxDatastoreKeys: 50000,
      maxIteratorItems: MAX_ITERATOR_ITEMS,
      maxAiCallsPerDay: 100000,
      maxVariables: 10000,
      maxStores: 500,
      unlimited: true,
    };
  }
  return {
    maxActiveFlows: Math.max(1, Number(env.MAX_ACTIVE_FLOWS || DEFAULT_MAX_ACTIVE_FLOWS)),
    maxStepsPerFlow: 0, // 0 = không giới hạn
    maxRunsPerDay: Math.max(1, Number(env.MAX_RUNS_PER_DAY || DEFAULT_MAX_RUNS_PER_DAY)),
    logRetentionDays: Math.max(1, Number(env.LOG_RETENTION_DAYS || DEFAULT_LOG_RETENTION_DAYS)),
    maxDatastoreKeys: MAX_DATASTORE_KEYS,
    maxIteratorItems: MAX_ITERATOR_ITEMS,
    maxAiCallsPerDay: Math.max(1, Number(env.MAX_AI_CALLS_PER_DAY || 50)),
    maxVariables: 100,
    maxStores: 10,
    unlimited: false,
  };
}

function normalizeEdgeFilter(rawFilter) {
  if (!rawFilter || typeof rawFilter !== 'object') return null;
  if (Array.isArray(rawFilter.groups)) {
    const groups = rawFilter.groups
      .filter(g => Array.isArray(g))
      .map(g => g
        .filter(r => r && typeof r === 'object' && String(r.field || '').trim())
        .map(r => ({
          field: String(r.field).trim(),
          operator: String(r.operator || 'equals').toLowerCase(),
          value: r.value ?? '',
        })))
      .filter(g => g.length > 0);
    return groups.length > 0 ? { groups } : null;
  }
  if (String(rawFilter.field || '').trim()) {
    return {
      field: String(rawFilter.field).trim(),
      operator: String(rawFilter.operator || 'equals').toLowerCase(),
      value: rawFilter.value ?? '',
    };
  }
  return null;
}

export function normalizeFlowGraph(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput || '[]');
    } catch {
      parsed = [];
    }
  }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.nodes)) {
    const triggerUi = {
      x: Number(parsed.triggerUi?.x ?? 80),
      y: Number(parsed.triggerUi?.y ?? 200),
    };
    const nodes = parsed.nodes
      .filter(n => n && typeof n === 'object' && n.id)
      .map((n, idx) => {
        const { id, type, name, ui, onError, config, ...rest } = n;
        const mergedConfig = config && typeof config === 'object' ? { ...config } : { ...rest };
        return {
          id: String(id),
          type: String(type || 'http_request').toLowerCase(),
          name: String(name || `Bước ${idx + 1}`).slice(0, 120),
          ui: { x: Number(ui?.x ?? 80 + (idx + 1) * 210), y: Number(ui?.y ?? 200) },
          onError: ['ignore', 'resume', 'stop'].includes(onError) ? onError : 'stop',
          config: mergedConfig,
        };
      });
    const edges = (Array.isArray(parsed.edges) ? parsed.edges : [])
      .filter(e => e && typeof e === 'object' && e.source && e.target)
      .map((e, idx) => ({
        id: String(e.id || `e${idx + 1}`),
        source: String(e.source),
        target: String(e.target),
        label: String(e.label || '').slice(0, 80),
        isFallback: Boolean(e.isFallback),
        isErrorRoute: Boolean(e.isErrorRoute),
        disabled: Boolean(e.disabled),
        filter: normalizeEdgeFilter(e.filter),
      }));
    return { version: 2, triggerUi, nodes, edges };
  }

  // Legacy linear array -> convert automatically to v2 graph
  const arr = Array.isArray(parsed) ? parsed : [];
  const nodes = arr.map((step, idx) => {
    const s = step && typeof step === 'object' ? step : {};
    const { id, type, name, ui, onError, config, ...rest } = s;
    return {
      id: String(id || `n${idx + 1}`),
      type: String(type || 'http_request').toLowerCase(),
      name: String(name || `Bước ${idx + 1}`).slice(0, 120),
      ui: { x: Number(ui?.x ?? 80 + (idx + 1) * 210), y: Number(ui?.y ?? 200) },
      onError: ['ignore', 'resume', 'stop'].includes(onError) ? onError : 'stop',
      config: config && typeof config === 'object' ? { ...config } : { ...rest },
    };
  });
  const edges = [];
  for (let i = 0; i < nodes.length; i += 1) {
    edges.push({
      id: `e${i + 1}`,
      source: i === 0 ? 'trigger' : nodes[i - 1].id,
      target: nodes[i].id,
      label: '',
      isFallback: false,
      isErrorRoute: false,
      disabled: false,
      filter: null,
    });
  }
  return { version: 2, triggerUi: { x: 80, y: 200 }, nodes, edges };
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

function evaluateSingleRule(rule, context) {
  if (!rule || !rule.field) return true;
  const actual = getPathValue(context, rule.field);
  const op = String(rule.operator || 'equals').toLowerCase();
  const expectedRaw = rule.value;
  if (op === 'exists') {
    return actual !== undefined && actual !== null && String(actual).trim() !== '';
  }
  if (op === 'not_exists') {
    return actual === undefined || actual === null || String(actual).trim() === '';
  }
  if (actual === undefined || actual === null) return false;
  const actualStr = String(actual).trim().toLowerCase();
  const expectedStr = String(expectedRaw ?? '').trim().toLowerCase();
  if (op === 'equals') return actualStr === expectedStr;
  if (op === 'not_equals') return actualStr !== expectedStr;
  if (op === 'contains') return actualStr.includes(expectedStr);
  if (op === 'not_contains') return !actualStr.includes(expectedStr);
  if (op === 'gt') return Number(actual) > Number(expectedRaw);
  if (op === 'gte') return Number(actual) >= Number(expectedRaw);
  if (op === 'lt') return Number(actual) < Number(expectedRaw);
  if (op === 'lte') return Number(actual) <= Number(expectedRaw);
  if (op === 'in') {
    const list = Array.isArray(expectedRaw)
      ? expectedRaw.map(v => String(v).trim().toLowerCase())
      : expectedStr.split(',').map(v => v.trim()).filter(Boolean);
    return list.includes(actualStr);
  }
  return false;
}

export function evaluateFilter(filter, context) {
  if (!filter || typeof filter !== 'object') return true;
  if (Array.isArray(filter.groups)) {
    const activeGroups = filter.groups
      .filter(g => Array.isArray(g))
      .map(g => g.filter(r => r && String(r.field || '').trim()))
      .filter(g => g.length > 0);
    if (!activeGroups.length) return true;
    return activeGroups.some(group => group.every(rule => evaluateSingleRule(rule, context)));
  }
  return evaluateSingleRule(filter, context);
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

export async function datastoreOp(db, workspaceId, { operation, key, value, ttlSeconds, delta = 1 }, nowSec = Math.floor(Date.now() / 1000)) {
  const op = String(operation || 'get').toLowerCase();
  const cleanKey = String(key || '').trim().slice(0, 160);
  if (!cleanKey) throw new Error('Thiếu khóa (key) cho Data Store.');

  if (op === 'get') {
    const row = await db.prepare(
      'SELECT store_key, value_json, expires_at, updated_at FROM autos_datastore WHERE workspace_id = ? AND store_key = ? LIMIT 1',
    ).bind(workspaceId, cleanKey).first();
    if (!row) return { exists: false, key: cleanKey, value: null };
    if (row.expires_at && Number(row.expires_at) <= nowSec) {
      await db.prepare('DELETE FROM autos_datastore WHERE workspace_id = ? AND store_key = ?').bind(workspaceId, cleanKey).run();
      return { exists: false, key: cleanKey, value: null, expired: true };
    }
    let parsed = null;
    try { parsed = JSON.parse(row.value_json || 'null'); } catch { parsed = row.value_json; }
    return { exists: true, key: cleanKey, value: parsed, expiresAt: row.expires_at ? Number(row.expires_at) : null };
  }

  if (op === 'delete') {
    await db.prepare('DELETE FROM autos_datastore WHERE workspace_id = ? AND store_key = ?').bind(workspaceId, cleanKey).run();
    return { deleted: true, key: cleanKey };
  }

  if (op === 'increment') {
    const existing = await datastoreOp(db, workspaceId, { operation: 'get', key: cleanKey }, nowSec);
    const nextVal = (Number(existing.value) || 0) + (Number(delta) || 1);
    return datastoreOp(db, workspaceId, { operation: 'set', key: cleanKey, value: nextVal, ttlSeconds }, nowSec);
  }

  if (op === 'set') {
    const serialized = JSON.stringify(value ?? null);
    if (new TextEncoder().encode(serialized).byteLength > MAX_DATASTORE_VALUE_BYTES) {
      throw new Error('Giá trị Data Store vượt quá giới hạn 32 KB.');
    }
    const existing = await db.prepare(
      'SELECT store_key FROM autos_datastore WHERE workspace_id = ? AND store_key = ? LIMIT 1',
    ).bind(workspaceId, cleanKey).first();
    if (!existing) {
      const cntRow = await db.prepare('SELECT COUNT(*) AS cnt FROM autos_datastore WHERE workspace_id = ?').bind(workspaceId).first();
      if (Number(cntRow?.cnt || 0) >= MAX_DATASTORE_KEYS) {
        throw new Error(`Data Store đã đạt giới hạn ${MAX_DATASTORE_KEYS} khóa / workspace.`);
      }
    }
    const ttl = Number(ttlSeconds || 0);
    const expiresAt = ttl > 0 ? nowSec + Math.floor(ttl) : null;
    await db.prepare(`INSERT INTO autos_datastore (workspace_id, store_key, value_json, expires_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id, store_key) DO UPDATE SET
        value_json = excluded.value_json,
        expires_at = excluded.expires_at,
        updated_at = excluded.updated_at`)
      .bind(workspaceId, cleanKey, serialized, expiresAt, nowSec).run();
    return { exists: true, key: cleanKey, value: value ?? null, expiresAt };
  }

  throw new Error(`Thao tác Data Store không hợp lệ: "${op}".`);
}

function runTextParser(cfg, context) {
  const input = String(renderTemplate(cfg.input ?? '', context)).slice(0, 8000);
  const op = String(cfg.operation || 'trim_lower').toLowerCase();
  if (op === 'trim_lower') return { text: input.trim().toLowerCase() };
  if (op === 'trim_upper') return { text: input.trim().toUpperCase() };
  if (op === 'split') {
    const sep = String(cfg.separator ?? ',');
    const items = input.split(sep).map(s => s.trim()).filter(Boolean);
    return { items, count: items.length, text: input };
  }
  if (op === 'replace') {
    const search = String(cfg.pattern ?? '');
    const rep = String(renderTemplate(cfg.replacement ?? '', context));
    return { text: search ? input.split(search).join(rep) : input };
  }
  if (op === 'substring') {
    const start = Math.max(0, Number(cfg.start || 0));
    const end = cfg.end !== undefined && cfg.end !== '' ? Number(cfg.end) : undefined;
    return { text: input.slice(start, end) };
  }
  if (op === 'regex_extract') {
    const pattern = String(cfg.pattern || '').slice(0, 160);
    if (!pattern) return { matched: false, value: '', groups: [] };
    try {
      const re = new RegExp(pattern, cfg.flags || 'i');
      const m = re.exec(input);
      return m
        ? { matched: true, value: m[1] ?? m[0], fullMatch: m[0], groups: m.slice(1) }
        : { matched: false, value: '', groups: [] };
    } catch (err) {
      throw new Error(`Biểu thức Regex không hợp lệ: ${err.message}`);
    }
  }
  throw new Error(`Thao tác Text Parser không hợp lệ: "${op}".`);
}

function runDateTime(cfg, context, nowSec) {
  const rawInput = cfg.input ? String(renderTemplate(cfg.input, context)).trim() : '';
  let ms = nowSec * 1000;
  if (rawInput) {
    const asNum = Number(rawInput);
    if (Number.isFinite(asNum) && asNum > 0) {
      ms = asNum < 1e12 ? asNum * 1000 : asNum;
    } else {
      const parsed = Date.parse(rawInput);
      if (!Number.isNaN(parsed)) ms = parsed;
    }
  }
  const offsetDays = Number(cfg.offsetDays || 0);
  const offsetMinutes = Number(cfg.offsetMinutes || 0);
  ms += offsetDays * 86_400_000 + offsetMinutes * 60_000;
  const tz = String(cfg.timezone || 'Asia/Ho_Chi_Minh');
  const d = new Date(ms);
  let viDate;
  let viDateTime;
  let dateOnly;
  try {
    viDate = new Intl.DateTimeFormat('vi-VN', { timeZone: tz, dateStyle: 'short' }).format(d);
    viDateTime = new Intl.DateTimeFormat('vi-VN', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(d);
    dateOnly = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    viDate = d.toISOString().slice(0, 10);
    viDateTime = d.toISOString();
    dateOnly = d.toISOString().slice(0, 10);
  }
  return {
    iso: d.toISOString(),
    unix: Math.floor(ms / 1000),
    viDate,
    viDateTime,
    dateOnly,
    timezone: tz,
  };
}

async function runSingleNode(env, workspaceId, node, context, { depth, fetchImpl, nowSec }) {
  const type = String(node?.type || '').toLowerCase();
  const cfg = node.config || {};
  if (!ALLOWED_STEP_TYPES.has(type)) {
    throw new Error(`Loại node không được hỗ trợ: "${type}".`);
  }

  if (type === 'router') {
    return { status: 'success', data: { routed: true }, message: 'Đánh giá điều kiện rẽ nhánh.' };
  }

  if (type === 'filter') {
    const matched = evaluateFilter(cfg, context);
    return {
      status: matched ? 'success' : 'skipped',
      data: { matched, field: cfg.field || '', operator: cfg.operator || 'equals' },
      message: matched ? 'Khớp điều kiện lọc.' : 'Không khớp điều kiện lọc — dừng nhánh.',
    };
  }

  if (type === 'transform') {
    const output = renderTemplate(cfg.output && typeof cfg.output === 'object' ? cfg.output : {}, context);
    return {
      status: 'success',
      data: output,
      message: `Đã tạo ${Object.keys(output).length} trường dữ liệu.`,
    };
  }

  if (type === 'set_variable') {
    const varsObj = cfg.vars && typeof cfg.vars === 'object'
      ? renderTemplate(cfg.vars, context)
      : (cfg.key ? { [String(cfg.key).trim()]: renderTemplate(cfg.value ?? '', context) } : {});
    if (!context.vars || typeof context.vars !== 'object') context.vars = {};
    Object.assign(context.vars, varsObj);
    return {
      status: 'success',
      data: varsObj,
      message: `Đã đặt ${Object.keys(varsObj).length} biến tạm.`,
    };
  }

  if (type === 'text_parser') {
    const data = runTextParser(cfg, context);
    return { status: 'success', data, message: `Xử lý văn bản (${cfg.operation || 'trim_lower'}).` };
  }

  if (type === 'date_time') {
    const data = runDateTime(cfg, context, nowSec);
    return { status: 'success', data, message: `${data.viDateTime} (${data.timezone})` };
  }

  if (type === 'datastore') {
    const op = String(cfg.operation || 'get').toLowerCase();
    if (STORE_NODE_OPS.has(op)) {
      const out = await runStoreNodeOp(env.DB, workspaceId, cfg, context, { renderTemplate }, nowSec);
      return { status: 'success', data: out.data, message: out.message };
    }
    const key = renderTemplate(cfg.key || '', context);
    const val = cfg.value !== undefined ? renderTemplate(cfg.value, context) : undefined;
    const data = await datastoreOp(env.DB, workspaceId, {
      operation: op,
      key,
      value: val,
      ttlSeconds: cfg.ttlSeconds,
      delta: cfg.delta,
    }, nowSec);
    return { status: 'success', data, message: `Data Store ${op.toUpperCase()} "${key}"${op === 'get' ? (data.exists ? ' (tìm thấy)' : ' (trống)') : ''}.` };
  }

  if (type === 'aggregator') {
    let items = [];
    if (Array.isArray(context._iterItems)) {
      items = context._iterItems;
    } else if (cfg.sourceField) {
      const src = getPathValue(context, cfg.sourceField);
      if (Array.isArray(src)) items = src;
    }
    const separator = cfg.separator !== undefined ? String(cfg.separator) : '\n';
    const tpl = cfg.itemTemplate ? String(cfg.itemTemplate) : '';
    const lines = items.map((item, idx) => {
      if (tpl) {
        return renderTemplate(tpl, { ...context, item, index: idx });
      }
      return typeof item === 'object' ? JSON.stringify(item) : String(item);
    });
    const text = lines.join(separator);
    return {
      status: 'success',
      data: { count: items.length, items, text },
      message: `Đã gom ${items.length} phần tử.`,
    };
  }

  if (type === 'send_email') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối dịch vụ Email dùng chung (PLATFORM_SERVICE).');
    const to = String(renderTemplate(cfg.to || '', context)).trim();
    const subject = String(renderTemplate(cfg.subject || `[Autos] ${context.flow.name}`, context)).trim();
    const text = String(renderTemplate(cfg.text || '', context));
    const html = cfg.html
      ? String(renderTemplate(cfg.html, context))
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
      title: String(renderTemplate(cfg.title || `[Autos] ${context.flow.name}`, context)).trim(),
      description: String(renderTemplate(cfg.description || '', context)).trim(),
      template: String(cfg.template || 'STANDARD').toUpperCase(),
      category: String(cfg.category || 'OTHER').toUpperCase(),
      priority: String(cfg.priority || 'MEDIUM').toUpperCase(),
      fullName: String(renderTemplate(cfg.fullName || '', context)).trim(),
      email: String(renderTemplate(cfg.email || '', context)).trim(),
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

  if (type === 'it_asset_lookup') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối IT Asset qua PLATFORM_SERVICE.');
    const q = String(renderTemplate(cfg.query || cfg.email || '', context)).trim();
    const base = env.PLATFORM_IT_ASSET_DIRECTORY_URL || 'https://cybersma.org/api/internal/it-asset/directory';
    const target = new URL(base);
    target.searchParams.set('workspaceId', workspaceId);
    target.searchParams.set('q', q);
    const res = await platformFetcher(env, fetchImpl)(target.toString(), {
      method: 'GET',
      headers: { 'x-portal-service-token': token },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.message || body?.error || `Tra cứu IT Asset lỗi (HTTP ${res.status}).`);
    const employees = Array.isArray(body?.employees) ? body.employees : [];
    return {
      status: 'success',
      data: { found: employees.length > 0, count: employees.length, employee: employees[0] || null, employees },
      message: employees.length ? `Tìm thấy ${employees.length} hồ sơ nhân viên trong IT Asset.` : `Không tìm thấy "${q}" trong IT Asset.`,
    };
  }

  if (type === 'docs_search') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối Docs qua PLATFORM_SERVICE.');
    const q = String(renderTemplate(cfg.query || '', context)).trim();
    const visibility = cfg.includeInternal ? 'all' : 'public';
    const limit = Math.min(20, Math.max(1, Number(cfg.limit || 5)));
    const base = env.PLATFORM_DOCS_SEARCH_URL || 'https://cybersma.org/api/internal/docs/search';
    const target = new URL(base);
    target.searchParams.set('workspaceId', workspaceId);
    target.searchParams.set('q', q);
    target.searchParams.set('visibility', visibility);
    target.searchParams.set('limit', String(limit));
    const res = await platformFetcher(env, fetchImpl)(target.toString(), {
      method: 'GET',
      headers: { 'x-portal-service-token': token },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.message || body?.error || `Tra cứu Docs lỗi (HTTP ${res.status}).`);
    const items = Array.isArray(body?.items) ? body.items : [];
    return {
      status: 'success',
      data: { count: items.length, top: items[0] || null, items },
      message: items.length ? `Tìm thấy ${items.length} bài viết Docs.` : `Không tìm thấy bài Docs khớp "${q}".`,
    };
  }

  if (type === 'desk_action') {
    const token = platformToken(env);
    if (!token) throw new Error('Chưa cấu hình kết nối Desk qua PLATFORM_SERVICE.');
    const action = String(cfg.action || 'create_ticket').toLowerCase();
    const payload = {
      workspaceId,
      action,
      ...(cfg.title !== undefined ? { title: String(renderTemplate(cfg.title, context)) } : {}),
      ...(cfg.description !== undefined ? { description: String(renderTemplate(cfg.description, context)) } : {}),
      ...(cfg.body !== undefined ? { body: String(renderTemplate(cfg.body, context)) } : {}),
      ...(cfg.ticketId !== undefined ? { ticketId: String(renderTemplate(cfg.ticketId, context)) } : {}),
      ...(cfg.ticketCode !== undefined ? { ticketCode: String(renderTemplate(cfg.ticketCode, context)) } : {}),
      ...(cfg.status ? { status: cfg.status } : {}),
      ...(cfg.priority ? { priority: cfg.priority } : {}),
      ...(cfg.category ? { category: cfg.category } : {}),
      ...(cfg.assigneeName !== undefined ? { assigneeName: String(renderTemplate(cfg.assigneeName, context)) } : {}),
      ...(cfg.requesterName !== undefined ? { requesterName: String(renderTemplate(cfg.requesterName, context)) } : {}),
      ...(cfg.requesterEmail !== undefined ? { requesterEmail: String(renderTemplate(cfg.requesterEmail, context)) } : {}),
      ...(cfg.isInternal !== undefined ? { isInternal: Boolean(cfg.isInternal) } : {}),
      ...(cfg.breachedOnly !== undefined ? { breachedOnly: Boolean(cfg.breachedOnly) } : {}),
      ...(cfg.limit !== undefined ? { limit: Number(cfg.limit) } : {}),
      authorName: String(renderTemplate(cfg.authorName || 'CyberSMA Autos', context)),
    };
    const url = env.PLATFORM_DESK_ACTIONS_URL || 'https://cybersma.org/api/internal/desk/actions';
    const res = await platformFetcher(env, fetchImpl)(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-portal-service-token': token },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.ok !== true) {
      throw new Error(body?.message || body?.error || `Desk action "${action}" thất bại (HTTP ${res.status}).`);
    }
    return {
      status: 'success',
      data: body,
      message: action === 'list_tickets'
        ? `Lấy ${body.count ?? 0} ticket từ Desk.`
        : `Desk ${action} thành công${body.ticket?.ticketCode ? ` (${body.ticket.ticketCode})` : ''}.`,
    };
  }

  if (type === 'webhook_response') {
    const statusCode = Math.min(599, Math.max(200, Number(cfg.statusCode || 200)));
    const contentType = String(cfg.contentType || 'application/json; charset=utf-8');
    const rawBody = cfg.body !== undefined ? renderTemplate(cfg.body, context) : { ok: true };
    context.webhookResponse = { statusCode, contentType, body: rawBody };
    return {
      status: 'success',
      data: { statusCode, body: rawBody },
      message: `Đặt phản hồi Webhook HTTP ${statusCode}.`,
    };
  }

  const extDeps = { resolveConnectionConfig, datastoreOp, renderTemplate, getPathValue, isSafeExternalUrl, fetchImpl, nowSec, depth };
  if (type === 'chat_notify') return runChatNotify(env, workspaceId, cfg, context, extDeps);
  if (type === 'html_extract') return runHtmlExtract(cfg, context, extDeps);
  if (type === 'rss_reader') return runRssReader(env, workspaceId, cfg, context, extDeps);
  if (type === 'net_probe') return runNetProbe(cfg, context, extDeps);
  if (type === 'data_format') return runDataFormat(cfg, context, extDeps);
  if (type === 'crypto_util') return runCryptoUtil(env, workspaceId, cfg, context, extDeps);
  if (type === 'google_sheets') return runGoogleSheets(env, workspaceId, cfg, context, extDeps);
  if (type === 'ai_node') return runAiNode(env, workspaceId, cfg, context, extDeps);

  if (type === 'http_request') {
    const conn = cfg.connectionId ? await resolveConnectionConfig(env, workspaceId, cfg.connectionId) : null;
    const rawUrl = String(renderTemplate(cfg.url || conn?.config?.url || '', context)).trim();
    const safe = isSafeExternalUrl(rawUrl);
    if (!safe.ok) throw new Error(safe.reason);

    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(cfg.method || 'POST').toUpperCase())
      ? String(cfg.method || 'POST').toUpperCase()
      : 'POST';
    const headers = {
      'user-agent': 'CyberSMA-Autos/0.2',
      'x-cybersma-autos-depth': String(depth + 1),
    };
    if (conn?.config?.bearerToken) headers.authorization = `Bearer ${conn.config.bearerToken}`;
    if (conn?.config?.headers && typeof conn.config.headers === 'object') {
      for (const [k, v] of Object.entries(conn.config.headers)) {
        if (k && v !== undefined && v !== null) headers[String(k)] = String(renderTemplate(v, context));
      }
    }
    if (cfg.headers && typeof cfg.headers === 'object') {
      for (const [k, v] of Object.entries(cfg.headers)) {
        if (k && v !== undefined && v !== null) headers[String(k)] = String(renderTemplate(v, context));
      }
    }

    let bodyToSend;
    if (method !== 'GET') {
      if (conn?.kind === 'discord' && cfg.body && !cfg.body.content && cfg.body.text) {
        bodyToSend = JSON.stringify({ content: renderTemplate(cfg.body.text, context) });
      } else if (conn?.kind === 'telegram' && conn?.config?.chatId) {
        const text = renderTemplate(cfg.body?.text || context.trigger?.message || context.flow.name, context);
        bodyToSend = JSON.stringify({ chat_id: conn.config.chatId, text });
      } else if (cfg.body !== undefined) {
        const rendered = renderTemplate(cfg.body, context);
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
      const res = await fetchImpl(safe.url, { method, headers, body: bodyToSend, signal: controller.signal });
      const text = await res.text().catch(() => '');
      let parsed = text.slice(0, 1000);
      try { parsed = JSON.parse(text); } catch { /* plain text response */ }
      if (!res.ok) throw new Error(`HTTP ${res.status} từ đích ${new URL(safe.url).hostname}`);
      return {
        status: 'success',
        data: { httpStatus: res.status, body: parsed },
        message: `${method} ${new URL(safe.url).hostname} → HTTP ${res.status}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(`Loại node không hợp lệ: "${type}".`);
}

export async function executeFlow(env, workspaceId, flow, triggerPayload = {}, options = {}) {
  const {
    triggerSource = 'manual',
    depth = 0,
    fetchImpl = fetch,
    nowSec = Math.floor(Date.now() / 1000),
    unlimited = false,
  } = options;
  const limits = getLimits(env, { unlimited: Boolean(unlimited) });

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

  const rawGraph = flow.graph || flow.steps || flow.steps_json || [];
  const graph = normalizeFlowGraph(rawGraph);
  const nodeMap = new Map(graph.nodes.map(n => [n.id, n]));
  const outEdges = new Map();
  for (const edge of graph.edges) {
    const list = outEdges.get(edge.source) || [];
    list.push(edge);
    outEdges.set(edge.source, list);
  }

  const startedAt = Date.now();
  const initialVars = {};
  try {
    const varsRes = await env.DB.prepare(
      'SELECT var_key, var_value FROM autos_variables WHERE workspace_id = ? LIMIT 100',
    ).bind(workspaceId).all();
    for (const row of varsRes?.results || []) {
      if (row?.var_key) initialVars[String(row.var_key)] = String(row.var_value ?? '');
    }
  } catch {
    // Gracefully ignore when running against an older schema or mock DB without autos_variables.
  }

  const context = {
    flow: { id: flow.id, name: flow.name, code: flow.flow_code || '' },
    trigger: triggerPayload && typeof triggerPayload === 'object' ? triggerPayload : { value: triggerPayload },
    vars: initialVars,
    nodes: {},
    steps: [],
    unlimitedSaasLimits: Boolean(unlimited),
  };
  const stepsLog = [];
  let executionCount = 0;
  let hasFatalError = false;
  let errorMessage = '';
  let anySkipped = false;

  function pushLog(node, status, durationMs, message, data) {
    const entry = {
      index: stepsLog.length,
      nodeId: node.id,
      name: node.name || node.id,
      type: node.type,
      status,
      durationMs,
      message: message || '',
      ...(data !== undefined ? { data } : {}),
    };
    stepsLog.push(entry);
    context.steps.push({ status, data });
    context.nodes[node.id] = { status, data };
  }

  async function traverseEdges(sourceId, { stopAtAggregator = false, iterCollector = null } = {}) {
    const edges = (outEdges.get(sourceId) || []).filter(e => !e.isErrorRoute && !e.disabled);
    if (!edges.length) return;
    const sourceNode = nodeMap.get(sourceId);
    const isRouter = sourceNode?.type === 'router';

    const normalEdges = edges.filter(e => !e.isFallback);
    const fallbackEdges = edges.filter(e => e.isFallback);

    let matchedAnyNormal = false;
    for (const edge of normalEdges) {
      if (edge.filter && !evaluateFilter(edge.filter, context)) {
        if (!isRouter) anySkipped = true;
        continue;
      }
      matchedAnyNormal = true;
      await runNode(edge.target, { stopAtAggregator, iterCollector });
    }
    if (!matchedAnyNormal && fallbackEdges.length > 0) {
      for (const edge of fallbackEdges) {
        await runNode(edge.target, { stopAtAggregator, iterCollector });
      }
    }
  }

  async function runNode(nodeId, { stopAtAggregator = false, iterCollector = null } = {}) {
    const node = nodeMap.get(nodeId);
    if (!node) return;
    if (stopAtAggregator && node.type === 'aggregator') {
      if (iterCollector && !iterCollector.aggregators.includes(node.id)) {
        iterCollector.aggregators.push(node.id);
      }
      return;
    }

    executionCount += 1;
    if (executionCount > MAX_NODE_EXECUTIONS) {
      hasFatalError = true;
      errorMessage = `Vượt quá giới hạn ${MAX_NODE_EXECUTIONS} lượt thực thi node/lần chạy (nghi ngờ vòng lặp).`;
      pushLog(node, 'failed', 0, errorMessage);
      return;
    }

    const stepStart = Date.now();
    if (node.type === 'iterator') {
      const cfg = node.config || {};
      let rawArr = cfg.arrayField ? getPathValue(context, cfg.arrayField) : context.trigger?.items;
      if (typeof rawArr === 'string') {
        rawArr = rawArr.split(cfg.separator || ',').map(s => s.trim()).filter(Boolean);
      }
      if (!Array.isArray(rawArr)) rawArr = rawArr !== undefined && rawArr !== null ? [rawArr] : [];
      const items = rawArr.slice(0, MAX_ITERATOR_ITEMS);
      const collector = { items: [], aggregators: [] };

      for (let i = 0; i < items.length; i += 1) {
        const prevItem = context.item;
        const prevIndex = context.index;
        context.item = items[i];
        context.index = i;
        const beforeLen = stepsLog.length;
        await traverseEdges(node.id, { stopAtAggregator: true, iterCollector: collector });
        const lastOut = stepsLog.length > beforeLen ? stepsLog[stepsLog.length - 1].data : items[i];
        collector.items.push(lastOut !== undefined ? lastOut : items[i]);
        context.item = prevItem;
        context.index = prevIndex;
        if (hasFatalError) break;
      }

      pushLog(node, 'success', Math.max(0, Date.now() - stepStart), `Đã lặp ${items.length} phần tử (tối đa ${MAX_ITERATOR_ITEMS}).`, { count: items.length, truncated: rawArr.length > MAX_ITERATOR_ITEMS });

      if (!hasFatalError && collector.aggregators.length > 0) {
        const prevAgg = context._iterItems;
        context._iterItems = collector.items;
        for (const aggId of collector.aggregators) {
          await runNode(aggId);
        }
        context._iterItems = prevAgg;
      }
      return;
    }

    try {
      const outcome = await runSingleNode(env, workspaceId, node, context, { depth, fetchImpl, nowSec });
      pushLog(node, outcome.status, Math.max(0, Date.now() - stepStart), outcome.message, outcome.data);
      if (outcome.status === 'skipped') {
        anySkipped = true;
        return;
      }
      await traverseEdges(node.id, { stopAtAggregator, iterCollector });
    } catch (err) {
      const msg = String(err?.message || 'Lỗi thực thi node.').slice(0, 500);
      const errEdges = (outEdges.get(node.id) || []).filter(e => e.isErrorRoute && !e.disabled);
      pushLog(node, 'failed', Math.max(0, Date.now() - stepStart), msg, { error: msg });
      if (errEdges.length > 0) {
        const prevErr = context.error;
        context.error = { message: msg, nodeId: node.id, nodeName: node.name };
        for (const edge of errEdges) {
          await runNode(edge.target, { stopAtAggregator, iterCollector });
        }
        context.error = prevErr;
        return;
      }
      if (node.onError === 'ignore' || node.onError === 'resume') {
        await traverseEdges(node.id, { stopAtAggregator, iterCollector });
        return;
      }
      hasFatalError = true;
      errorMessage = msg;
    }
  }

  // Kick off from virtual 'trigger' node
  await traverseEdges('trigger');

  const finalStatus = hasFatalError
    ? 'failed'
    : (stepsLog.length === 0 || (anySkipped && stepsLog.every(s => s.status === 'skipped')))
      ? 'skipped'
      : 'success';

  const durationMs = Math.max(1, Date.now() - startedAt);
  const runId = generateOpaqueId(16);
  const retentionCutoff = nowSec - limits.logRetentionDays * 86400;

  await env.DB.batch([
    env.DB.prepare(`INSERT INTO autos_runs
      (workspace_id, id, flow_id, flow_name, trigger_source, status, duration_ms, steps_executed,
       trigger_payload_json, steps_log_json, error_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        workspaceId, runId, flow.id, flow.name || '', triggerSource, finalStatus, durationMs, stepsLog.length,
        JSON.stringify(context.trigger).slice(0, 8000),
        JSON.stringify(stepsLog).slice(0, 24000),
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
    webhookResponse: context.webhookResponse || null,
  };
}
