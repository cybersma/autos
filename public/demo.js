(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const MODULE_CATALOG = [
    {
      category: 'Điều phối & Lọc luồng (Flow Control)',
      items: [
        { code: 'IF', label: 'Bộ lọc IF', sub: 'Điều kiện IF/AND/OR', color: '#f6821f', config: { 'Điều kiện 1': 'status equals ok', 'Kết hợp': 'AND' }, tokens: ['{{steps.prev.status}}'], output: { matched: true, passed: true } },
        { code: 'RT', label: 'Router nhánh', sub: 'Rẽ nhiều nhánh song song', color: '#ea580c', config: { 'Chế độ': 'Tất cả nhánh thỏa điều kiện' }, tokens: ['{{trigger.event}}'], output: { routed: 2, fallback: false } },
        { code: 'KV', label: 'KV Get / Set', sub: 'Chống trùng có TTL', color: '#0f766e', config: { 'Thao tác': 'GET nếu trống → SET', 'Key': 'demo:{{trigger.id}}', 'TTL (giây)': '3600' }, tokens: ['{{steps.prev.id}}'], output: { key: 'demo:item-1', existed: false, ttlSeconds: 3600 } },
      ],
    },
    {
      category: 'Chat & Email',
      items: [
        { code: 'SL', label: 'Slack Message', sub: 'Gửi kênh Slack', color: '#4a154b', config: { 'Kết nối': 'Slack Bot Token', 'Kênh': '#it-ops-alerts', 'Nội dung': 'Cập nhật từ CyberSMA Autos' }, tokens: ['{{trigger.title}}'], output: { ok: true, channel: '#it-ops-alerts', ts: '1798680100.001200' } },
        { code: 'TG', label: 'Telegram Bot', sub: 'Nhắn nhóm Telegram', color: '#0ea5e9', config: { 'Chat ID': '-1001928374', 'Nội dung': '🤖 Thông báo tự động từ Autos' }, tokens: ['{{trigger.title}}'], output: { ok: true, messageId: 9104 } },
        { code: 'MT', label: 'Microsoft Teams', sub: 'Adaptive Card Webhook', color: '#4f46e5', config: { 'Kênh': 'IT Operations', 'Tiêu đề': 'Cảnh báo tự động' }, tokens: ['{{trigger.monitor}}'], output: { ok: true, status: 202 } },
        { code: 'M3', label: 'Email M365', sub: 'Microsoft Graph API', color: '#2563eb', config: { 'Người nhận': 'it-team@congty.vn', 'Tiêu đề': '[Autos] Thông báo quy trình' }, tokens: ['{{trigger.customerEmail}}'], output: { ok: true, accepted: true, to: 'it-team@congty.vn' } },
      ],
    },
    {
      category: 'Hệ sinh thái CyberSMA',
      items: [
        { code: 'DK', label: 'CyberSMA Desk', sub: 'Tạo / cập nhật ticket', color: '#0284c7', config: { 'Độ ưu tiên': 'High', 'Tiêu đề': 'Ticket tự động từ Autos' }, tokens: ['{{trigger.monitor}}'], output: { ok: true, ticketCode: 'DESK-1099', priority: 'high' } },
        { code: 'DC', label: 'CyberSMA Docs', sub: 'Lưu nháp SOP/Runbook', color: '#d97706', config: { 'Thư mục': 'Runbooks', 'Định dạng': 'Markdown + Mermaid' }, tokens: ['{{trigger.code}}'], output: { ok: true, docId: 'doc_demo_01', visibility: 'internal' } },
        { code: 'IA', label: 'IT Asset Lookup', sub: 'Tra cứu thiết bị', color: '#1d4ed8', config: { 'Tìm theo': 'Email nhân viên / Serial' }, tokens: ['{{trigger.requester}}'], output: { found: true, assetTag: 'LAP-0142', model: 'Dell Latitude 5440' } },
      ],
    },
    {
      category: 'Dữ liệu & AI',
      items: [
        { code: 'GS', label: 'Google Sheets', sub: 'Ghi dòng mới', color: '#15803d', config: { 'Bảng tính': 'Automation_Log', 'Trang': 'Sheet1' }, tokens: ['{{trigger.orderId}}'], output: { ok: true, updatedRange: 'Sheet1!A10:D10' } },
        { code: 'HT', label: 'HTTP Request', sub: 'Gọi REST API ngoài', color: '#475569', config: { 'Phương thức': 'POST', 'URL': 'https://api.example.com/hook' }, tokens: ['{{trigger.event}}'], output: { status: 200, ok: true, latencyMs: 148 } },
        { code: 'AI', label: 'Workers AI / Gemini', sub: 'Tóm tắt & phân loại', color: '#7c3aed', config: { 'Model': 'Workers AI · Llama 3.3', 'Prompt': 'Tóm tắt ngắn gọn sự kiện đầu vào' }, tokens: ['{{trigger.description}}'], output: { summary: 'Đã phân tích nội dung và gắn nhãn mức độ ưu tiên trung bình.', confidence: 0.92 } },
      ],
    },
  ];

  const BASE_SCENARIOS = [
    {
      id: 'pulse-slack-desk',
      title: 'Cảnh báo Pulse Down → Slack + Ticket Desk',
      subtitle: 'Lọc sự cố severity = high trước khi gọi Slack và tự động mở ticket bên CyberSMA Desk.',
      badge: '4 node · 1 bộ lọc',
      triggerSource: 'pulse.monitor.down',
      nodes: [
        {
          id: 'n1', code: 'P', label: 'Pulse Down', sub: 'Trigger sự kiện', color: '#16a34a',
          x: 150, y: 260,
          config: { 'Loại Trigger': 'pulse.monitor.down', 'Nguồn': 'CyberSMA Pulse', 'Mẫu payload': '{"monitor":"ERP Production","severity":"high","status":503}' },
          tokens: ['{{trigger.monitor}}', '{{trigger.severity}}', '{{trigger.status}}'],
          output: { event: 'pulse.monitor.down', monitor: 'ERP Production', url: 'https://erp.congty.vn/health', status: 503, severity: 'high', latencyMs: 4210, timestamp: '2026-12-30T17:15:00Z' },
        },
        {
          id: 'n2', code: 'IF', label: 'Bộ lọc IF', sub: 'Kiểm tra severity', color: '#f6821f',
          x: 370, y: 260,
          config: { 'Điều kiện 1': 'severity equals high', 'Kết hợp': 'AND', 'Điều kiện 2': 'status >= 500' },
          tokens: ['{{steps.n1.severity}}', '{{steps.n1.status}}'],
          output: { matched: true, rule: 'severity == "high" AND status >= 500', passedCount: 1 },
        },
        {
          id: 'n3', code: 'SL', label: 'Slack Alert', sub: 'Gửi kênh #it-ops', color: '#4a154b',
          x: 640, y: 150,
          config: { 'Kết nối': 'Slack Bot (AES-256-GCM)', 'Kênh': '#it-ops-alerts', 'Nội dung': '[CRITICAL] {{trigger.monitor}} trả lỗi HTTP {{trigger.status}}' },
          tokens: ['{{trigger.monitor}}', '{{trigger.status}}'],
          output: { ok: true, channel: '#it-ops-alerts', ts: '1798679502.184200', message: '[CRITICAL] ERP Production trả lỗi HTTP 503' },
        },
        {
          id: 'n4', code: 'DK', label: 'CyberSMA Desk', sub: 'Tạo ticket tự động', color: '#0284c7',
          x: 640, y: 370,
          config: { 'Độ ưu tiên': 'Critical (SLA 15m)', 'Tiêu đề': 'Sự cố {{trigger.monitor}} (HTTP {{trigger.status}})', 'Đẩy IT Asset': 'Bật liên kết thiết bị' },
          tokens: ['{{trigger.monitor}}', '{{steps.n3.ts}}'],
          output: { ok: true, ticketCode: 'DESK-1042', priority: 'critical', slaMinutes: 15, slackThread: '1798679502.184200' },
        },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2', filter: null },
        {
          id: 'e2', from: 'n2', to: 'n3',
          filter: {
            label: 'severity = high',
            rules: [
              { op: 'IF', field: 'trigger.severity', operator: 'equals', value: 'high' },
              { op: 'AND', field: 'trigger.status', operator: 'greater_or_equal', value: '500' },
            ],
          },
        },
        {
          id: 'e3', from: 'n2', to: 'n4',
          filter: {
            label: 'Chưa có ticket mở',
            rules: [
              { op: 'IF', field: 'trigger.monitor', operator: 'exists', value: '' },
            ],
          },
        },
      ],
    },
    {
      id: 'webhook-sheets-mail',
      title: 'Webhook Đơn hàng → Sheets + Email M365',
      subtitle: 'Chống xử lý trùng bằng Bảng dữ liệu KV/TTL, sau đó ghi Google Sheets và gửi email M365.',
      badge: '4 node · KV/TTL',
      triggerSource: 'webhook',
      nodes: [
        {
          id: 'w1', code: 'WH', label: 'Incoming Webhook', sub: '/wh/cSAiBPYM1gB5', color: '#f6821f',
          x: 150, y: 260,
          config: { 'Endpoint cố định': 'https://autos-demo.cybersma.org/wh/cSAiBPYM1gB5', 'Phương thức': 'POST JSON', 'Xác thực': 'Opaque random ID' },
          tokens: ['{{trigger.orderId}}', '{{trigger.customerEmail}}', '{{trigger.total}}'],
          output: { orderId: 'ORD-9021', customerName: 'Công ty An Khang', customerEmail: 'ops@ankhang.vn', total: 14500000, currency: 'VND' },
        },
        {
          id: 'w2', code: 'KV', label: 'KV Get / Set', sub: 'Chống trùng 24h', color: '#0f766e',
          x: 390, y: 260,
          config: { 'Thao tác': 'GET nếu trống → SET', 'Key': 'order:{{trigger.orderId}}', 'TTL (giây)': '86400' },
          tokens: ['{{steps.w2.duplicate}}'],
          output: { key: 'order:ORD-9021', existed: false, duplicate: false, ttlSeconds: 86400 },
        },
        {
          id: 'w3', code: 'GS', label: 'Google Sheets', sub: 'Ghi dòng mới', color: '#15803d',
          x: 660, y: 150,
          config: { 'Bảng tính': 'DonHang_2026', 'Trang': 'Sheet1', 'Cột': 'Mã đơn · Khách · Tổng tiền' },
          tokens: ['{{trigger.orderId}}', '{{trigger.total}}'],
          output: { ok: true, updatedRange: 'Sheet1!A42:D42', values: ['ORD-9021', 'Công ty An Khang', 14500000] },
        },
        {
          id: 'w4', code: 'M3', label: 'Email M365', sub: 'Microsoft Graph', color: '#2563eb',
          x: 660, y: 370,
          config: { 'Người nhận': '{{trigger.customerEmail}}', 'Tiêu đề': 'Xác nhận đơn {{trigger.orderId}}', 'Dịch vụ': 'CyberSMA M365 Graph' },
          tokens: ['{{trigger.customerEmail}}', '{{trigger.orderId}}'],
          output: { ok: true, accepted: true, to: 'ops@ankhang.vn', subject: 'Xác nhận đơn ORD-9021' },
        },
      ],
      edges: [
        { id: 'we1', from: 'w1', to: 'w2', filter: null },
        {
          id: 'we2', from: 'w2', to: 'w3',
          filter: {
            label: 'duplicate = false',
            rules: [{ op: 'IF', field: 'steps.w2.duplicate', operator: 'equals', value: 'false' }],
          },
        },
        {
          id: 'we3', from: 'w2', to: 'w4',
          filter: {
            label: 'Có email khách',
            rules: [{ op: 'IF', field: 'trigger.customerEmail', operator: 'exists', value: '' }],
          },
        },
      ],
    },
    {
      id: 'ai-triage-telegram-docs',
      title: 'AI Tóm tắt sự cố → Telegram + Docs',
      subtitle: 'Dùng Workers AI / Gemini phân loại ticket mới, báo Telegram và tạo nháp Runbook trên Docs.',
      badge: '4 node · AI Node',
      triggerSource: 'desk.ticket.created',
      nodes: [
        {
          id: 'a1', code: 'TK', label: 'Ticket mới', sub: 'CyberSMA Desk', color: '#0284c7',
          x: 150, y: 260,
          config: { 'Trigger': 'desk.ticket.created', 'Bộ lọc phòng ban': 'Tất cả' },
          tokens: ['{{trigger.code}}', '{{trigger.title}}', '{{trigger.description}}'],
          output: { code: 'DESK-1045', requester: 'lan.tran@congty.vn', title: 'Không vào được VPN sau đổi mật khẩu', description: 'Lỗi RADIUS timeout trên laptop Win11' },
        },
        {
          id: 'a2', code: 'AI', label: 'AI Tóm tắt', sub: 'Workers AI / Gemini', color: '#7c3aed',
          x: 390, y: 260,
          config: { 'Model': 'Workers AI · Llama 3.3 / Gemini', 'Prompt': 'Tóm tắt nguyên nhân gốc và đề xuất 3 bước kiểm tra cho {{trigger.title}}' },
          tokens: ['{{steps.a2.summary}}', '{{steps.a2.category}}'],
          output: { category: 'Network / VPN', urgency: 'medium', summary: 'Đồng bộ mật khẩu AD→RADIUS chưa hoàn tất hoặc chứng chỉ VPN hết hạn.', checklist: ['Xóa cache credentials', 'Kiểm tra kết nối RADIUS 1812', 'Gia hạn profile VPN'] },
        },
        {
          id: 'a3', code: 'TG', label: 'Telegram Bot', sub: 'Nhóm IT Support', color: '#0ea5e9',
          x: 660, y: 150,
          config: { 'Chat ID': '-1001928374', 'Tin nhắn': '🤖 [{{steps.a2.category}}] {{trigger.code}}: {{steps.a2.summary}}' },
          tokens: ['{{steps.a2.summary}}'],
          output: { ok: true, messageId: 8821, chatTitle: 'IT Support Ops' },
        },
        {
          id: 'a4', code: 'DC', label: 'CyberSMA Docs', sub: 'Lưu nháp Runbook', color: '#d97706',
          x: 660, y: 370,
          config: { 'Thư mục': 'Runbooks / VPN', 'Chế độ': 'Bản nháp (Internal IT)', 'Định dạng': 'Markdown + Mermaid' },
          tokens: ['{{trigger.code}}', '{{steps.a2.checklist}}'],
          output: { ok: true, docId: 'doc_VPN_RADIUS_09', title: 'Runbook xử lý lỗi RADIUS sau đổi mật khẩu', visibility: 'internal' },
        },
      ],
      edges: [
        { id: 'ae1', from: 'a1', to: 'a2', filter: null },
        { id: 'ae2', from: 'a2', to: 'a3', filter: null },
        {
          id: 'ae3', from: 'a2', to: 'a4',
          filter: {
            label: 'Chủ đề Network/VPN',
            rules: [{ op: 'IF', field: 'steps.a2.category', operator: 'contains', value: 'VPN' }],
          },
        },
      ],
    },
  ];

  const deepClone = obj => JSON.parse(JSON.stringify(obj));

  let scenarios = deepClone(BASE_SCENARIOS);
  let activeScenarioId = scenarios[0].id;
  let activeView = 'canvas';
  let zoom = 1;
  let selectedItem = null; // { type: 'node'|'filter', id }
  let activeInspTab = 'config';
  let isRunning = false;
  let nodeStates = {};
  let edgeStates = {};
  let toastTimer = null;

  let kvEntries = [
    { key: 'alert:vpn-gw', value: '{"notified":true,"ticket":"DESK-1039"}', ttlSeconds: 2160 },
    { key: 'order:ORD-9020', value: '"processed"', ttlSeconds: 82400 },
  ];

  let runLogs = [
    {
      id: 'run_seed_1',
      time: '17:12:04',
      scenarioTitle: BASE_SCENARIOS[0].title,
      triggerSource: BASE_SCENARIOS[0].triggerSource,
      status: 'Thành công',
      durationMs: 412,
      payload: BASE_SCENARIOS[0].nodes[0].output,
      steps: BASE_SCENARIOS[0].nodes.map(n => ({ label: n.label, output: n.output })),
    },
  ];

  const scenarioListEl = document.querySelector('[data-scenario-list]');
  const scenarioTitleEl = document.querySelector('[data-scenario-title]');
  const scenarioSubEl = document.querySelector('[data-scenario-sub]');
  const runStatusEl = document.querySelector('[data-run-status]');
  const runBtn = document.querySelector('[data-run-btn]');
  const stageEl = document.querySelector('[data-canvas-stage]');
  const wireLayer = document.querySelector('[data-wire-layer]');
  const filterLayer = document.querySelector('[data-filter-layer]');
  const nodeLayer = document.querySelector('[data-node-layer]');
  const zoomResetBtn = document.querySelector('[data-zoom-reset]');
  const inspector = document.querySelector('[data-inspector]');
  const inspDot = document.querySelector('[data-insp-dot]');
  const inspTitle = document.querySelector('[data-insp-title]');
  const inspSub = document.querySelector('[data-insp-sub]');
  const inspTabs = document.querySelector('[data-insp-tabs]');
  const inspBody = document.querySelector('[data-insp-body]');
  const logsCountEl = document.querySelector('[data-logs-count]');
  const kvCountEl = document.querySelector('[data-kv-count]');
  const logsTableEl = document.querySelector('[data-logs-table]');
  const logDetailCard = document.querySelector('[data-log-detail-card]');
  const logDetailTitle = document.querySelector('[data-log-detail-title]');
  const logDetailSub = document.querySelector('[data-log-detail-sub]');
  const logDetailBody = document.querySelector('[data-log-detail-body]');
  const kvTableEl = document.querySelector('[data-kv-table]');
  const toastEl = document.querySelector('[data-toast]');
  const modulePickerDialog = document.querySelector('[data-module-picker-dialog]');
  const modulePickerBody = document.querySelector('[data-module-picker-body]');
  let customNodeSeq = 10;

  function currentScenario() {
    return scenarios.find(s => s.id === activeScenarioId) || scenarios[0];
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-open');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-open'), 2600);
  }

  function updateZoom(next) {
    zoom = Math.max(0.6, Math.min(1.5, Math.round(next * 10) / 10));
    if (stageEl) stageEl.style.transform = `scale(${zoom})`;
    if (zoomResetBtn) zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
  }

  function setView(view) {
    activeView = view;
    document.querySelectorAll('[data-view-tab]').forEach(btn => {
      const on = btn.dataset.viewTab === view;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('[data-view-panel]').forEach(panel => {
      panel.hidden = panel.dataset.viewPanel !== view;
    });
    if (view === 'logs') renderLogs();
    if (view === 'kv') renderKv();
  }

  function renderScenarioList() {
    if (!scenarioListEl) return;
    scenarioListEl.replaceChildren(...scenarios.map(sc => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `scenario-card${sc.id === activeScenarioId ? ' is-active' : ''}`;
      const strong = document.createElement('strong');
      strong.textContent = sc.title;
      const span = document.createElement('span');
      span.textContent = sc.subtitle;
      const meta = document.createElement('div');
      meta.className = 'scenario-meta';
      meta.textContent = sc.badge;
      btn.append(strong, span, meta);
      btn.addEventListener('click', () => {
        if (isRunning) return;
        activeScenarioId = sc.id;
        selectedItem = null;
        nodeStates = {};
        edgeStates = {};
        closeInspector();
        renderAll();
        setView('canvas');
        showToast(`Đã nạp kịch bản: ${sc.title}`);
      });
      return btn;
    }));
  }

  function renderWiresAndFilters() {
    const sc = currentScenario();
    const byId = new Map(sc.nodes.map(n => [n.id, n]));
    wireLayer.replaceChildren();
    filterLayer.replaceChildren();

    for (const edge of sc.edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      if (!from || !to) continue;
      const dx = Math.max(60, Math.abs(to.x - from.x) * 0.5);
      const d = `M ${from.x} ${from.y} C ${from.x + dx} ${from.y}, ${to.x - dx} ${to.y}, ${to.x} ${to.y}`;
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      const state = edgeStates[edge.id];
      path.setAttribute('class', `wire-path${state ? ` is-${state}` : ''}`);
      wireLayer.append(path);

      if (edge.filter) {
        const mx = (from.x + to.x) / 2;
        const my = (from.y + to.y) / 2;
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `filter-pill${selectedItem?.type === 'filter' && selectedItem.id === edge.id ? ' is-selected' : ''}`;
        pill.style.left = `${mx}px`;
        pill.style.top = `${my}px`;
        pill.textContent = `⏚ ${edge.filter.label}`;
        pill.addEventListener('click', event => {
          event.stopPropagation();
          openFilterInspector(edge.id);
        });
        filterLayer.append(pill);
      }
    }
  }

  function renderNodes() {
    const sc = currentScenario();
    nodeLayer.replaceChildren(...sc.nodes.map((node, index) => {
      const wrap = document.createElement('div');
      const state = nodeStates[node.id];
      const isSelected = selectedItem?.type === 'node' && selectedItem.id === node.id;
      wrap.className = `flow-node${isSelected ? ' is-selected' : ''}${state ? ` is-${state}` : ''}`;
      wrap.style.left = `${node.x}px`;
      wrap.style.top = `${node.y}px`;
      wrap.dataset.nodeId = node.id;

      const circle = document.createElement('div');
      circle.className = 'node-circle';
      circle.style.setProperty('--node-color', node.color);
      circle.textContent = node.code;

      const badge = document.createElement('span');
      badge.className = 'node-badge';
      badge.textContent = state === 'done' ? '✓' : state === 'running' ? '…' : String(index + 1);
      circle.append(badge);

      const label = document.createElement('div');
      label.className = 'node-label';
      const strong = document.createElement('strong');
      strong.textContent = node.label;
      const small = document.createElement('small');
      small.textContent = node.sub;
      label.append(strong, small);

      wrap.append(circle, label);

      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let origX = 0;
      let origY = 0;

      wrap.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        dragging = true;
        moved = false;
        startX = event.clientX;
        startY = event.clientY;
        origX = node.x;
        origY = node.y;
        wrap.setPointerCapture(event.pointerId);
      });

      wrap.addEventListener('pointermove', event => {
        if (!dragging) return;
        const dx = (event.clientX - startX) / zoom;
        const dy = (event.clientY - startY) / zoom;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
        node.x = Math.max(70, Math.min(1260, origX + dx));
        node.y = Math.max(70, Math.min(760, origY + dy));
        wrap.style.left = `${node.x}px`;
        wrap.style.top = `${node.y}px`;
        renderWiresAndFilters();
      });

      wrap.addEventListener('pointerup', event => {
        if (!dragging) return;
        dragging = false;
        if (wrap.hasPointerCapture(event.pointerId)) wrap.releasePointerCapture(event.pointerId);
        if (!moved) openNodeInspector(node.id);
      });

      return wrap;
    }));
  }

  function closeInspector() {
    selectedItem = null;
    if (inspector) inspector.hidden = true;
    renderWiresAndFilters();
    renderNodes();
  }

  function openNodeInspector(nodeId) {
    selectedItem = { type: 'node', id: nodeId };
    activeInspTab = 'config';
    renderInspector();
    renderWiresAndFilters();
    renderNodes();
  }

  function openFilterInspector(edgeId) {
    selectedItem = { type: 'filter', id: edgeId };
    renderInspector();
    renderWiresAndFilters();
    renderNodes();
  }

  function renderInspector() {
    if (!selectedItem || !inspector) return;
    const sc = currentScenario();
    inspector.hidden = false;

    if (selectedItem.type === 'node') {
      const node = sc.nodes.find(n => n.id === selectedItem.id);
      if (!node) return closeInspector();
      inspDot.style.background = node.color;
      inspDot.textContent = node.code;
      inspTitle.textContent = node.label;
      inspSub.textContent = node.sub;
      inspTabs.hidden = false;
      inspTabs.querySelectorAll('[data-insp-tab]').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.inspTab === activeInspTab);
      });

      if (activeInspTab === 'output') {
        const pre = document.createElement('pre');
        pre.className = 'json-pre';
        pre.textContent = JSON.stringify(node.output, null, 2);
        const note = document.createElement('p');
        note.style.margin = '0';
        note.style.fontSize = '11.5px';
        note.style.color = '#64748b';
        note.textContent = 'Output JSON mẫu của module này sau khi thực thi thành công.';
        inspBody.replaceChildren(note, pre);
      } else {
        const els = [];
        for (const [k, v] of Object.entries(node.config || {})) {
          const group = document.createElement('div');
          group.className = 'field-group';
          const lbl = document.createElement('label');
          lbl.textContent = k;
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.value = String(v);
          inp.addEventListener('input', () => { node.config[k] = inp.value; });
          group.append(lbl, inp);
          els.push(group);
        }
        if (node.tokens?.length) {
          const box = document.createElement('div');
          box.className = 'token-box';
          const sm = document.createElement('small');
          sm.textContent = 'Biến có thể dùng từ bước trước:';
          const list = document.createElement('div');
          list.className = 'token-list';
          node.tokens.forEach(tok => {
            const chip = document.createElement('span');
            chip.className = 'token-chip';
            chip.textContent = tok;
            list.append(chip);
          });
          box.append(sm, list);
          els.push(box);
        }
        const divider = document.createElement('div');
        divider.className = 'insp-divider';
        els.push(divider);

        const connectCandidates = sc.nodes.filter(n => n.id !== node.id && !sc.edges.some(e => e.from === node.id && e.to === n.id));
        if (connectCandidates.length) {
          const cGroup = document.createElement('div');
          cGroup.className = 'field-group';
          const cLbl = document.createElement('label');
          cLbl.textContent = 'Nối dây tới node khác';
          const cRow = document.createElement('div');
          cRow.className = 'insp-connect-row';
          const sel = document.createElement('select');
          connectCandidates.forEach(cand => {
            sel.add(new Option(`${cand.label} (${cand.code})`, cand.id));
          });
          const addEdgeBtn = document.createElement('button');
          addEdgeBtn.type = 'button';
          addEdgeBtn.className = 'btn btn-sm';
          addEdgeBtn.textContent = 'Nối dây';
          addEdgeBtn.addEventListener('click', () => {
            const targetId = sel.value;
            if (!targetId) return;
            sc.edges.push({ id: `edge_${++customNodeSeq}`, from: node.id, to: targetId, filter: null });
            renderWiresAndFilters();
            renderInspector();
            showToast('Đã thêm dây nối mới.');
          });
          cRow.append(sel, addEdgeBtn);
          cGroup.append(cLbl, cRow);
          els.push(cGroup);
        }

        const isTrigger = sc.nodes[0]?.id === node.id;
        const delWrap = document.createElement('div');
        delWrap.className = 'insp-danger-wrap';
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-sm btn-danger';
        delBtn.textContent = isTrigger ? 'Không thể xóa node Trigger gốc' : 'Xóa module này';
        delBtn.disabled = isTrigger;
        delBtn.addEventListener('click', () => {
          if (isTrigger) return;
          sc.nodes = sc.nodes.filter(n => n.id !== node.id);
          sc.edges = sc.edges.filter(e => e.from !== node.id && e.to !== node.id);
          delete nodeStates[node.id];
          closeInspector();
          renderWiresAndFilters();
          renderNodes();
          showToast(`Đã xóa module "${node.label}"`);
        });
        delWrap.append(delBtn);
        els.push(delWrap);

        inspBody.replaceChildren(...els);
      }
      return;
    }

    const edge = sc.edges.find(e => e.id === selectedItem.id);
    if (!edge?.filter) return closeInspector();
    inspDot.style.background = '#f6821f';
    inspDot.textContent = 'IF';
    inspTitle.textContent = `Bộ lọc: ${edge.filter.label}`;
    inspSub.textContent = 'Điều kiện chạy trên dây nối';
    inspTabs.hidden = true;

    const ruleEls = edge.filter.rules.map(rule => {
      const card = document.createElement('div');
      card.className = 'filter-rule';
      const opBadge = document.createElement('span');
      opBadge.className = 'filter-op-badge';
      opBadge.textContent = rule.op;
      const f = document.createElement('div');
      f.style.fontWeight = '600';
      f.style.fontSize = '12px';
      f.textContent = `${rule.field}  ${rule.operator}  ${rule.value ? `"${rule.value}"` : ''}`;
      card.append(opBadge, f);
      return card;
    });
    const hint = document.createElement('p');
    hint.style.margin = '0';
    hint.style.fontSize = '11.5px';
    hint.style.color = '#64748b';
    hint.textContent = 'Bản đầy đủ trên CyberSMA hỗ trợ thêm/xóa nhánh IF, AND, OR, contains, exists, not_exists, lớn hơn, nhỏ hơn và bật/tắt dây trực tiếp.';
    const delEdgeBtn = document.createElement('button');
    delEdgeBtn.type = 'button';
    delEdgeBtn.className = 'btn btn-sm btn-danger';
    delEdgeBtn.textContent = 'Xóa dây nối này';
    delEdgeBtn.addEventListener('click', () => {
      sc.edges = sc.edges.filter(e => e.id !== edge.id);
      closeInspector();
      renderWiresAndFilters();
      showToast('Đã xóa dây nối.');
    });
    inspBody.replaceChildren(...ruleEls, hint, delEdgeBtn);
  }

  function renderLogs() {
    if (logsCountEl) logsCountEl.textContent = String(runLogs.length);
    if (!logsTableEl) return;
    logsTableEl.replaceChildren(...runLogs.map(log => {
      const tr = document.createElement('tr');
      const cells = [log.time, log.scenarioTitle, log.triggerSource];
      cells.forEach(text => {
        const td = document.createElement('td');
        td.textContent = text;
        tr.append(td);
      });
      const stTd = document.createElement('td');
      const st = document.createElement('span');
      st.className = 'status-badge';
      st.textContent = log.status;
      stTd.append(st);
      tr.append(stTd);

      const durTd = document.createElement('td');
      durTd.textContent = `${log.durationMs} ms`;
      tr.append(durTd);

      const actTd = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.textContent = 'Xem Output';
      btn.addEventListener('click', () => {
        logDetailCard.hidden = false;
        logDetailTitle.textContent = `Chi tiết: ${log.scenarioTitle}`;
        logDetailSub.textContent = `${log.time} · Trigger: ${log.triggerSource} · ${log.durationMs} ms`;
        const blocks = log.steps.map((step, i) => {
          const wrap = document.createElement('div');
          wrap.style.marginBottom = '12px';
          const h = document.createElement('strong');
          h.style.display = 'block';
          h.style.marginBottom = '4px';
          h.textContent = `Bước ${i + 1}: ${step.label}`;
          const pre = document.createElement('pre');
          pre.className = 'json-pre';
          pre.textContent = JSON.stringify(step.output, null, 2);
          wrap.append(h, pre);
          return wrap;
        });
        logDetailBody.replaceChildren(...blocks);
      });
      actTd.append(btn);
      tr.append(actTd);
      return tr;
    }));
  }

  function renderKv() {
    if (kvCountEl) kvCountEl.textContent = String(kvEntries.length);
    if (!kvTableEl) return;
    if (!kvEntries.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.style.color = '#64748b';
      td.textContent = 'Chưa có khóa KV nào trong bộ nhớ tạm.';
      tr.append(td);
      kvTableEl.replaceChildren(tr);
      return;
    }
    kvTableEl.replaceChildren(...kvEntries.map((item, idx) => {
      const tr = document.createElement('tr');
      const kTd = document.createElement('td');
      const kCode = document.createElement('span');
      kCode.className = 'code-inline';
      kCode.textContent = item.key;
      kTd.append(kCode);

      const vTd = document.createElement('td');
      vTd.textContent = item.value;

      const tTd = document.createElement('td');
      tTd.textContent = item.ttlSeconds > 0 ? `${item.ttlSeconds}s` : 'Không hết hạn';

      const aTd = document.createElement('td');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-sm btn-danger';
      del.textContent = 'Xóa';
      del.addEventListener('click', () => {
        kvEntries.splice(idx, 1);
        renderKv();
        showToast(`Đã xóa khóa "${item.key}"`);
      });
      aTd.append(del);

      tr.append(kTd, vTd, tTd, aTd);
      return tr;
    }));
  }

  async function runScenario() {
    if (isRunning) return;
    isRunning = true;
    const sc = currentScenario();
    setView('canvas');
    if (runBtn) runBtn.disabled = true;
    nodeStates = {};
    edgeStates = {};
    if (runStatusEl) {
      runStatusEl.className = 'run-status is-running';
      runStatusEl.textContent = 'Đang chạy thử…';
    }
    renderNodes();
    renderWiresAndFilters();

    const startAt = Date.now();
    for (let i = 0; i < sc.nodes.length; i++) {
      const node = sc.nodes[i];
      sc.edges.filter(e => e.to === node.id).forEach(e => { edgeStates[e.id] = 'running'; });
      nodeStates[node.id] = 'running';
      renderNodes();
      renderWiresAndFilters();
      await new Promise(resolve => window.setTimeout(resolve, 380));
      nodeStates[node.id] = 'done';
      sc.edges.filter(e => e.to === node.id).forEach(e => { edgeStates[e.id] = 'done'; });
      renderNodes();
      renderWiresAndFilters();
    }

    const durationMs = Math.max(220, Date.now() - startAt - sc.nodes.length * 260);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    runLogs.unshift({
      id: `run_${Date.now()}`,
      time: `${hh}:${mm}:${ss}`,
      scenarioTitle: sc.title,
      triggerSource: sc.triggerSource,
      status: 'Thành công',
      durationMs,
      payload: sc.nodes[0].output,
      steps: sc.nodes.map(n => ({ label: n.label, output: n.output })),
    });
    if (logsCountEl) logsCountEl.textContent = String(runLogs.length);
    if (runStatusEl) {
      runStatusEl.className = 'run-status is-ok';
      runStatusEl.textContent = `Hoàn tất · ${sc.nodes.length}/${sc.nodes.length} bước`;
    }
    if (runBtn) runBtn.disabled = false;
    isRunning = false;
    showToast(`Hoàn tất ${sc.nodes.length}/${sc.nodes.length} bước — nhấp node để xem Output JSON!`);
  }

  function renderAll() {
    const sc = currentScenario();
    if (scenarioTitleEl) scenarioTitleEl.textContent = sc.title;
    if (scenarioSubEl) scenarioSubEl.textContent = sc.subtitle;
    renderScenarioList();
    renderWiresAndFilters();
    renderNodes();
    renderLogs();
    renderKv();
  }

  document.querySelectorAll('[data-view-tab]').forEach(btn => {
    btn.addEventListener('click', () => setView(btn.dataset.viewTab));
  });
  document.querySelector('[data-run-btn]')?.addEventListener('click', runScenario);
  document.querySelector('[data-run-from-logs]')?.addEventListener('click', runScenario);
  function renderModulePicker() {
    if (!modulePickerBody) return;
    modulePickerBody.replaceChildren(...MODULE_CATALOG.map(group => {
      const sec = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'module-cat-title';
      title.textContent = group.category;
      const grid = document.createElement('div');
      grid.className = 'module-grid';
      group.items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'module-item';
        const dot = document.createElement('span');
        dot.className = 'module-item-dot';
        dot.style.background = item.color;
        dot.textContent = item.code;
        const info = document.createElement('span');
        const st = document.createElement('strong');
        st.textContent = item.label;
        const sm = document.createElement('small');
        sm.textContent = item.sub;
        info.append(st, sm);
        btn.append(dot, info);
        btn.addEventListener('click', () => addModuleToScenario(item));
        grid.append(btn);
      });
      sec.append(title, grid);
      return sec;
    }));
  }

  function addModuleToScenario(template) {
    const sc = currentScenario();
    const anchor = (selectedItem?.type === 'node' && sc.nodes.find(n => n.id === selectedItem.id))
      || sc.nodes[sc.nodes.length - 1];
    const id = `c_${++customNodeSeq}`;
    let x = anchor ? anchor.x + 220 : 200;
    let y = anchor ? anchor.y : 260;
    if (x > 1140) { x = 860; y = Math.min(640, y + 170); }
    let attempts = 0;
    while (attempts < 8 && sc.nodes.some(n => Math.hypot(n.x - x, n.y - y) < 110)) {
      y += 120;
      if (y > 680) { y = 140; x = Math.min(1180, x + 150); }
      attempts++;
    }
    const newNode = {
      id,
      code: template.code,
      label: template.label,
      sub: template.sub,
      color: template.color,
      x,
      y,
      config: deepClone(template.config),
      tokens: deepClone(template.tokens || []),
      output: deepClone(template.output || { ok: true }),
    };
    sc.nodes.push(newNode);
    if (anchor) {
      sc.edges.push({ id: `edge_${++customNodeSeq}`, from: anchor.id, to: newNode.id, filter: null });
    }
    modulePickerDialog?.close();
    setView('canvas');
    openNodeInspector(newNode.id);
    showToast(`Đã thêm module "${newNode.label}"${anchor ? ` (nối từ ${anchor.label})` : ''}`);
  }

  document.querySelector('[data-open-module-picker]')?.addEventListener('click', () => {
    if (isRunning) return;
    renderModulePicker();
    modulePickerDialog?.showModal();
  });
  document.querySelector('[data-close-module-picker]')?.addEventListener('click', () => modulePickerDialog?.close());
  modulePickerDialog?.addEventListener('click', event => {
    if (event.target === modulePickerDialog) modulePickerDialog.close();
  });

  document.querySelector('[data-reset-layout]')?.addEventListener('click', () => {
    if (isRunning) return;
    const orig = BASE_SCENARIOS.find(s => s.id === activeScenarioId);
    if (!orig) return;
    const idx = scenarios.findIndex(s => s.id === activeScenarioId);
    if (idx >= 0) scenarios[idx] = deepClone(orig);
    nodeStates = {};
    edgeStates = {};
    closeInspector();
    updateZoom(1);
    renderAll();
    showToast('Đã đặt lại kịch bản về mặc định.');
  });
  document.querySelector('[data-zoom-in]')?.addEventListener('click', () => updateZoom(zoom + 0.1));
  document.querySelector('[data-zoom-out]')?.addEventListener('click', () => updateZoom(zoom - 0.1));
  document.querySelector('[data-zoom-reset]')?.addEventListener('click', () => updateZoom(1));
  document.querySelector('[data-insp-close]')?.addEventListener('click', closeInspector);
  document.querySelectorAll('[data-insp-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeInspTab = btn.dataset.inspTab;
      renderInspector();
    });
  });
  document.querySelector('[data-canvas-viewport]')?.addEventListener('click', event => {
    if (event.target.closest('.flow-node') || event.target.closest('.filter-pill') || event.target.closest('.inspector')) return;
    if (selectedItem) closeInspector();
  });
  document.querySelector('[data-kv-form]')?.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(form.elements.key.value || '').trim();
    const value = String(form.elements.value.value || '').trim();
    const ttlSeconds = Math.max(0, Number(form.elements.ttl.value || 0));
    if (!key || !value) return;
    const existing = kvEntries.find(e => e.key === key);
    if (existing) {
      existing.value = value;
      existing.ttlSeconds = ttlSeconds;
    } else {
      kvEntries.unshift({ key, value, ttlSeconds });
    }
    form.reset();
    form.elements.ttl.value = '3600';
    renderKv();
    showToast(`Đã lưu khóa KV "${key}" (demo cục bộ)`);
  });

  renderAll();
})();
