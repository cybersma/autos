const SVG_NS = 'http://www.w3.org/2000/svg';
const BUBBLE_W = 92;
const BUBBLE_CENTER_X = 46;
const BUBBLE_CENTER_Y = 33;

const state = {
  me: null,
  limits: { maxActiveFlows: 20, maxStepsPerFlow: 0, maxRunsPerDay: 1000, logRetentionDays: 7, maxDatastoreKeys: 500 },
  metrics: { activeFlows: 0, totalFlows: 0, runsToday: 0, connections: 0 },
  templates: [],
  flows: [],
  connections: [],
  runs: [],
  datastore: [],
  selectedFlowId: null,
  draftFlow: null,
  selection: { kind: 'trigger', id: 'trigger' }, // 'trigger' | 'node' | 'edge'
  lastWebhookToken: '',
  lastTestResult: null,
  testPayloadText: JSON.stringify({
    title: 'Server Web bị chậm',
    message: 'Độ trễ vượt ngưỡng 3 giây',
    severity: 'high',
    items: ['Laptop-01', 'Laptop-02', 'Monitor-05'],
    fullName: 'Nguyễn Văn A',
    email: 'a@company.com',
  }, null, 2),
  zoom: 1,
  lastFocusedInput: null,
};

const NODE_META = {
  // CyberSMA ecosystem
  it_asset_lookup: { short: 'LOOK', label: 'IT Asset · Tra cứu nhân viên', cat: 'cyber' },
  it_asset_ticket: { short: 'TCK', label: 'IT Asset · Tạo Ticket', cat: 'cyber' },
  desk_action: { short: 'DESK', label: 'Desk · Ticket / Ghi chú', cat: 'cyber' },
  docs_search: { short: 'DOCS', label: 'Docs · Tìm hướng dẫn', cat: 'cyber' },
  send_email: { short: 'MAIL', label: 'Email M365 dùng chung', cat: 'cyber' },
  // Flow control
  router: { short: 'RTR', label: 'Router (Rẽ nhánh)', cat: 'flow' },
  iterator: { short: 'ITR', label: 'Iterator (Tách mảng)', cat: 'flow' },
  aggregator: { short: 'AGG', label: 'Aggregator (Gom)', cat: 'flow' },
  filter: { short: 'FLT', label: 'Điều kiện lọc', cat: 'flow' },
  webhook_response: { short: 'RESP', label: 'Webhook Response JSON', cat: 'flow' },
  // Data / Cloudflare native / Security
  datastore: { short: 'KV', label: 'Data Store (Bộ nhớ)', cat: 'data' },
  text_parser: { short: 'TXT', label: 'Text Parser', cat: 'data' },
  date_time: { short: 'TIME', label: 'Ngày / Giờ VN', cat: 'data' },
  set_variable: { short: 'VAR', label: 'Đặt biến tạm', cat: 'data' },
  transform: { short: 'JSON', label: 'Biến đổi JSON', cat: 'data' },
  data_format: { short: 'FMT', label: 'Format (Bảng HTML / CSV / MD)', cat: 'data' },
  html_extract: { short: 'HTML', label: 'HTML Extractor (HTMLRewriter)', cat: 'data' },
  rss_reader: { short: 'RSS', label: 'RSS / Feed Watcher', cat: 'data' },
  net_probe: { short: 'DNS', label: 'Net / DNS / HTTP Probe', cat: 'data' },
  crypto_util: { short: 'HMAC', label: 'Crypto & Verify Chữ ký', cat: 'data' },
  // AI
  ai_node: { short: 'AI', label: 'AI (Workers AI / Gemini / OpenAI)', cat: 'ai' },
  // External connectors
  chat_notify: { short: 'CHAT', label: 'Chat Notify (Teams/Slack/TG)', cat: 'ext' },
  google_sheets: { short: 'XLS', label: 'Google Sheets (Read/Append)', cat: 'ext' },
  http_request: { short: 'HTTP', label: 'HTTP / REST API', cat: 'ext' },
};

const TRIGGER_LABELS = {
  webhook: 'Incoming Webhook',
  schedule: 'Chạy theo lịch (Cron)',
  manual: 'Chạy thủ công',
  'desk.ticket.created': 'Desk · Ticket mới',
  'desk.sla.breached': 'Desk · Quá hạn SLA',
  'pulse.monitor.down': 'Pulse · Website down',
  'pulse.monitor.recovered': 'Pulse · Website hồi phục',
  'it_asset.ticket.created': 'IT Asset · Ticket mới',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
  return node;
}

function toast(msg) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = msg;
  node.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3500);
}

function formatDate(unixSec) {
  if (!unixSec) return '—';
  return new Date(Number(unixSec) * 1000).toLocaleString('vi-VN');
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: options.body ? { 'content-type': 'application/json' } : undefined,
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  document.getElementById('tab-flows').hidden = tab !== 'flows';
  document.getElementById('tab-datastore').hidden = tab !== 'datastore';
  document.getElementById('tab-connections').hidden = tab !== 'connections';
  document.getElementById('tab-runs').hidden = tab !== 'runs';
  if (tab === 'datastore') loadDatastore();
  if (tab === 'connections') loadConnections();
  if (tab === 'runs') loadRuns();
}

function statusBadge(status) {
  if (status === 'success') return el('span', 'badge ok', 'Thành công');
  if (status === 'failed') return el('span', 'badge err', 'Lỗi');
  if (status === 'skipped') return el('span', 'badge warn', 'Bỏ qua (lọc)');
  return el('span', 'badge', 'Chưa chạy');
}

function ensureGraph(flow) {
  if (!flow.graph || !Array.isArray(flow.graph.nodes)) {
    flow.graph = { version: 2, triggerUi: { x: 60, y: 190 }, nodes: [], edges: [] };
  }
  if (!flow.graph.triggerUi) flow.graph.triggerUi = { x: 60, y: 190 };
  if (!Array.isArray(flow.graph.edges)) flow.graph.edges = [];
  return flow.graph;
}

function defaultNodeConfig(type) {
  if (type === 'router') return {};
  if (type === 'iterator') return { arrayField: 'trigger.items', separator: ',' };
  if (type === 'aggregator') return { itemTemplate: '• {{item}}', separator: '\n' };
  if (type === 'filter') return { field: 'trigger.severity', operator: 'equals', value: 'high' };
  if (type === 'datastore') return { operation: 'get', key: 'alert:{{trigger.title}}', value: '', ttlSeconds: 1800 };
  if (type === 'text_parser') return { operation: 'trim_lower', input: '{{trigger.message}}', pattern: '', replacement: '', separator: ',' };
  if (type === 'date_time') return { input: '', timezone: 'Asia/Ho_Chi_Minh', offsetDays: 0, offsetMinutes: 0 };
  if (type === 'set_variable') return { vars: { summary: '{{trigger.title}}' } };
  if (type === 'transform') return { output: { text: '{{trigger.title}} — {{trigger.message}}' } };
  if (type === 'send_email') return { to: 'admin@company.com', subject: '[Autos] {{trigger.title}}', text: '{{trigger.message}}', html: '' };
  if (type === 'it_asset_ticket') return { title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', template: 'STANDARD', category: 'OTHER', priority: 'MEDIUM', fullName: '{{trigger.fullName}}', email: '{{trigger.email}}' };
  if (type === 'it_asset_lookup') return { query: '{{trigger.email}}' };
  if (type === 'docs_search') return { query: '{{trigger.title}}', includeInternal: true, limit: 5 };
  if (type === 'desk_action') return { action: 'add_comment', ticketCode: '{{trigger.ticketCode}}', title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', body: '{{trigger.message}}', priority: 'medium', category: 'support', status: 'open', isInternal: true };
  if (type === 'chat_notify') return { channel: 'teams', connectionId: '', url: '', severity: 'info', title: '{{trigger.title}}', message: '{{trigger.message}}', linkUrl: '', linkLabel: 'Xem chi tiết', chatId: '' };
  if (type === 'webhook_response') return { statusCode: 200, contentType: 'application/json; charset=utf-8', body: { ok: true, message: 'Đã xử lý' } };
  if (type === 'html_extract') return { url: 'https://example.com', selectors: { heading: 'h1' } };
  if (type === 'rss_reader') return { url: 'https://www.cloudflarestatus.com/history.rss', limit: 5, dedup: true, storePrefix: '' };
  if (type === 'net_probe') return { mode: 'http', url: 'https://cybersma.org/api/health', expectedStatus: 200, containsText: '', domain: 'cybersma.org', recordType: 'A' };
  if (type === 'data_format') return { operation: 'html_table', sourceField: 'trigger.items', columns: '', input: '' };
  if (type === 'crypto_util') return { operation: 'sha256', input: '{{trigger.message}}', secret: '', signature: '', connectionId: '', failOnMismatch: true };
  if (type === 'google_sheets') return { operation: 'append_row', connectionId: '', spreadsheetId: '', range: 'Sheet1!A:D', values: ['{{trigger.title}}', '{{trigger.message}}'], matchColumn: '', matchValue: '' };
  if (type === 'ai_node') return { provider: 'workers_ai', connectionId: '', task: 'summarize', model: '', input: '{{trigger.message}}', schemaHint: '' };
  return { method: 'POST', url: '', connectionId: '', body: { text: '{{trigger.message}}' } };
}

function nextNodeId(graph) {
  let max = 0;
  for (const n of graph.nodes) {
    const m = /^n(\d+)$/.exec(n.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `n${max + 1}`;
}

function nextEdgeId(graph) {
  let max = 0;
  for (const e of graph.edges) {
    const m = /^ed(\d+)$/.exec(e.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `ed${max + 1}`;
}

function addNodeToGraph(type, sourceId = null) {
  if (!state.draftFlow || !state.me?.canEdit) return;
  const g = ensureGraph(state.draftFlow);
  const srcPos = sourceId === 'trigger'
    ? g.triggerUi
    : (g.nodes.find(n => n.id === sourceId)?.ui || (g.nodes[g.nodes.length - 1]?.ui || g.triggerUi));
  const siblings = sourceId ? g.edges.filter(e => e.source === sourceId).length : 0;
  const id = nextNodeId(g);
  const meta = NODE_META[type] || { label: type };
  const node = {
    id,
    type,
    name: meta.label.split(' (')[0],
    ui: {
      x: Math.max(40, Math.min(1980, srcPos.x + 200)),
      y: Math.max(40, Math.min(1040, srcPos.y + (siblings ? siblings * 120 : 0))),
    },
    onError: 'stop',
    config: defaultNodeConfig(type),
  };
  g.nodes.push(node);
  if (sourceId) {
    g.edges.push({
      id: nextEdgeId(g),
      source: sourceId,
      target: id,
      label: '',
      isFallback: false,
      isErrorRoute: false,
      filter: null,
    });
  }
  state.selection = { kind: 'node', id: node.id };
  renderCanvas();
  renderInspector();
}

function autoLayoutGraph() {
  if (!state.draftFlow) return;
  const g = ensureGraph(state.draftFlow);
  g.triggerUi = { x: 60, y: 200 };
  const adj = new Map();
  g.edges.forEach(e => {
    const arr = adj.get(e.source) || [];
    arr.push(e.target);
    adj.set(e.source, arr);
  });
  const levels = new Map([['trigger', 0]]);
  const queue = ['trigger'];
  while (queue.length) {
    const cur = queue.shift();
    const lv = levels.get(cur) || 0;
    for (const next of adj.get(cur) || []) {
      if (!levels.has(next)) {
        levels.set(next, lv + 1);
        queue.push(next);
      }
    }
  }
  const buckets = new Map();
  g.nodes.forEach(n => {
    const lv = levels.get(n.id) ?? 1;
    const b = buckets.get(lv) || [];
    b.push(n);
    buckets.set(lv, b);
  });
  for (const [lv, list] of buckets.entries()) {
    const baseY = 200 - ((list.length - 1) * 140) / 2;
    list.forEach((n, idx) => {
      n.ui = { x: 60 + lv * 205, y: Math.max(50, Math.round(baseY + idx * 140)) };
    });
  }
  renderCanvas();
}

function renderMetrics() {
  const box = document.getElementById('overview-metrics');
  const card = (label, value) => {
    const m = el('div', 'metric');
    m.append(el('small', '', label), el('strong', '', value));
    return m;
  };
  box.replaceChildren(
    card('Quy trình đang bật', `${state.metrics.activeFlows} / ${state.limits.maxActiveFlows}`),
    card('Lượt chạy hôm nay', `${state.metrics.runsToday} / ${state.limits.maxRunsPerDay.toLocaleString('vi-VN')}`),
    card('Số node / quy trình', 'Không giới hạn'),
    card('Lưu nhật ký', `${state.limits.logRetentionDays} ngày`),
  );
}

async function loadOverview() {
  const data = await api('/api/overview');
  state.limits = data.limits || state.limits;
  state.metrics = data.metrics || state.metrics;
  if (data.workspaceSlug) document.getElementById('workspace-badge').textContent = `autos-${data.workspaceSlug}.cybersma.org`;
  renderMetrics();
}

async function loadFlows() {
  const data = await api('/api/flows');
  state.flows = data.flows || [];
  renderFlowList();
}

function renderFlowList() {
  const list = document.getElementById('flow-list');
  if (!state.flows.length) {
    list.replaceChildren(el('p', 'muted', 'Chưa có quy trình nào. Mở mục Mẫu tạo nhanh bên trên!'));
    return;
  }
  list.replaceChildren(...state.flows.map(f => {
    const row = el('button', `flow-row${state.selectedFlowId === f.id ? ' is-active' : ''}`);
    row.type = 'button';
    const badges = el('div', 'badges');
    badges.append(
      el('span', 'badge info', f.flowCode),
      el('span', f.enabled ? 'badge ok' : 'badge', f.enabled ? 'Bật' : 'Tắt'),
    );
    if (f.lastStatus) badges.append(statusBadge(f.lastStatus));
    const nodeCount = f.graph?.nodes?.length ?? (f.steps || []).length;
    row.append(badges, el('strong', '', f.name), el('small', '', `${nodeCount} node · ${f.runCount} lượt`));
    row.addEventListener('click', () => {
      state.selectedFlowId = f.id;
      state.draftFlow = structuredClone(f);
      ensureGraph(state.draftFlow);
      state.selection = { kind: 'trigger', id: 'trigger' };
      state.lastWebhookToken = '';
      state.lastTestResult = null;
      renderFlowList();
      renderCanvas();
      renderInspector();
    });
    return row;
  }));
}

function getNodeRunResult(nodeId) {
  if (!state.lastTestResult?.stepsLog) return null;
  const matches = state.lastTestResult.stepsLog.filter(s => s.nodeId === nodeId);
  return matches.length ? matches[matches.length - 1] : null;
}

function renderEdgesOnly() {
  const edgesSvg = document.getElementById('canvas-edges');
  const pillsWrap = document.getElementById('canvas-edge-pills');
  edgesSvg.replaceChildren();
  pillsWrap.replaceChildren();
  if (!state.draftFlow) return;
  const g = ensureGraph(state.draftFlow);

  const defs = svgEl('defs');
  const marker = svgEl('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' });
  marker.append(svgEl('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#94a3b8' }));
  defs.append(marker);
  edgesSvg.append(defs);

  const posOf = id => {
    if (id === 'trigger') return g.triggerUi;
    return g.nodes.find(n => n.id === id)?.ui || null;
  };

  g.edges.forEach(edge => {
    const p1 = posOf(edge.source);
    const p2 = posOf(edge.target);
    if (!p1 || !p2) return;
    const x1 = p1.x + BUBBLE_CENTER_X + 33;
    const y1 = p1.y + BUBBLE_CENTER_Y;
    const x2 = p2.x + BUBBLE_CENTER_X - 33;
    const y2 = p2.y + BUBBLE_CENTER_Y;
    const dx = Math.max(55, Math.abs(x2 - x1) * 0.45);
    const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    const isSel = state.selection.kind === 'edge' && state.selection.id === edge.id;
    const cls = `canvas-edge-path${isSel ? ' is-selected' : ''}${edge.isFallback ? ' is-fallback' : ''}${edge.isErrorRoute ? ' is-error' : ''}`;
    const path = svgEl('path', { d, class: cls, 'marker-end': 'url(#arrow)' });
    path.addEventListener('click', ev => {
      ev.stopPropagation();
      state.selection = { kind: 'edge', id: edge.id };
      renderEdgesOnly();
      renderInspector();
    });
    edgesSvg.append(path);

    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const pillText = edge.isErrorRoute
      ? '⚠ Khi lỗi'
      : edge.isFallback
        ? '↪ Fallback'
        : edge.filter?.field
          ? `⧩ ${edge.label || `${edge.filter.field} ${edge.filter.operator}`}`
          : (edge.label || '⧩ Lọc');
    const pill = el('button', `edge-pill${isSel ? ' is-selected' : ''}${edge.filter?.field ? ' has-filter' : ''}${edge.isFallback ? ' is-fallback' : ''}${edge.isErrorRoute ? ' is-error' : ''}`, pillText);
    pill.type = 'button';
    pill.style.left = `${mx}px`;
    pill.style.top = `${my}px`;
    pill.addEventListener('click', ev => {
      ev.stopPropagation();
      state.selection = { kind: 'edge', id: edge.id };
      renderCanvas();
      renderInspector();
    });
    pillsWrap.append(pill);
  });
}

function makeBubble({ id, short, name, sub, cat, pos, isTrigger = false }) {
  const wrap = el('div', `node-wrap${state.selection.id === id && state.selection.kind === (isTrigger ? 'trigger' : 'node') ? ' is-selected' : ''}`);
  wrap.style.left = `${pos.x}px`;
  wrap.style.top = `${pos.y}px`;

  const bubble = el('div', `node-bubble cat-${cat}`, short);
  if (!isTrigger) {
    const runRes = getNodeRunResult(id);
    if (runRes) {
      const symbol = runRes.status === 'success' ? '✓' : runRes.status === 'failed' ? '✗' : '–';
      const dot = el('span', `node-status-dot ${runRes.status}`, symbol);
      dot.title = `${runRes.status} · ${runRes.durationMs} ms`;
      bubble.append(dot);
    }
  }

  if (state.me?.canEdit) {
    const addBtn = el('button', 'node-add-btn', '+');
    addBtn.type = 'button';
    addBtn.title = 'Thêm node nối tiếp từ node này';
    addBtn.addEventListener('pointerdown', ev => ev.stopPropagation());
    addBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      const type = document.getElementById('add-node-type').value || 'http_request';
      addNodeToGraph(type, id);
    });
    bubble.append(addBtn);
  }

  // Pointer drag-and-drop
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let origX = 0;
  let origY = 0;
  bubble.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    dragging = true;
    moved = false;
    startX = ev.clientX;
    startY = ev.clientY;
    origX = pos.x;
    origY = pos.y;
    bubble.setPointerCapture(ev.pointerId);
  });
  bubble.addEventListener('pointermove', ev => {
    if (!dragging) return;
    const dx = (ev.clientX - startX) / state.zoom;
    const dy = (ev.clientY - startY) / state.zoom;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    pos.x = Math.max(20, Math.min(2060, Math.round(origX + dx)));
    pos.y = Math.max(20, Math.min(1080, Math.round(origY + dy)));
    wrap.style.left = `${pos.x}px`;
    wrap.style.top = `${pos.y}px`;
    renderEdgesOnly();
  });
  bubble.addEventListener('pointerup', ev => {
    if (!dragging) return;
    dragging = false;
    bubble.releasePointerCapture(ev.pointerId);
    if (!moved) {
      state.selection = { kind: isTrigger ? 'trigger' : 'node', id };
      renderCanvas();
      renderInspector();
    }
  });

  wrap.append(bubble, el('div', 'node-label', name));
  if (sub) wrap.append(el('div', 'node-sub', sub));
  return wrap;
}

function renderCanvas() {
  const stage = document.getElementById('canvas-stage');
  const nodesWrap = document.getElementById('canvas-nodes');
  const empty = document.getElementById('canvas-empty');
  const controls = document.getElementById('canvas-controls');
  const titleEl = document.getElementById('canvas-flow-title');
  const badgesEl = document.getElementById('canvas-flow-badges');
  stage.style.transform = `scale(${state.zoom})`;
  document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;

  if (!state.draftFlow) {
    nodesWrap.replaceChildren();
    document.getElementById('canvas-edges').replaceChildren();
    document.getElementById('canvas-edge-pills').replaceChildren();
    empty.hidden = false;
    controls.hidden = true;
    titleEl.textContent = 'Chọn hoặc tạo quy trình';
    badgesEl.replaceChildren();
    return;
  }

  empty.hidden = true;
  controls.hidden = !state.me?.canEdit;
  titleEl.textContent = state.draftFlow.name || 'Quy trình mới';
  badgesEl.replaceChildren(
    ...(state.draftFlow.flowCode ? [el('span', 'badge info', state.draftFlow.flowCode)] : []),
    el('span', state.draftFlow.enabled ? 'badge ok' : 'badge', state.draftFlow.id ? (state.draftFlow.enabled ? 'Đang bật' : 'Đang tắt') : 'Nháp'),
  );
  if (state.draftFlow.id) {
    document.getElementById('toggle-flow-btn').textContent = state.draftFlow.enabled ? 'Tạm tắt' : 'Bật';
    document.getElementById('test-flow-btn').disabled = false;
    document.getElementById('delete-flow-btn').disabled = false;
  } else {
    document.getElementById('toggle-flow-btn').textContent = 'Bật';
    document.getElementById('test-flow-btn').disabled = true;
    document.getElementById('delete-flow-btn').disabled = true;
  }

  const g = ensureGraph(state.draftFlow);
  const items = [
    makeBubble({
      id: 'trigger',
      short: state.draftFlow.triggerType === 'webhook' ? 'HOOK' : 'TRIG',
      name: state.draftFlow.triggerType === 'webhook' ? 'Webhook' : 'Trigger',
      sub: state.draftFlow.triggerType,
      cat: 'trigger',
      pos: g.triggerUi,
      isTrigger: true,
    }),
    ...g.nodes.map(n => {
      const meta = NODE_META[n.type] || { short: 'NODE', cat: 'ext' };
      const runRes = getNodeRunResult(n.id);
      return makeBubble({
        id: n.id,
        short: meta.short,
        name: n.name || meta.label,
        sub: runRes ? `${runRes.durationMs} ms` : n.id,
        cat: meta.cat,
        pos: n.ui,
        isTrigger: false,
      });
    }),
  ];
  nodesWrap.replaceChildren(...items);
  renderEdgesOnly();
}

function collectDataPills(excludeNodeId = '') {
  const pills = ['trigger.title', 'trigger.message', 'trigger.severity', 'trigger.email', 'trigger.fullName', 'trigger.items', 'flow.name', 'item', 'index', 'error.message'];
  const g = state.draftFlow?.graph;
  if (g) {
    for (const n of g.nodes) {
      if (n.id === excludeNodeId) continue;
      const run = getNodeRunResult(n.id);
      if (run?.data && typeof run.data === 'object') {
        Object.keys(run.data).slice(0, 6).forEach(k => pills.push(`nodes.${n.id}.data.${k}`));
      } else {
        pills.push(`nodes.${n.id}.data.text`);
      }
    }
  }
  return [...new Set(pills)];
}

function buildPillPicker(excludeNodeId) {
  const box = el('div', 'pill-picker');
  box.append(el('small', '', 'Chèn biến nhanh (click để chèn vào ô đang chọn):'));
  const wrap = el('div', 'pill-wrap');
  collectDataPills(excludeNodeId).forEach(token => {
    const btn = el('button', 'data-pill', token);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      const target = state.lastFocusedInput;
      if (!target || !document.body.contains(target)) {
        toast(`Biến: {{${token}}}`);
        return;
      }
      const insert = `{{${token}}}`;
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      target.value = target.value.slice(0, start) + insert + target.value.slice(end);
      target.dispatchEvent(new Event('input', { bubbles: true }));
      target.focus();
    });
    wrap.append(btn);
  });
  box.append(wrap);
  return box;
}

function bindFieldFocus(input) {
  input.addEventListener('focus', () => { state.lastFocusedInput = input; });
  return input;
}

function renderInspector() {
  const host = document.getElementById('inspector-card');
  if (!state.draftFlow) {
    host.replaceChildren(el('h3', '', 'Cấu hình'), el('p', 'muted', 'Chọn một quy trình trên danh sách bên trái.'));
    return;
  }
  const canEdit = Boolean(state.me?.canEdit);
  const g = ensureGraph(state.draftFlow);
  const stack = el('div', 'form-stack');

  const mkField = (labelText, value, onInput, { placeholder = '', textarea = false, mono = false, type = 'text' } = {}) => {
    const l = el('label', '', labelText);
    const inp = el(textarea ? 'textarea' : 'input', mono ? 'mono' : '');
    if (textarea) inp.rows = 3;
    else inp.type = type;
    inp.value = value ?? '';
    inp.placeholder = placeholder;
    inp.disabled = !canEdit;
    bindFieldFocus(inp);
    inp.addEventListener('input', () => onInput(inp.value));
    l.append(inp);
    return l;
  };

  if (state.selection.kind === 'trigger') {
    stack.append(el('h3', '', 'Cấu hình Trigger & Quy trình'));
    stack.append(mkField('Tên quy trình *', state.draftFlow.name, v => {
      state.draftFlow.name = v;
      document.getElementById('canvas-flow-title').textContent = v || 'Quy trình mới';
    }));
    const trigSel = el('select'); trigSel.disabled = !canEdit;
    Object.entries(TRIGGER_LABELS).forEach(([k, v]) => trigSel.append(new Option(v, k, false, k === state.draftFlow.triggerType)));
    trigSel.addEventListener('change', () => { state.draftFlow.triggerType = trigSel.value; renderCanvas(); renderInspector(); });
    const tl = el('label', '', 'Loại Trigger'); tl.append(trigSel);
    stack.append(tl);
    if (state.draftFlow.triggerType === 'schedule') {
      const tcfg = state.draftFlow.triggerConfig || (state.draftFlow.triggerConfig = { mode: 'daily_at', time: '08:00', timezone: 'Asia/Ho_Chi_Minh', dayOfWeek: 1 });
      const modeSel = el('select'); modeSel.disabled = !canEdit;
      [['every_15m', 'Mỗi 15 phút'], ['every_30m', 'Mỗi 30 phút'], ['hourly', 'Mỗi giờ'], ['daily_at', 'Hằng ngày lúc HH:MM'], ['weekly_at', 'Hằng tuần theo thứ']].forEach(([v, l]) => modeSel.append(new Option(l, v, false, v === (tcfg.mode || 'daily_at'))));
      modeSel.addEventListener('change', () => { tcfg.mode = modeSel.value; renderInspector(); });
      const ml = el('label', '', 'Tần suất lịch'); ml.append(modeSel);
      stack.append(ml);
      if (tcfg.mode === 'daily_at' || tcfg.mode === 'weekly_at' || !tcfg.mode) {
        stack.append(mkField('Giờ chạy (HH:MM)', tcfg.time || '08:00', v => { tcfg.time = v; }, { placeholder: '08:00' }));
      }
      if (tcfg.mode === 'weekly_at') {
        const daySel = el('select'); daySel.disabled = !canEdit;
        [['1', 'Thứ 2'], ['2', 'Thứ 3'], ['3', 'Thứ 4'], ['4', 'Thứ 5'], ['5', 'Thứ 6'], ['6', 'Thứ 7'], ['0', 'Chủ nhật']].forEach(([v, l]) => daySel.append(new Option(l, v, false, Number(v) === Number(tcfg.dayOfWeek ?? 1))));
        daySel.addEventListener('change', () => { tcfg.dayOfWeek = Number(daySel.value); });
        const dl = el('label', '', 'Ngày trong tuần'); dl.append(daySel);
        stack.append(dl);
      }
      stack.append(mkField('Múi giờ', tcfg.timezone || 'Asia/Ho_Chi_Minh', v => { tcfg.timezone = v; }));
    }
    stack.append(mkField('Mô tả', state.draftFlow.description, v => { state.draftFlow.description = v; }));

    if (state.draftFlow.id && state.draftFlow.triggerType === 'webhook') {
      const wh = el('div', 'webhook-box');
      wh.append(el('strong', '', 'POST Webhook URL:'), el('code', '', state.draftFlow.webhookUrl));
      if (state.lastWebhookToken) {
        wh.append(el('strong', '', 'Token (chỉ hiện 1 lần):'), el('code', '', state.lastWebhookToken));
      } else {
        wh.append(el('small', 'muted', 'Token đã băm SHA-256. Xoay token nếu cần cấp mới.'));
      }
      if (canEdit) {
        const rot = el('button', 'btn-ghost btn-sm', 'Xoay token Webhook');
        rot.type = 'button';
        rot.addEventListener('click', async () => {
          const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}/rotate-webhook`, { method: 'POST' });
          state.lastWebhookToken = res.webhookToken;
          toast('Đã tạo token Webhook mới.');
          renderInspector();
        });
        wh.append(rot);
      }
      stack.append(wh);
    }

    stack.append(mkField('JSON dữ liệu chạy thử (Test Payload)', state.testPayloadText, v => { state.testPayloadText = v; }, { textarea: true, mono: true }));
    host.replaceChildren(stack);
    return;
  }

  if (state.selection.kind === 'edge') {
    const edge = g.edges.find(e => e.id === state.selection.id);
    if (!edge) { state.selection = { kind: 'trigger', id: 'trigger' }; renderInspector(); return; }
    stack.append(el('h3', '', `Bộ lọc dây nối (${edge.source} → ${edge.target})`));
    stack.append(mkField('Nhãn hiển thị', edge.label, v => { edge.label = v; renderEdgesOnly(); }, { placeholder: 'Vd: Khẩn cấp' }));

    const fbChk = el('input'); fbChk.type = 'checkbox'; fbChk.checked = Boolean(edge.isFallback); fbChk.disabled = !canEdit;
    fbChk.addEventListener('change', () => { edge.isFallback = fbChk.checked; if (edge.isFallback) edge.isErrorRoute = false; renderEdgesOnly(); });
    const fbLbl = el('label'); fbLbl.style.flexDirection = 'row'; fbLbl.style.alignItems = 'center'; fbLbl.style.gap = '6px';
    fbLbl.append(fbChk, el('span', '', 'Nhánh dự phòng (Fallback của Router)'));

    const errChk = el('input'); errChk.type = 'checkbox'; errChk.checked = Boolean(edge.isErrorRoute); errChk.disabled = !canEdit;
    errChk.addEventListener('change', () => { edge.isErrorRoute = errChk.checked; if (edge.isErrorRoute) edge.isFallback = false; renderEdgesOnly(); });
    const errLbl = el('label'); errLbl.style.flexDirection = 'row'; errLbl.style.alignItems = 'center'; errLbl.style.gap = '6px';
    errLbl.append(errChk, el('span', '', 'Nhánh xử lý lỗi (Error Route)'));
    stack.append(fbLbl, errLbl);

    const f = edge.filter || { field: '', operator: 'equals', value: '' };
    const syncFilter = () => { edge.filter = f.field.trim() ? { ...f } : null; renderEdgesOnly(); };
    stack.append(mkField('Trường điều kiện (vd: trigger.severity)', f.field, v => { f.field = v; syncFilter(); }));
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['equals', 'Bằng (=)'], ['not_equals', 'Khác (!=)'], ['contains', 'Chứa'], ['not_contains', 'Không chứa'], ['in', 'Thuộc danh sách (phẩy)'], ['gt', 'Lớn hơn'], ['lt', 'Nhỏ hơn'], ['exists', 'Có tồn tại'], ['not_exists', 'Không tồn tại']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === f.operator)));
    opSel.addEventListener('change', () => { f.operator = opSel.value; syncFilter(); });
    const opL = el('label', '', 'Toán tử'); opL.append(opSel);
    stack.append(opL, mkField('Giá trị so sánh', f.value, v => { f.value = v; syncFilter(); }, { placeholder: 'Vd: urgent,high' }));
    stack.append(buildPillPicker(''));
    if (canEdit) {
      const del = el('button', 'btn-danger btn-sm', 'Xóa dây nối'); del.type = 'button';
      del.addEventListener('click', () => {
        g.edges = g.edges.filter(e => e.id !== edge.id);
        state.selection = { kind: 'trigger', id: 'trigger' };
        renderCanvas();
        renderInspector();
      });
      stack.append(del);
    }
    host.replaceChildren(stack);
    return;
  }

  // Node inspector
  const node = g.nodes.find(n => n.id === state.selection.id);
  if (!node) { state.selection = { kind: 'trigger', id: 'trigger' }; renderInspector(); return; }
  const cfg = node.config || (node.config = {});
  const meta = NODE_META[node.type] || { label: node.type };
  stack.append(el('h3', '', `${meta.label} (${node.id})`));
  stack.append(mkField('Tên hiển thị', node.name, v => { node.name = v; renderCanvas(); }));

  if (node.type === 'router') {
    stack.append(el('p', 'muted', 'Bấm nút + trên bubble Router để thêm nhiều nhánh. Sau đó bấm vào nhãn giữa từng dây để đặt bộ lọc hoặc đánh dấu Fallback.'));
  } else if (node.type === 'iterator') {
    stack.append(
      mkField('Trường mảng cần lặp', cfg.arrayField, v => { cfg.arrayField = v; }, { placeholder: 'trigger.items' }),
      mkField('Ký tự tách (nếu là chuỗi)', cfg.separator, v => { cfg.separator = v; }, { placeholder: ',' }),
    );
  } else if (node.type === 'aggregator') {
    stack.append(
      mkField('Mẫu từng dòng', cfg.itemTemplate, v => { cfg.itemTemplate = v; }, { placeholder: '• {{item}}' }),
      mkField('Ký tự nối', cfg.separator, v => { cfg.separator = v; }, { placeholder: '\\n' }),
    );
  } else if (node.type === 'filter') {
    stack.append(mkField('Trường kiểm tra', cfg.field, v => { cfg.field = v; }));
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['equals', 'Bằng (=)'], ['not_equals', 'Khác (!=)'], ['contains', 'Chứa'], ['in', 'Thuộc danh sách'], ['gt', 'Lớn hơn'], ['lt', 'Nhỏ hơn'], ['exists', 'Có tồn tại']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operator || 'equals'))));
    opSel.addEventListener('change', () => { cfg.operator = opSel.value; });
    const ol = el('label', '', 'Toán tử'); ol.append(opSel);
    stack.append(ol, mkField('Giá trị', cfg.value, v => { cfg.value = v; }));
  } else if (node.type === 'datastore') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['get', 'Đọc (GET)'], ['set', 'Ghi (SET)'], ['increment', 'Tăng bộ đếm (INCREMENT)'], ['delete', 'Xóa (DELETE)']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'get'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; });
    const ol = el('label', '', 'Thao tác'); ol.append(opSel);
    stack.append(
      ol,
      mkField('Khóa (Key)', cfg.key, v => { cfg.key = v; }, { placeholder: 'alert:{{trigger.title}}' }),
      mkField('Giá trị (cho SET)', cfg.value, v => { cfg.value = v; }),
      mkField('TTL giây (0 = vĩnh viễn)', cfg.ttlSeconds ?? 0, v => { cfg.ttlSeconds = Number(v || 0); }, { type: 'number' }),
    );
  } else if (node.type === 'text_parser') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['trim_lower', 'Cắt & chữ thường'], ['trim_upper', 'Cắt & chữ HOA'], ['split', 'Tách mảng (Split)'], ['replace', 'Thay thế chuỗi'], ['substring', 'Cắt vị trí'], ['regex_extract', 'Regex Extract']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'trim_lower'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; });
    const ol = el('label', '', 'Phép xử lý'); ol.append(opSel);
    stack.append(
      ol,
      mkField('Chuỗi đầu vào', cfg.input, v => { cfg.input = v; }),
      mkField('Pattern / Từ khóa tìm', cfg.pattern, v => { cfg.pattern = v; }),
      mkField('Thay thế bằng / Ký tự tách', cfg.replacement, v => { cfg.replacement = v; cfg.separator = v; }),
    );
  } else if (node.type === 'date_time') {
    stack.append(
      mkField('Thời gian đầu vào (để trống = hiện tại)', cfg.input, v => { cfg.input = v; }),
      mkField('Múi giờ', cfg.timezone || 'Asia/Ho_Chi_Minh', v => { cfg.timezone = v; }),
      mkField('Cộng/trừ ngày', cfg.offsetDays ?? 0, v => { cfg.offsetDays = Number(v || 0); }, { type: 'number' }),
      mkField('Cộng/trừ phút', cfg.offsetMinutes ?? 0, v => { cfg.offsetMinutes = Number(v || 0); }, { type: 'number' }),
    );
  } else if (node.type === 'set_variable') {
    stack.append(mkField('JSON biến tạm (dùng qua {{vars.key}})', JSON.stringify(cfg.vars || {}, null, 2), v => {
      try { cfg.vars = JSON.parse(v); } catch { /* keep last valid */ }
    }, { textarea: true, mono: true }));
  } else if (node.type === 'transform') {
    stack.append(mkField('JSON đầu ra', JSON.stringify(cfg.output || {}, null, 2), v => {
      try { cfg.output = JSON.parse(v); } catch { /* keep last valid */ }
    }, { textarea: true, mono: true }));
  } else if (node.type === 'send_email') {
    stack.append(
      mkField('Người nhận (Email)', cfg.to, v => { cfg.to = v; }),
      mkField('Tiêu đề', cfg.subject, v => { cfg.subject = v; }),
      mkField('Nội dung (Plain text)', cfg.text, v => { cfg.text = v; }, { textarea: true }),
      mkField('HTML tùy chỉnh (vd: {{nodes.fm1.data.html}})', cfg.html, v => { cfg.html = v; }, { textarea: true, mono: true }),
    );
  } else if (node.type === 'it_asset_ticket') {
    stack.append(
      mkField('Tiêu đề Ticket', cfg.title, v => { cfg.title = v; }),
      mkField('Mô tả', cfg.description, v => { cfg.description = v; }, { textarea: true }),
      mkField('Email nhân viên', cfg.email, v => { cfg.email = v; }),
    );
  } else if (node.type === 'it_asset_lookup') {
    stack.append(mkField('Email / Tên / Mã NV cần tra', cfg.query || cfg.email, v => { cfg.query = v; }, { placeholder: '{{trigger.requesterEmail}}' }));
  } else if (node.type === 'docs_search') {
    stack.append(
      mkField('Từ khóa tìm trong Docs', cfg.query, v => { cfg.query = v; }, { placeholder: '{{trigger.title}}' }),
      mkField('Số kết quả tối đa', cfg.limit ?? 5, v => { cfg.limit = Number(v || 5); }, { type: 'number' }),
    );
    const incChk = el('input'); incChk.type = 'checkbox'; incChk.checked = Boolean(cfg.includeInternal); incChk.disabled = !canEdit;
    incChk.addEventListener('change', () => { cfg.includeInternal = incChk.checked; });
    const incLbl = el('label'); incLbl.style.flexDirection = 'row'; incLbl.style.alignItems = 'center'; incLbl.style.gap = '6px';
    incLbl.append(incChk, el('span', '', 'Bao gồm tài liệu nội bộ IT'));
    stack.append(incLbl);
  } else if (node.type === 'desk_action') {
    const actSel = el('select'); actSel.disabled = !canEdit;
    [['create_ticket', 'Tạo ticket mới'], ['add_comment', 'Thêm ghi chú / bình luận'], ['update_ticket', 'Cập nhật trạng thái / ưu tiên'], ['list_tickets', 'Lấy danh sách ticket']].forEach(([v, l]) => actSel.append(new Option(l, v, false, v === (cfg.action || 'create_ticket'))));
    actSel.addEventListener('change', () => { cfg.action = actSel.value; renderInspector(); });
    const al = el('label', '', 'Thao tác Desk'); al.append(actSel);
    stack.append(al);
    if (cfg.action === 'create_ticket' || !cfg.action) {
      stack.append(
        mkField('Tiêu đề ticket', cfg.title, v => { cfg.title = v; }),
        mkField('Mô tả', cfg.description, v => { cfg.description = v; }, { textarea: true }),
        mkField('Mức độ (low/medium/high/urgent)', cfg.priority || 'medium', v => { cfg.priority = v; }),
      );
    } else if (cfg.action === 'add_comment') {
      stack.append(
        mkField('Mã Ticket Desk (vd: {{trigger.ticketCode}})', cfg.ticketCode, v => { cfg.ticketCode = v; }),
        mkField('Nội dung ghi chú', cfg.body, v => { cfg.body = v; }, { textarea: true }),
      );
      const intChk = el('input'); intChk.type = 'checkbox'; intChk.checked = cfg.isInternal !== false; intChk.disabled = !canEdit;
      intChk.addEventListener('change', () => { cfg.isInternal = intChk.checked; });
      const il = el('label'); il.style.flexDirection = 'row'; il.style.alignItems = 'center'; il.style.gap = '6px';
      il.append(intChk, el('span', '', 'Chỉ ghi chú nội bộ IT'));
      stack.append(il);
    } else if (cfg.action === 'update_ticket') {
      stack.append(
        mkField('Mã Ticket Desk', cfg.ticketCode, v => { cfg.ticketCode = v; }),
        mkField('Trạng thái mới (open/in_progress/waiting/resolved/closed)', cfg.status, v => { cfg.status = v; }),
        mkField('Người phụ trách', cfg.assigneeName, v => { cfg.assigneeName = v; }),
      );
    } else if (cfg.action === 'list_tickets') {
      stack.append(
        mkField('Lọc trạng thái (trống = tất cả)', cfg.status, v => { cfg.status = v; }, { placeholder: 'open' }),
        mkField('Giới hạn số dòng', cfg.limit ?? 20, v => { cfg.limit = Number(v || 20); }, { type: 'number' }),
      );
    }
  } else if (node.type === 'chat_notify') {
    const connSel = el('select'); connSel.disabled = !canEdit;
    connSel.append(new Option('— Không dùng kết nối đã lưu —', '', false, !cfg.connectionId));
    state.connections.filter(c => ['teams', 'slack', 'discord', 'telegram', 'http'].includes(c.kind)).forEach(c => connSel.append(new Option(`${c.name} (${c.kind})`, c.id, false, c.id === cfg.connectionId)));
    connSel.addEventListener('change', () => { cfg.connectionId = connSel.value || ''; });
    const cl = el('label', '', 'Kết nối Chat'); cl.append(connSel);
    const chSel = el('select'); chSel.disabled = !canEdit;
    [['teams', 'Microsoft Teams Card'], ['slack', 'Slack Block Kit'], ['telegram', 'Telegram HTML'], ['discord', 'Discord Embed']].forEach(([v, l]) => chSel.append(new Option(l, v, false, v === (cfg.channel || 'teams'))));
    chSel.addEventListener('change', () => { cfg.channel = chSel.value; });
    const chl = el('label', '', 'Định dạng kênh'); chl.append(chSel);
    const sevSel = el('select'); sevSel.disabled = !canEdit;
    [['info', 'Thông tin (Info)'], ['warn', 'Cảnh báo (Warn)'], ['critical', 'Khẩn cấp (Critical)']].forEach(([v, l]) => sevSel.append(new Option(l, v, false, v === (cfg.severity || 'info'))));
    sevSel.addEventListener('change', () => { cfg.severity = sevSel.value; });
    const sl = el('label', '', 'Mức độ'); sl.append(sevSel);
    stack.append(
      cl, chl, sl,
      mkField('Webhook URL (nếu chưa chọn kết nối)', cfg.url, v => { cfg.url = v; }),
      mkField('Tiêu đề', cfg.title, v => { cfg.title = v; }),
      mkField('Nội dung', cfg.message, v => { cfg.message = v; }, { textarea: true }),
      mkField('Nút liên kết URL (tùy chọn)', cfg.linkUrl, v => { cfg.linkUrl = v; }),
    );
  } else if (node.type === 'webhook_response') {
    stack.append(
      mkField('HTTP Status Code', cfg.statusCode ?? 200, v => { cfg.statusCode = Number(v || 200); }, { type: 'number' }),
      mkField('JSON Body phản hồi', JSON.stringify(cfg.body ?? { ok: true }, null, 2), v => {
        try { cfg.body = JSON.parse(v); } catch { cfg.body = v; }
      }, { textarea: true, mono: true }),
    );
  } else if (node.type === 'html_extract') {
    stack.append(
      mkField('URL trang web HTTPS công khai', cfg.url, v => { cfg.url = v; }),
      mkField('Map CSS Selector (JSON)', JSON.stringify(cfg.selectors || { heading: 'h1' }, null, 2), v => {
        try { cfg.selectors = JSON.parse(v); } catch { /* keep last valid */ }
      }, { textarea: true, mono: true }),
    );
  } else if (node.type === 'rss_reader') {
    stack.append(
      mkField('RSS / Atom URL (HTTPS)', cfg.url, v => { cfg.url = v; }),
      mkField('Số bài tối đa', cfg.limit ?? 10, v => { cfg.limit = Number(v || 10); }, { type: 'number' }),
    );
    const dChk = el('input'); dChk.type = 'checkbox'; dChk.checked = Boolean(cfg.dedup); dChk.disabled = !canEdit;
    dChk.addEventListener('change', () => { cfg.dedup = dChk.checked; });
    const dl = el('label'); dl.style.flexDirection = 'row'; dl.style.alignItems = 'center'; dl.style.gap = '6px';
    dl.append(dChk, el('span', '', 'Chống trùng bài đã đọc qua Data Store'));
    stack.append(dl);
  } else if (node.type === 'net_probe') {
    const mSel = el('select'); mSel.disabled = !canEdit;
    [['http', 'HTTP Endpoint Probe'], ['dns', 'DNS-over-HTTPS (1.1.1.1)']].forEach(([v, l]) => mSel.append(new Option(l, v, false, v === (cfg.mode || 'http'))));
    mSel.addEventListener('change', () => { cfg.mode = mSel.value; renderInspector(); });
    const ml = el('label', '', 'Chế độ'); ml.append(mSel);
    stack.append(ml);
    if (cfg.mode === 'dns') {
      stack.append(
        mkField('Tên miền', cfg.domain, v => { cfg.domain = v; }, { placeholder: 'cybersma.org' }),
        mkField('Loại bản ghi (A/AAAA/CNAME/MX/TXT/NS)', cfg.recordType || 'A', v => { cfg.recordType = v; }),
      );
    } else {
      stack.append(
        mkField('URL HTTPS cần kiểm tra', cfg.url, v => { cfg.url = v; }),
        mkField('HTTP Status mong đợi', cfg.expectedStatus ?? 200, v => { cfg.expectedStatus = Number(v || 200); }, { type: 'number' }),
        mkField('Phải chứa chuỗi (tùy chọn)', cfg.containsText, v => { cfg.containsText = v; }),
      );
    }
  } else if (node.type === 'data_format') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['html_table', 'Mảng → Bảng HTML'], ['csv_build', 'Mảng → CSV'], ['markdown_html', 'Markdown → HTML'], ['json_parse', 'Chuỗi → JSON']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'html_table'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; renderInspector(); });
    const ol = el('label', '', 'Định dạng'); ol.append(opSel);
    stack.append(ol);
    if (cfg.operation === 'html_table' || cfg.operation === 'csv_build' || !cfg.operation) {
      stack.append(
        mkField('Đường dẫn mảng (vd: nodes.dk1.data.tickets)', cfg.sourceField, v => { cfg.sourceField = v; }),
        mkField('Danh sách cột (cách nhau dấu phẩy)', Array.isArray(cfg.columns) ? cfg.columns.join(',') : (cfg.columns || ''), v => { cfg.columns = v; }),
      );
    } else {
      stack.append(mkField('Nội dung đầu vào', cfg.input, v => { cfg.input = v; }, { textarea: true, mono: true }));
    }
  } else if (node.type === 'crypto_util') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['sha256', 'SHA-256 Hash'], ['hmac_sha256', 'Tạo chữ ký HMAC-SHA256'], ['hmac_verify', 'Xác thực chữ ký HMAC'], ['base64_encode', 'Mã hóa Base64'], ['base64_decode', 'Giải mã Base64'], ['random_token', 'Sinh token ngẫu nhiên'], ['uuid', 'Sinh UUID v4']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'sha256'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; renderInspector(); });
    const ol = el('label', '', 'Phép toán'); ol.append(opSel);
    stack.append(ol, mkField('Dữ liệu đầu vào', cfg.input, v => { cfg.input = v; }));
    if (cfg.operation === 'hmac_sha256' || cfg.operation === 'hmac_verify') {
      stack.append(mkField('Secret Key', cfg.secret, v => { cfg.secret = v; }));
    }
    if (cfg.operation === 'hmac_verify') {
      stack.append(mkField('Chữ ký nhận được (vd: {{trigger.signature}})', cfg.signature, v => { cfg.signature = v; }));
    }
  } else if (node.type === 'google_sheets') {
    const connSel = el('select'); connSel.disabled = !canEdit;
    connSel.append(new Option('— Chọn kết nối Google Sheets —', '', false, !cfg.connectionId));
    state.connections.filter(c => c.kind === 'google_sheets').forEach(c => connSel.append(new Option(c.name, c.id, false, c.id === cfg.connectionId)));
    connSel.addEventListener('change', () => { cfg.connectionId = connSel.value || ''; });
    const cl = el('label', '', 'Kết nối Service Account'); cl.append(connSel);
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['read_rows', 'Đọc các dòng'], ['append_row', 'Thêm dòng mới'], ['lookup_row', 'Tra cứu 1 dòng']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'append_row'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; renderInspector(); });
    const ol = el('label', '', 'Thao tác'); ol.append(opSel);
    stack.append(
      cl, ol,
      mkField('Spreadsheet ID (để trống = lấy từ kết nối)', cfg.spreadsheetId, v => { cfg.spreadsheetId = v; }),
      mkField('Range (vd: Sheet1!A:D)', cfg.range || 'Sheet1!A:D', v => { cfg.range = v; }),
    );
    if (cfg.operation === 'append_row' || !cfg.operation) {
      stack.append(mkField('Giá trị dòng (JSON array hoặc cách nhau dấu phẩy)', Array.isArray(cfg.values) ? JSON.stringify(cfg.values) : (cfg.values || ''), v => {
        try { cfg.values = JSON.parse(v); } catch { cfg.values = v; }
      }, { mono: true }));
    } else if (cfg.operation === 'lookup_row') {
      stack.append(
        mkField('Tên cột cần tìm', cfg.matchColumn, v => { cfg.matchColumn = v; }),
        mkField('Giá trị cần khớp', cfg.matchValue, v => { cfg.matchValue = v; }),
      );
    }
  } else if (node.type === 'ai_node') {
    const pSel = el('select'); pSel.disabled = !canEdit;
    [['workers_ai', 'Cloudflare Workers AI (Free 50/ngày)'], ['gemini', 'Google Gemini (BYOK)'], ['openai', 'OpenAI / Tương thích (BYOK)']].forEach(([v, l]) => pSel.append(new Option(l, v, false, v === (cfg.provider || 'workers_ai'))));
    pSel.addEventListener('change', () => { cfg.provider = pSel.value; renderInspector(); });
    const pl = el('label', '', 'Nhà cung cấp AI'); pl.append(pSel);
    const tSel = el('select'); tSel.disabled = !canEdit;
    [['summarize', 'Tóm tắt tiếng Việt'], ['classify', 'Phân loại ticket (JSON)'], ['extract_json', 'Trích xuất JSON'], ['translate_vi', 'Dịch sang tiếng Việt'], ['custom', 'Prompt tùy chỉnh']].forEach(([v, l]) => tSel.append(new Option(l, v, false, v === (cfg.task || 'summarize'))));
    tSel.addEventListener('change', () => { cfg.task = tSel.value; renderInspector(); });
    const tl = el('label', '', 'Tác vụ'); tl.append(tSel);
    stack.append(pl, tl);
    if (cfg.provider === 'gemini' || cfg.provider === 'openai') {
      const wantKind = cfg.provider === 'gemini' ? 'ai_gemini' : 'ai_openai';
      const connSel = el('select'); connSel.disabled = !canEdit;
      connSel.append(new Option('— Chọn kết nối API Key —', '', false, !cfg.connectionId));
      state.connections.filter(c => c.kind === wantKind).forEach(c => connSel.append(new Option(c.name, c.id, false, c.id === cfg.connectionId)));
      connSel.addEventListener('change', () => { cfg.connectionId = connSel.value || ''; });
      const cl = el('label', '', 'Kết nối AI Key'); cl.append(connSel);
      stack.append(cl);
    }
    stack.append(
      mkField('Model (tùy chọn)', cfg.model, v => { cfg.model = v; }),
      mkField('Nội dung đầu vào', cfg.input, v => { cfg.input = v; }, { textarea: true }),
    );
    if (cfg.task === 'extract_json') stack.append(mkField('Mô tả các trường JSON cần tách', cfg.schemaHint, v => { cfg.schemaHint = v; }));
    if (cfg.task === 'custom') stack.append(mkField('System Prompt', cfg.systemPrompt, v => { cfg.systemPrompt = v; }, { textarea: true }));
  } else if (node.type === 'http_request') {
    const connSel = el('select'); connSel.disabled = !canEdit;
    connSel.append(new Option('— Không dùng kết nối đã lưu —', '', false, !cfg.connectionId));
    state.connections.forEach(c => connSel.append(new Option(`${c.name} (${c.kind})`, c.id, false, c.id === cfg.connectionId)));
    connSel.addEventListener('change', () => { cfg.connectionId = connSel.value || ''; });
    const cl = el('label', '', 'Kết nối đã lưu'); cl.append(connSel);
    stack.append(
      cl,
      mkField('URL HTTPS', cfg.url, v => { cfg.url = v; }, { placeholder: 'https://hooks.slack.com/...' }),
      mkField('JSON Body', JSON.stringify(cfg.body || {}, null, 2), v => {
        try { cfg.body = JSON.parse(v); } catch { /* keep last valid */ }
      }, { textarea: true, mono: true }),
    );
  }

  stack.append(buildPillPicker(node.id));

  // Error policy
  const errSel = el('select'); errSel.disabled = !canEdit;
  [['stop', 'Dừng nhánh khi lỗi (mặc định)'], ['ignore', 'Bỏ qua lỗi & chạy tiếp'], ['resume', 'Tiếp tục (ưu tiên Error Route)']].forEach(([v, l]) => errSel.append(new Option(l, v, false, v === (node.onError || 'stop'))));
  errSel.addEventListener('change', () => { node.onError = errSel.value; });
  const elbl = el('label', '', 'Khi node bị lỗi'); elbl.append(errSel);
  stack.append(elbl);

  if (canEdit) {
    // Manual connect to existing node
    const others = g.nodes.filter(n => n.id !== node.id);
    if (others.length) {
      const connRow = el('div', 'inline-row');
      const targetSel = el('select');
      others.forEach(o => targetSel.append(new Option(`Nối tới: ${o.name} (${o.id})`, o.id)));
      const connBtn = el('button', 'btn-ghost btn-sm', 'Nối dây'); connBtn.type = 'button';
      connBtn.addEventListener('click', () => {
        const tgt = targetSel.value;
        if (!g.edges.some(e => e.source === node.id && e.target === tgt)) {
          g.edges.push({ id: nextEdgeId(g), source: node.id, target: tgt, label: '', isFallback: false, isErrorRoute: false, filter: null });
          renderEdgesOnly();
          toast('Đã nối dây.');
        }
      });
      connRow.append(targetSel, connBtn);
      stack.append(connRow);
    }

    const del = el('button', 'btn-danger btn-sm', 'Xóa node này'); del.type = 'button';
    del.addEventListener('click', () => {
      g.nodes = g.nodes.filter(n => n.id !== node.id);
      g.edges = g.edges.filter(e => e.source !== node.id && e.target !== node.id);
      state.selection = { kind: 'trigger', id: 'trigger' };
      renderCanvas();
      renderInspector();
    });
    stack.append(del);
  }

  const runRes = getNodeRunResult(node.id);
  if (runRes) {
    stack.append(el('h3', '', `Kết quả chạy thử (${runRes.status} · ${runRes.durationMs} ms)`));
    stack.append(el('div', 'output-box', JSON.stringify(runRes.data ?? { message: runRes.message }, null, 2)));
  }

  host.replaceChildren(stack);
}

async function saveCurrentFlow() {
  if (!state.draftFlow || !state.me?.canEdit) return;
  const g = ensureGraph(state.draftFlow);
  try {
    if (state.draftFlow.id) {
      const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: state.draftFlow.name,
          description: state.draftFlow.description,
          triggerType: state.draftFlow.triggerType,
          triggerConfig: state.draftFlow.triggerConfig || {},
          graph: g,
        }),
      });
      state.draftFlow = structuredClone(res.flow);
      toast('Đã lưu quy trình.');
    } else {
      const res = await api('/api/flows', {
        method: 'POST',
        body: JSON.stringify({
          name: state.draftFlow.name || 'Quy trình mới',
          description: state.draftFlow.description || '',
          triggerType: state.draftFlow.triggerType || 'webhook',
          triggerConfig: state.draftFlow.triggerConfig || {},
          graph: g,
          enabled: true,
        }),
      });
      state.selectedFlowId = res.flow.id;
      state.draftFlow = structuredClone(res.flow);
      state.lastWebhookToken = res.webhookToken || '';
      state.selection = { kind: 'trigger', id: 'trigger' };
      toast('Đã tạo quy trình mới!');
    }
    await Promise.all([loadOverview(), loadFlows()]);
    renderCanvas();
    renderInspector();
  } catch (err) {
    toast(err.message);
  }
}

async function loadDatastore() {
  const data = await api('/api/datastore');
  state.datastore = data.items || [];
  const host = document.getElementById('ds-list');
  if (!state.datastore.length) {
    host.replaceChildren(el('p', 'muted', 'Kho biến đang trống.'));
    return;
  }
  host.replaceChildren(...state.datastore.map(item => {
    const row = el('div', 'list-row');
    const left = el('div');
    left.append(
      el('strong', '', item.key),
      el('small', 'muted', ` = ${JSON.stringify(item.value)}${item.expiresAt ? ` · hết hạn ${formatDate(item.expiresAt)}` : ''}`),
    );
    row.append(left);
    if (state.me?.canEdit) {
      const del = el('button', 'btn-danger btn-sm', 'Xóa');
      del.addEventListener('click', async () => {
        await api(`/api/datastore/${encodeURIComponent(item.key)}`, { method: 'DELETE' });
        toast('Đã xóa khóa.');
        await loadDatastore();
      });
      row.append(del);
    }
    return row;
  }));
}

async function loadConnections() {
  const data = await api('/api/connections');
  state.connections = data.connections || [];
  const host = document.getElementById('conn-list');
  if (!state.connections.length) {
    host.replaceChildren(el('p', 'muted', 'Chưa có kết nối nào được lưu.'));
    return;
  }
  host.replaceChildren(...state.connections.map(c => {
    const row = el('div', 'list-row');
    const left = el('div');
    left.append(el('strong', '', c.name), el('small', 'muted', ` · ${c.kind.toUpperCase()} · Đã mã hóa AES-256-GCM · ${formatDate(c.createdAt)}`));
    row.append(left);
    if (state.me?.canEdit) {
      const del = el('button', 'btn-danger btn-sm', 'Xóa');
      del.addEventListener('click', async () => {
        await api(`/api/connections/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        toast('Đã xóa kết nối.');
        await loadConnections();
      });
      row.append(del);
    }
    return row;
  }));
}

async function loadRuns() {
  const data = await api('/api/runs');
  state.runs = data.runs || [];
  const host = document.getElementById('runs-list');
  if (!state.runs.length) {
    host.replaceChildren(el('p', 'muted', 'Chưa có lượt chạy nào trong 7 ngày gần nhất.'));
    return;
  }
  host.replaceChildren(...state.runs.map(r => {
    const card = el('div', 'run-card');
    const top = el('div', 'badges');
    top.append(statusBadge(r.status), el('strong', '', r.flowName || r.flowId), el('span', 'badge info', r.triggerSource), el('small', 'muted', `${r.durationMs} ms · ${formatDate(r.createdAt)}`));
    card.append(top);
    if (r.errorMessage) card.append(el('div', 'muted', `Lỗi: ${r.errorMessage}`));
    const ul = el('ul', 'run-steps');
    (r.stepsLog || []).forEach(s => ul.append(el('li', '', `${s.nodeId || s.index + 1} (${s.name}): ${s.status} (${s.durationMs || 0} ms) — ${s.message}`)));
    card.append(ul);
    return card;
  }));
}

function bindEvents() {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  const addSel = document.getElementById('add-node-type');
  Object.entries(NODE_META).forEach(([k, v]) => addSel.append(new Option(v.label, k)));

  document.getElementById('zoom-in-btn').addEventListener('click', () => { state.zoom = Math.min(1.5, +(state.zoom + 0.1).toFixed(1)); renderCanvas(); });
  document.getElementById('zoom-out-btn').addEventListener('click', () => { state.zoom = Math.max(0.5, +(state.zoom - 0.1).toFixed(1)); renderCanvas(); });
  document.getElementById('auto-layout-btn').addEventListener('click', autoLayoutGraph);
  document.getElementById('add-node-btn').addEventListener('click', () => {
    const src = state.selection.kind === 'node' ? state.selection.id : 'trigger';
    addNodeToGraph(addSel.value, src);
  });
  document.getElementById('save-flow-btn').addEventListener('click', saveCurrentFlow);
  document.getElementById('toggle-flow-btn').addEventListener('click', async () => {
    if (!state.draftFlow?.id) return;
    try {
      const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}/toggle`, { method: 'POST', body: JSON.stringify({ enabled: !state.draftFlow.enabled }) });
      state.draftFlow.enabled = res.enabled;
      toast(res.enabled ? 'Đã bật quy trình.' : 'Đã tạm tắt quy trình.');
      await Promise.all([loadOverview(), loadFlows()]);
      renderCanvas();
    } catch (err) { toast(err.message); }
  });
  document.getElementById('test-flow-btn').addEventListener('click', async () => {
    if (!state.draftFlow?.id) { toast('Hãy bấm Lưu quy trình trước khi chạy thử.'); return; }
    let payload = {};
    try { payload = JSON.parse(state.testPayloadText || '{}'); } catch { toast('Test Payload không phải JSON hợp lệ.'); return; }
    try {
      await saveCurrentFlow();
      const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}/test`, { method: 'POST', body: JSON.stringify({ payload }) });
      state.lastTestResult = res;
      toast(res.ok ? `Chạy thử: ${res.status} (${res.durationMs} ms)` : `Chạy thử lỗi: ${res.errorMessage}`);
      await Promise.all([loadOverview(), loadFlows()]);
      renderCanvas();
      renderInspector();
    } catch (err) { toast(err.message); }
  });
  document.getElementById('delete-flow-btn').addEventListener('click', async () => {
    if (!state.draftFlow?.id) return;
    if (!window.confirm(`Xóa quy trình "${state.draftFlow.name}" cùng toàn bộ lịch sử chạy?`)) return;
    await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}`, { method: 'DELETE' });
    state.selectedFlowId = null;
    state.draftFlow = null;
    state.lastTestResult = null;
    toast('Đã xóa quy trình.');
    await Promise.all([loadOverview(), loadFlows()]);
    renderCanvas();
    renderInspector();
  });

  document.getElementById('new-flow-btn').addEventListener('click', () => {
    state.selectedFlowId = null;
    state.lastWebhookToken = '';
    state.lastTestResult = null;
    state.draftFlow = {
      name: 'Quy trình mới',
      description: '',
      triggerType: 'webhook',
      enabled: true,
      graph: { version: 2, triggerUi: { x: 60, y: 190 }, nodes: [], edges: [] },
    };
    state.selection = { kind: 'trigger', id: 'trigger' };
    renderFlowList();
    renderCanvas();
    renderInspector();
  });

  document.getElementById('refresh-runs-btn').addEventListener('click', loadRuns);
  document.getElementById('refresh-ds-btn').addEventListener('click', loadDatastore);
  document.getElementById('ds-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    let val = form.value.value;
    try { val = JSON.parse(val); } catch { /* keep as string */ }
    try {
      await api(`/api/datastore/${encodeURIComponent(form.key.value.trim())}`, {
        method: 'PUT',
        body: JSON.stringify({ value: val, ttlSeconds: Number(form.ttlSeconds.value || 0) }),
      });
      form.reset();
      toast('Đã lưu biến vào Data Store.');
      await loadDatastore();
    } catch (err) { toast(err.message); }
  });
  const connKindSel = document.getElementById('conn-kind-select');
  const syncConnFields = () => {
    const kind = connKindSel?.value || 'teams';
    const isSheets = kind === 'google_sheets';
    const isAi = kind === 'ai_gemini' || kind === 'ai_openai';
    document.getElementById('conn-field-url').hidden = isSheets || kind === 'ai_gemini';
    document.getElementById('conn-field-url').required = !isSheets && !isAi;
    document.getElementById('conn-field-token').hidden = isSheets || isAi;
    document.getElementById('conn-field-chat').hidden = kind !== 'telegram';
    document.getElementById('conn-field-apikey').hidden = !isAi;
    document.getElementById('conn-field-model').hidden = !isAi;
    document.getElementById('conn-field-email').hidden = !isSheets;
    document.getElementById('conn-field-pem').hidden = !isSheets;
    document.getElementById('conn-field-sheet').hidden = !isSheets;
  };
  if (connKindSel) {
    connKindSel.addEventListener('change', syncConnFields);
    syncConnFields();
  }
  document.getElementById('conn-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api('/api/connections', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.value,
          kind: form.kind.value,
          url: form.url.value,
          bearerToken: form.bearerToken.value,
          chatId: form.chatId.value,
          apiKey: form.apiKey.value,
          model: form.model.value,
          clientEmail: form.clientEmail.value,
          privateKeyPem: form.privateKeyPem.value,
          spreadsheetId: form.spreadsheetId.value,
        }),
      });
      form.reset();
      syncConnFields();
      toast('Đã mã hóa và lưu kết nối.');
      await Promise.all([loadConnections(), loadOverview()]);
    } catch (err) { toast(err.message); }
  });
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.reload();
  });
}

(async function init() {
  bindEvents();
  try { state.me = await api('/api/auth/me'); } catch { state.me = { authenticated: false, canEdit: false }; }
  if (!state.me?.authenticated) {
    document.getElementById('view-login').hidden = false;
    return;
  }
  document.getElementById('view-login').hidden = true;
  document.getElementById('sso-login-btn').hidden = true;
  document.getElementById('main-nav').hidden = false;
  document.getElementById('user-box').hidden = false;
  document.getElementById('user-name').textContent = state.me.name || state.me.email;
  document.getElementById('app-shell').hidden = false;

  if (state.me.canEdit) {
    document.getElementById('new-flow-btn').hidden = false;
    document.getElementById('conn-form').hidden = false;
    document.getElementById('ds-form').hidden = false;
    try {
      const tpl = await api('/api/templates');
      state.templates = tpl.templates || [];
      if (state.templates.length) {
        document.getElementById('template-picker').hidden = false;
        document.getElementById('template-list').replaceChildren(...state.templates.map(t => {
          const b = el('button', 'template-btn');
          b.type = 'button';
          b.append(el('strong', '', t.name), el('small', '', t.description));
          b.addEventListener('click', () => {
            state.selectedFlowId = null;
            state.lastWebhookToken = '';
            state.lastTestResult = null;
            state.draftFlow = {
              name: t.name,
              description: t.description,
              triggerType: t.triggerType,
              triggerConfig: structuredClone(t.triggerConfig || {}),
              enabled: true,
              graph: structuredClone(t.graph),
            };
            state.selection = { kind: 'trigger', id: 'trigger' };
            renderFlowList();
            renderCanvas();
            renderInspector();
          });
          return b;
        }));
      }
    } catch { /* ignore */ }
  }

  await Promise.all([loadOverview(), loadFlows(), loadConnections()]);
  renderCanvas();
  renderInspector();
})();
