(function () {
  'use strict';

  const isDemoHost = /^autos-demo\./i.test(window.location.hostname);
  const isDemoParam = new URLSearchParams(window.location.search).get('demo') === '1';
  if (!isDemoHost && !isDemoParam) return;

  const ORIGIN = window.location.origin;
  const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const MAX_ACTIVE_FLOWS = 20;
  const MAX_RUNS_PER_DAY = 1000;
  const MAX_AI_CALLS_PER_DAY = 100;
  const LOG_RETENTION_DAYS = 7;
  const MAX_DATASTORE_KEYS = 500;
  const MAX_STORES = 10;
  const MAX_RECORDS_PER_STORE = 5000;
  const MAX_VARIABLES = 50;

  function genOpaqueId(len) {
    const n = len || 16;
    const bytes = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < n; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < n; i += 1) out += BASE62[bytes[i] % BASE62.length];
    return out;
  }

  function clone(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  }

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function safeParseJson(raw, fallback) {
    if (raw === null || raw === undefined) return fallback;
    if (typeof raw === 'object') return raw;
    try { return JSON.parse(String(raw)); } catch { return fallback; }
  }

  function normalizeGraph(input) {
    if (Array.isArray(input)) {
      const nodes = input.map((s, i) => ({
        id: s.id || `n${i + 1}`,
        type: s.type || 'transform',
        name: s.name || s.type || `Bước ${i + 1}`,
        ui: s.ui || { x: 260 + i * 210, y: 180 },
        onError: s.onError || 'stop',
        config: clone(s.config || {}),
      }));
      const edges = [];
      let prev = 'trigger';
      nodes.forEach((n, i) => {
        edges.push({
          id: `ed${i + 1}`,
          source: prev,
          target: n.id,
          label: '',
          isFallback: false,
          isErrorRoute: false,
          disabled: false,
          filter: null,
        });
        prev = n.id;
      });
      return { version: 2, triggerUi: { x: 60, y: 180 }, nodes, edges };
    }
    const g = input && typeof input === 'object' ? clone(input) : {};
    return {
      version: 2,
      triggerUi: g.triggerUi || { x: 60, y: 180 },
      nodes: Array.isArray(g.nodes) ? g.nodes : [],
      edges: Array.isArray(g.edges) ? g.edges : [],
    };
  }

  function formatViNow() {
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date());
    } catch {
      return new Date().toISOString();
    }
  }

  // --- Inject slim top demo banner without breaking studio height ---
  function injectDemoBanner() {
    if (document.getElementById('autos-demo-banner')) return;

    const style = document.createElement('style');
    style.id = 'autos-demo-banner-style';
    style.textContent = [
      ':root { --demo-banner-h: 38px; }',
      '#autos-demo-banner {',
      '  position: fixed; top: 0; left: 0; right: 0; height: var(--demo-banner-h); z-index: 9999;',
      '  display: flex; align-items: center; justify-content: space-between; gap: 12px;',
      '  padding: 0 16px; background: #0f172a; color: #f8fafc;',
      '  border-bottom: 1px solid rgba(255,255,255,0.12);',
      '  font-family: Inter, system-ui, -apple-system, sans-serif; font-size: 12.5px; font-weight: 500;',
      '  box-sizing: border-box;',
      '}',
      '#autos-demo-banner .adb-left { display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }',
      '#autos-demo-banner .adb-pill {',
      '  flex: 0 0 auto; padding: 2px 8px; border-radius: 999px;',
      '  background: rgba(249,115,22,0.2); color: #fdba74; border: 1px solid rgba(249,115,22,0.45);',
      '  font-size: 11px; font-weight: 700; letter-spacing: 0.03em;',
      '}',
      '#autos-demo-banner .adb-text { overflow: hidden; text-overflow: ellipsis; color: #e2e8f0; }',
      '#autos-demo-banner .adb-cta {',
      '  flex: 0 0 auto; padding: 4px 12px; border-radius: 6px; text-decoration: none;',
      '  background: #f97316; color: #ffffff; font-size: 12px; font-weight: 600; white-space: nowrap;',
      '}',
      '#autos-demo-banner .adb-cta:hover { background: #ea580c; }',
      'body { padding-top: var(--demo-banner-h) !important; box-sizing: border-box; }',
      '.studio-shell, .studio-main { height: calc(100vh - var(--demo-banner-h)) !important; }',
      '.login-screen { min-height: calc(100vh - var(--demo-banner-h)) !important; }',
      '@media (max-width: 680px) { #autos-demo-banner .adb-text { display: none; } }',
    ].join('\n');
    document.head.appendChild(style);

    const banner = document.createElement('div');
    banner.id = 'autos-demo-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Chế độ demo tương tác');

    const left = document.createElement('div');
    left.className = 'adb-left';

    const pill = document.createElement('span');
    pill.className = 'adb-pill';
    pill.textContent = 'DEMO TƯƠNG TÁC';

    const text = document.createElement('span');
    text.className = 'adb-text';
    text.textContent = 'Dữ liệu giả lập trên trình duyệt · Thêm node, nối dây, lọc điều kiện & chạy thử tự do';

    left.append(pill, text);

    const cta = document.createElement('a');
    cta.className = 'adb-cta';
    cta.href = 'https://cybersma.org/?auth=register';
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
    cta.textContent = 'Triển khai miễn phí trên CyberSMA →';

    banner.append(left, cta);
    document.body.prepend(banner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectDemoBanner, { once: true });
  } else {
    injectDemoBanner();
  }

  // --- Pre-seeded state ---
  const t0 = nowSec();
  const demoSession = {
    authenticated: true,
    userId: 'demo-user',
    email: 'demo@cybersma.org',
    name: 'Demo Admin',
    workspaceId: 'ws_demo',
    workspaceSlug: 'demo',
    workspaceRole: 'owner',
    role: 'SUPER_ADMIN',
    canEdit: true,
  };

  const connSlackId = 'kS8pL2qR9vN4mX7z';
  const connTeleId = 'tG5hW1cB8yJ6fD3a';
  const connGeminiId = 'gM4nP7vC2xL9kQ5w';

  const connections = [
    {
      id: connSlackId,
      name: 'Slack #it-alerts',
      kind: 'slack',
      meta: {
        host: 'slack.com',
        authType: 'bot_token',
        defaultChannel: '#it-alerts',
        model: '',
        clientEmail: '',
        spreadsheetId: '',
        chatId: '',
        hasSigningSecret: true,
        hasSecret: true,
      },
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 6,
      updatedAt: t0 - 3600 * 5,
    },
    {
      id: connTeleId,
      name: 'Telegram Ops Bot',
      kind: 'telegram',
      meta: {
        host: 'api.telegram.org',
        authType: '',
        defaultChannel: '',
        model: '',
        clientEmail: '',
        spreadsheetId: '',
        chatId: '-1002389012345',
        hasSigningSecret: false,
        hasSecret: true,
      },
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 5,
      updatedAt: t0 - 3600 * 18,
    },
    {
      id: connGeminiId,
      name: 'Gemini AI (Tóm tắt sự cố)',
      kind: 'ai_gemini',
      meta: {
        host: 'generativelanguage.googleapis.com',
        authType: '',
        defaultChannel: '',
        model: 'gemini-2.0-flash',
        clientEmail: '',
        spreadsheetId: '',
        chatId: '',
        hasSigningSecret: false,
        hasSecret: true,
      },
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 3,
      updatedAt: t0 - 3600 * 9,
    },
  ];

  const variables = [
    {
      key: 'IT_ADMIN_EMAIL',
      value: 'it-admin@cybersma.org',
      description: 'Email nhận cảnh báo sự cố khẩn cấp',
      updatedBy: demoSession.email,
      updatedAt: t0 - 86400 * 4,
    },
    {
      key: 'DEFAULT_SLACK_CHANNEL',
      value: '#it-alerts',
      description: 'Kênh Slack mặc định cho đội vận hành IT',
      updatedBy: demoSession.email,
      updatedAt: t0 - 86400 * 4,
    },
    {
      key: 'COMPANY_NAME',
      value: 'CyberSMA Demo Corp',
      description: 'Tên doanh nghiệp hiển thị trong thông báo',
      updatedBy: demoSession.email,
      updatedAt: t0 - 86400 * 2,
    },
  ];

  const datastore = new Map([
    ['alert:vpn-down', { key: 'alert:vpn-down', value: '14:20 30/12/2026', expiresAt: t0 + 1600, updatedAt: t0 - 200 }],
    ['sync:last-run', { key: 'sync:last-run', value: { status: 'ok', synced: 24 }, expiresAt: null, updatedAt: t0 - 3600 }],
  ]);

  const storeId1 = 'dsT9kR2mN6pL4xQ8';
  const stores = [
    {
      id: storeId1,
      name: 'Nhật ký Slack Ticket',
      description: 'Ánh xạ mã ticket Desk với kênh và trạng thái gửi Slack.',
      columns: [
        { key: 'ticket_id', label: 'Mã ticket', type: 'text' },
        { key: 'channel', label: 'Kênh', type: 'text' },
        { key: 'status', label: 'Trạng thái', type: 'text' },
      ],
      records: [
        { key: 'DESK-1042', data: { ticket_id: 'DESK-1042', channel: '#it-alerts', status: 'sent' }, createdAt: t0 - 7200, updatedAt: t0 - 7200 },
        { key: 'DESK-1043', data: { ticket_id: 'DESK-1043', channel: '#helpdesk', status: 'pending' }, createdAt: t0 - 3600, updatedAt: t0 - 3600 },
        { key: 'DESK-1044', data: { ticket_id: 'DESK-1044', channel: '#it-alerts', status: 'resolved' }, createdAt: t0 - 900, updatedAt: t0 - 900 },
      ],
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 3,
      updatedAt: t0 - 900,
    },
  ];

  const flowId1 = 'wSPzUUJs605W7sdA';
  const flowId2 = 'mK9xQ2pL7vR4nB6c';
  const flowId3 = 'jH3fT8yW5zD1gC9e';

  let flowSeq = 4;
  const flows = [
    {
      id: flowId1,
      flowCode: 'AUT-0001',
      name: 'Phân loại sự cố: Khẩn cấp → Slack + Email | Thường → Ticket IT Asset',
      description: 'Router rẽ nhánh kiểu Make.com theo mức độ nghiêm trọng, có lọc điều kiện IN và nhánh Fallback.',
      enabled: true,
      triggerType: 'webhook',
      triggerConfig: {},
      hasWebhookToken: true,
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 190 },
        nodes: [
          { id: 'r1', type: 'router', name: 'Phân loại mức độ', ui: { x: 260, y: 190 }, onError: 'stop', config: {} },
          {
            id: 'sl1',
            type: 'chat_notify',
            name: 'Báo Slack #it-alerts',
            ui: { x: 500, y: 90 },
            onError: 'ignore',
            config: {
              connectionId: connSlackId,
              channel: 'slack',
              messageType: 'text',
              slackChannel: '{{vars.DEFAULT_SLACK_CHANNEL}}',
              severity: 'critical',
              title: '{{trigger.title}}',
              message: '{{trigger.message}}',
              linkUrl: '',
              linkLabel: 'Xem chi tiết',
              threadTs: '',
            },
          },
          {
            id: 'em1',
            type: 'send_email',
            name: 'Gửi Email IT Admin',
            ui: { x: 740, y: 90 },
            onError: 'stop',
            config: {
              to: '{{vars.IT_ADMIN_EMAIL}}',
              subject: '[KHẨN CẤP] {{trigger.title}}',
              text: 'Công ty: {{vars.COMPANY_NAME}}\nMức độ: {{trigger.severity}}\nNội dung: {{trigger.message}}',
            },
          },
          {
            id: 't1',
            type: 'it_asset_ticket',
            name: 'Tạo Ticket IT Asset',
            ui: { x: 500, y: 290 },
            onError: 'stop',
            config: {
              title: '[Autos] {{trigger.title}}',
              description: '{{trigger.message}}',
              template: 'STANDARD',
              category: 'OTHER',
              priority: 'MEDIUM',
              fullName: '{{trigger.fullName}}',
              email: '{{trigger.email}}',
            },
          },
        ],
        edges: [
          { id: 'ed1', source: 'trigger', target: 'r1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          {
            id: 'ed2',
            source: 'r1',
            target: 'sl1',
            label: 'Khẩn cấp',
            isFallback: false,
            isErrorRoute: false,
            disabled: false,
            filter: {
              logic: 'AND',
              groups: [[{ field: 'trigger.severity', operator: 'in', value: 'urgent,critical,high' }]],
            },
          },
          { id: 'ed3', source: 'sl1', target: 'em1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed4', source: 'r1', target: 't1', label: 'Fallback', isFallback: true, isErrorRoute: false, disabled: false, filter: null },
        ],
      },
      runCount: 42,
      lastRunAt: t0 - 180,
      lastStatus: 'success',
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 5,
      updatedAt: t0 - 180,
    },
    {
      id: flowId2,
      flowCode: 'AUT-0002',
      name: 'Chống spam cảnh báo bằng Data Store (TTL 30 phút)',
      description: 'Kiểm tra khóa trong kho KV/TTL trước khi gửi email để tránh lặp thông báo khi sự cố kéo dài.',
      enabled: true,
      triggerType: 'webhook',
      triggerConfig: {},
      hasWebhookToken: true,
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 180 },
        nodes: [
          { id: 'dt1', type: 'date_time', name: 'Giờ Việt Nam', ui: { x: 250, y: 180 }, onError: 'stop', config: { timezone: 'Asia/Ho_Chi_Minh' } },
          { id: 'ds1', type: 'datastore', name: 'Kiểm tra đã gửi', ui: { x: 460, y: 180 }, onError: 'stop', config: { operation: 'get', key: 'alert:{{trigger.title}}' } },
          { id: 'ds2', type: 'datastore', name: 'Đánh dấu 30 phút', ui: { x: 680, y: 180 }, onError: 'stop', config: { operation: 'set', key: 'alert:{{trigger.title}}', value: '{{nodes.dt1.data.viDateTime}}', ttlSeconds: 1800 } },
          { id: 'em2', type: 'send_email', name: 'Gửi Email cảnh báo', ui: { x: 900, y: 180 }, onError: 'stop', config: { to: '{{vars.IT_ADMIN_EMAIL}}', subject: '[Cảnh báo] {{trigger.title}}', text: 'Thời gian: {{nodes.dt1.data.viDateTime}}\n{{trigger.message}}' } },
        ],
        edges: [
          { id: 'ed21', source: 'trigger', target: 'dt1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed22', source: 'dt1', target: 'ds1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          {
            id: 'ed23',
            source: 'ds1',
            target: 'ds2',
            label: 'Chưa gửi',
            isFallback: false,
            isErrorRoute: false,
            disabled: false,
            filter: {
              logic: 'AND',
              groups: [[{ field: 'nodes.ds1.data.exists', operator: 'equals', value: 'false' }]],
            },
          },
          { id: 'ed24', source: 'ds2', target: 'em2', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
        ],
      },
      runCount: 19,
      lastRunAt: t0 - 1500,
      lastStatus: 'success',
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 4,
      updatedAt: t0 - 1500,
    },
    {
      id: flowId3,
      flowCode: 'AUT-0003',
      name: 'Desk Ticket mới → Tra IT Asset + Docs → Ghi chú nội bộ',
      description: 'Tự động đính kèm thiết bị nhân viên đang giữ và bài Docs gợi ý vào ghi chú nội bộ ticket Desk.',
      enabled: true,
      triggerType: 'desk.ticket.created',
      triggerConfig: {},
      hasWebhookToken: true,
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 190 },
        nodes: [
          { id: 'ia1', type: 'it_asset_lookup', name: 'Tra IT Asset', ui: { x: 260, y: 120 }, onError: 'ignore', config: { query: '{{trigger.requesterEmail}}' } },
          { id: 'dc1', type: 'docs_search', name: 'Tìm bài Docs', ui: { x: 260, y: 260 }, onError: 'ignore', config: { query: '{{trigger.title}}', includeInternal: true, limit: 3 } },
          {
            id: 'dk1',
            type: 'desk_action',
            name: 'Ghi chú nội bộ',
            ui: { x: 510, y: 190 },
            onError: 'stop',
            config: {
              action: 'add_comment',
              ticketCode: '{{trigger.ticketCode}}',
              isInternal: true,
              body: '🤖 Thiết bị: {{nodes.ia1.data.employee.department}} · Docs: {{nodes.dc1.data.top.title}}',
            },
          },
        ],
        edges: [
          { id: 'ed31', source: 'trigger', target: 'ia1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed32', source: 'ia1', target: 'dc1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed33', source: 'dc1', target: 'dk1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
        ],
      },
      runCount: 11,
      lastRunAt: t0 - 4200,
      lastStatus: 'success',
      createdBy: demoSession.email,
      createdAt: t0 - 86400 * 2,
      updatedAt: t0 - 4200,
    },
  ];

  const runs = [
    {
      id: 'rN7xP2kM9vQ4wL1c',
      flowId: flowId1,
      flowName: flows[0].name,
      triggerSource: 'webhook',
      status: 'success',
      durationMs: 284,
      stepsExecuted: 3,
      triggerPayload: {
        title: 'Mất kết nối VPN văn phòng HCM',
        severity: 'urgent',
        message: 'Gateway chính không phản hồi 3 phút liên tiếp.',
        fullName: 'Nguyễn Minh An',
        email: 'an.nguyen@cybersma.org',
      },
      stepsLog: [
        { nodeId: 'r1', index: 0, name: 'Phân loại mức độ', type: 'router', status: 'success', durationMs: 4, message: 'Đánh giá 2 nhánh điều kiện', data: { branches: 2, severity: 'urgent' } },
        { nodeId: 'sl1', index: 1, name: 'Báo Slack #it-alerts', type: 'chat_notify', status: 'success', durationMs: 142, message: 'Đã gửi giả lập tới #it-alerts', data: { ok: true, channel: '#it-alerts', provider: 'slack', ts: '1798681200.004100', demo: true } },
        { nodeId: 'em1', index: 2, name: 'Gửi Email IT Admin', type: 'send_email', status: 'success', durationMs: 138, message: 'Đã gửi email giả lập tới it-admin@cybersma.org', data: { sent: true, to: 'it-admin@cybersma.org', subject: '[KHẨN CẤP] Mất kết nối VPN văn phòng HCM', demo: true } },
      ],
      errorMessage: '',
      createdAt: t0 - 180,
    },
    {
      id: 'qB5mW8cV3yH6fK2t',
      flowId: flowId2,
      flowName: flows[1].name,
      triggerSource: 'test',
      status: 'success',
      durationMs: 196,
      stepsExecuted: 4,
      triggerPayload: {
        title: 'CPU server db-prod > 92%',
        severity: 'high',
        message: 'Tải cao kéo dài 5 phút trên cụm chính.',
      },
      stepsLog: [
        { nodeId: 'dt1', index: 0, name: 'Giờ Việt Nam', type: 'date_time', status: 'success', durationMs: 2, message: 'Lấy thời gian hiện tại (Asia/Ho_Chi_Minh)', data: { viDateTime: formatViNow(), timezone: 'Asia/Ho_Chi_Minh' } },
        { nodeId: 'ds1', index: 1, name: 'Kiểm tra đã gửi', type: 'datastore', status: 'success', durationMs: 9, message: 'Chưa tồn tại khóa', data: { key: 'alert:CPU server db-prod > 92%', exists: false, value: null } },
        { nodeId: 'ds2', index: 2, name: 'Đánh dấu 30 phút', type: 'datastore', status: 'success', durationMs: 11, message: 'Đã lưu khóa TTL 1800s', data: { key: 'alert:CPU server db-prod > 92%', saved: true, ttlSeconds: 1800 } },
        { nodeId: 'em2', index: 3, name: 'Gửi Email cảnh báo', type: 'send_email', status: 'success', durationMs: 174, message: 'Đã gửi email giả lập', data: { sent: true, to: 'it-admin@cybersma.org', demo: true } },
      ],
      errorMessage: '',
      createdAt: t0 - 1500,
    },
    {
      id: 'pD4jT9nR6zG2kX5v',
      flowId: flowId3,
      flowName: flows[2].name,
      triggerSource: 'desk.ticket.created',
      status: 'success',
      durationMs: 312,
      stepsExecuted: 3,
      triggerPayload: {
        ticketCode: 'DESK-1042',
        title: 'Không in được máy in tầng 3',
        requesterEmail: 'lan.tran@cybersma.org',
      },
      stepsLog: [
        { nodeId: 'ia1', index: 0, name: 'Tra IT Asset', type: 'it_asset_lookup', status: 'success', durationMs: 88, message: 'Tìm thấy hồ sơ nhân sự', data: { employee: { email: 'lan.tran@cybersma.org', department: 'Kế toán', status: 'active' }, assets: [{ code: 'LAP-0218', model: 'ThinkPad X1 Carbon' }] } },
        { nodeId: 'dc1', index: 1, name: 'Tìm bài Docs', type: 'docs_search', status: 'success', durationMs: 74, message: 'Tìm thấy 2 bài hướng dẫn', data: { count: 2, top: { title: 'Hướng dẫn cài driver máy in tầng 3', url: 'https://docs-demo.cybersma.org/may-in-tang-3' } } },
        { nodeId: 'dk1', index: 2, name: 'Ghi chú nội bộ', type: 'desk_action', status: 'success', durationMs: 150, message: 'Đã thêm ghi chú nội bộ giả lập vào DESK-1042', data: { ok: true, ticketCode: 'DESK-1042', isInternal: true, demo: true } },
      ],
      errorMessage: '',
      createdAt: t0 - 4200,
    },
  ];

  const templates = [
    {
      id: 'router-urgent-vs-normal',
      name: 'Router 2 nhánh: Khẩn cấp → Email + Slack | Thường → Ticket IT Asset',
      description: 'Mẫu chuẩn kiểu Make: dùng Router rẽ 2 nhánh theo mức độ ưu tiên, kèm nhánh Fallback tự động.',
      triggerType: 'webhook',
      graph: clone(flows[0].graph),
    },
    {
      id: 'dedup-datastore-datetime',
      name: 'Chống spam cảnh báo (Data Store + Ngày giờ VN)',
      description: 'Kiểm tra khóa trong Data Store (TTL 30 phút) để không gửi email trùng lặp khi có sự cố lặp lại.',
      triggerType: 'webhook',
      graph: clone(flows[1].graph),
    },
    {
      id: 'desk-ticket-enrich',
      name: 'Desk Ticket mới → Tra thiết bị IT Asset + Docs → Ghi chú nội bộ',
      description: 'Tự động đính kèm thiết bị/license nhân viên đang giữ và bài Docs gợi ý vào ghi chú nội bộ của ticket Desk.',
      triggerType: 'desk.ticket.created',
      graph: clone(flows[2].graph),
    },
    {
      id: 'iterator-aggregator-digest',
      name: 'Iterator + Aggregator: Gom danh sách gửi 1 Email tổng hợp',
      description: 'Tách mảng trigger.items, format từng dòng rồi gom thành 1 bản tin email duy nhất.',
      triggerType: 'webhook',
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 180 },
        nodes: [
          { id: 'it1', type: 'iterator', name: 'Lặp từng mục', ui: { x: 250, y: 180 }, onError: 'stop', config: { arrayField: 'trigger.items' } },
          { id: 'tr1', type: 'transform', name: 'Định dạng dòng', ui: { x: 460, y: 180 }, onError: 'stop', config: { output: { line: '• {{item}}' } } },
          { id: 'ag1', type: 'aggregator', name: 'Gom bản tin', ui: { x: 670, y: 180 }, onError: 'stop', config: { itemTemplate: '{{item.line}}', separator: '\n' } },
          { id: 'em1', type: 'send_email', name: 'Gửi tổng hợp', ui: { x: 880, y: 180 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Tổng hợp] {{trigger.title}}', text: '{{nodes.ag1.data.text}}' } },
        ],
        edges: [
          { id: 'ed1', source: 'trigger', target: 'it1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed2', source: 'it1', target: 'tr1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed3', source: 'tr1', target: 'ag1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed4', source: 'ag1', target: 'em1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
        ],
      },
    },
    {
      id: 'webhook-slack-discord',
      name: 'Webhook → Thông báo Slack / Discord',
      description: 'Nhận dữ liệu từ hệ thống ngoài qua Webhook và gửi ngay thông báo tới Slack hoặc Discord.',
      triggerType: 'webhook',
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 180 },
        nodes: [
          { id: 'tr1', type: 'transform', name: 'Chuẩn hóa tin nhắn', ui: { x: 260, y: 180 }, onError: 'stop', config: { output: { text: '🔔 [{{flow.name}}] {{trigger.title}} — {{trigger.message}}' } } },
          { id: 'sl1', type: 'chat_notify', name: 'Gửi Slack', ui: { x: 480, y: 180 }, onError: 'stop', config: { connectionId: connSlackId, channel: 'slack', messageType: 'text', slackChannel: '#it-alerts', severity: 'info', title: '{{trigger.title}}', message: '{{nodes.tr1.data.text}}' } },
        ],
        edges: [
          { id: 'ed1', source: 'trigger', target: 'tr1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed2', source: 'tr1', target: 'sl1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
        ],
      },
    },
    {
      id: 'forward-n8n',
      name: 'Chuyển tiếp sang n8n + Dự phòng lỗi (Error Route)',
      description: 'Gọi webhook n8n; nếu n8n mất kết nối sẽ tự chạy nhánh dự phòng gửi Email M365.',
      triggerType: 'webhook',
      graph: {
        version: 2,
        triggerUi: { x: 60, y: 180 },
        nodes: [
          { id: 'h1', type: 'http_request', name: 'Gọi webhook n8n', ui: { x: 270, y: 180 }, onError: 'stop', config: { method: 'POST', url: 'https://n8n.example.com/webhook/cybersma', body: { source: 'cybersma-autos', title: '{{trigger.title}}' } } },
          { id: 'em1', type: 'send_email', name: 'Dự phòng khi lỗi', ui: { x: 500, y: 270 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Lỗi n8n] {{trigger.title}}', text: 'Webhook n8n lỗi: {{error.message}}' } },
        ],
        edges: [
          { id: 'ed1', source: 'trigger', target: 'h1', label: '', isFallback: false, isErrorRoute: false, disabled: false, filter: null },
          { id: 'ed2', source: 'h1', target: 'em1', label: 'Khi lỗi', isFallback: false, isErrorRoute: true, disabled: false, filter: null },
        ],
      },
    },
  ];

  // --- Helpers to format API responses matching real backend ---
  function serializeFlow(f) {
    const graph = normalizeGraph(f.graph);
    return {
      id: f.id,
      flowCode: f.flowCode,
      name: f.name,
      description: f.description || '',
      enabled: Boolean(f.enabled),
      triggerType: f.triggerType || 'webhook',
      triggerConfig: clone(f.triggerConfig || {}),
      webhookUrl: `${ORIGIN}/wh/${encodeURIComponent(f.id)}`,
      hasWebhookToken: Boolean(f.hasWebhookToken),
      graph,
      steps: graph.nodes,
      runCount: Number(f.runCount || 0),
      lastRunAt: f.lastRunAt || null,
      lastStatus: f.lastStatus || null,
      createdBy: f.createdBy || demoSession.email,
      createdAt: f.createdAt || nowSec(),
      updatedAt: f.updatedAt || nowSec(),
    };
  }

  function serializeStore(s) {
    const usedByCount = flows.filter(f => JSON.stringify(f.graph || {}).includes(s.id)).length;
    return {
      id: s.id,
      name: s.name,
      description: s.description || '',
      columns: clone(s.columns || []),
      recordCount: (s.records || []).length,
      usedByCount,
      createdBy: s.createdBy || demoSession.email,
      createdAt: s.createdAt || nowSec(),
      updatedAt: s.updatedAt || nowSec(),
    };
  }

  function serializeConnection(c) {
    const usedByCount = flows.filter(f => JSON.stringify(f.graph || {}).includes(c.id)).length;
    return {
      id: c.id,
      name: c.name,
      kind: c.kind,
      meta: clone(c.meta || {}),
      usedByCount,
      createdBy: c.createdBy || demoSession.email,
      createdAt: c.createdAt || nowSec(),
      updatedAt: c.updatedAt || nowSec(),
    };
  }

  function getPath(ctx, expr) {
    const clean = String(expr || '').trim().replace(/^\{\{|\}\}$/g, '').trim();
    if (!clean) return undefined;
    const parts = clean.split('.');
    let cur = ctx;
    for (let i = 0; i < parts.length; i += 1) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function renderTpl(val, ctx) {
    if (typeof val === 'string') {
      return val.replace(/\{\{([^}]+)\}\}/g, (_, k) => {
        const v = getPath(ctx, k);
        if (v === undefined || v === null) return '';
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      });
    }
    if (Array.isArray(val)) return val.map(x => renderTpl(x, ctx));
    if (val && typeof val === 'object') {
      const out = {};
      Object.keys(val).forEach(k => { out[k] = renderTpl(val[k], ctx); });
      return out;
    }
    return val;
  }

  function evalCond(cond, ctx) {
    const field = String(cond?.field || '').trim();
    if (!field) return true;
    const rawActual = getPath(ctx, field);
    const actualStr = rawActual === undefined || rawActual === null ? '' : String(rawActual);
    const op = String(cond?.operator || 'equals').toLowerCase();
    const expected = cond?.value !== undefined && cond?.value !== null ? String(cond.value) : '';
    const aNum = Number(rawActual);
    const eNum = Number(expected);
    switch (op) {
      case 'equals':
      case 'eq': return actualStr.toLowerCase() === expected.toLowerCase();
      case 'not_equals':
      case 'neq': return actualStr.toLowerCase() !== expected.toLowerCase();
      case 'contains': return actualStr.toLowerCase().includes(expected.toLowerCase());
      case 'not_contains': return !actualStr.toLowerCase().includes(expected.toLowerCase());
      case 'starts_with': return actualStr.toLowerCase().startsWith(expected.toLowerCase());
      case 'ends_with': return actualStr.toLowerCase().endsWith(expected.toLowerCase());
      case 'gt': return Number.isFinite(aNum) && Number.isFinite(eNum) && aNum > eNum;
      case 'gte': return Number.isFinite(aNum) && Number.isFinite(eNum) && aNum >= eNum;
      case 'lt': return Number.isFinite(aNum) && Number.isFinite(eNum) && aNum < eNum;
      case 'lte': return Number.isFinite(aNum) && Number.isFinite(eNum) && aNum <= eNum;
      case 'exists': return rawActual !== undefined && rawActual !== null && actualStr !== '';
      case 'not_exists': return rawActual === undefined || rawActual === null || actualStr === '';
      case 'in': {
        const list = expected.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        return list.includes(actualStr.toLowerCase());
      }
      case 'regex': {
        try { return new RegExp(expected, 'i').test(actualStr); } catch { return false; }
      }
      default: return true;
    }
  }

  function evalEdgeFilter(filter, ctx) {
    if (!filter) return true;
    if (Array.isArray(filter.groups) && filter.groups.length > 0) {
      return filter.groups.some(grp => {
        if (!Array.isArray(grp) || grp.length === 0) return true;
        return grp.every(cond => evalCond(cond, ctx));
      });
    }
    if (filter.field) return evalCond(filter, ctx);
    return true;
  }

  function simulateNode(node, ctx) {
    const cfg = renderTpl(node.config || {}, ctx);
    const type = node.type || 'transform';
    switch (type) {
      case 'router':
        return { status: 'success', durationMs: 4, message: 'Đánh giá nhánh điều kiện Router', data: { ok: true, routed: true } };
      case 'filter': {
        const matched = evalEdgeFilter(cfg.filter || { field: cfg.field, operator: cfg.operator, value: cfg.value }, ctx);
        return matched
          ? { status: 'success', durationMs: 3, message: 'Điều kiện thỏa mãn', data: { matched: true } }
          : { status: 'skipped', durationMs: 3, message: 'Không thỏa điều kiện lọc', data: { matched: false } };
      }
      case 'transform': {
        const out = cfg.output && typeof cfg.output === 'object' ? cfg.output : { result: cfg };
        return { status: 'success', durationMs: 5, message: 'Biến đổi dữ liệu thành công', data: out };
      }
      case 'date_time':
        return {
          status: 'success',
          durationMs: 3,
          message: `Thời gian (${cfg.timezone || 'Asia/Ho_Chi_Minh'})`,
          data: {
            iso: new Date().toISOString(),
            unix: nowSec(),
            timezone: cfg.timezone || 'Asia/Ho_Chi_Minh',
            viDateTime: formatViNow(),
          },
        };
      case 'datastore': {
        const op = String(cfg.operation || 'get').toLowerCase();
        const k = String(cfg.key || 'demo-key');
        if (op === 'get') {
          const item = datastore.get(k);
          const valid = item && (!item.expiresAt || item.expiresAt > nowSec());
          return {
            status: 'success',
            durationMs: 8,
            message: valid ? `Tìm thấy khóa "${k}"` : `Chưa tồn tại khóa "${k}"`,
            data: { key: k, exists: Boolean(valid), value: valid ? item.value : null },
          };
        }
        if (op === 'set') {
          const ttl = Math.max(0, Number(cfg.ttlSeconds || 0));
          datastore.set(k, { key: k, value: cfg.value ?? '', expiresAt: ttl > 0 ? nowSec() + ttl : null, updatedAt: nowSec() });
          return { status: 'success', durationMs: 9, message: `Đã lưu khóa "${k}" (demo)`, data: { key: k, saved: true, ttlSeconds: ttl } };
        }
        if (op === 'delete') {
          datastore.delete(k);
          return { status: 'success', durationMs: 7, message: `Đã xóa khóa "${k}" (demo)`, data: { key: k, deleted: true } };
        }
        return { status: 'success', durationMs: 7, message: `Data Store ${op} (demo)`, data: { key: k, operation: op, ok: true } };
      }
      case 'chat_notify': {
        const provider = String(cfg.channel || 'slack').toLowerCase();
        const target = cfg.slackChannel || cfg.chatId || (provider === 'slack' ? '#it-alerts' : provider);
        return {
          status: 'success',
          durationMs: 128,
          message: `Đã gửi thông báo ${provider} giả lập tới ${target}`,
          data: { ok: true, provider, channel: target, title: cfg.title || '', message: cfg.message || '', ts: `${nowSec()}.004200`, demo: true },
        };
      }
      case 'slack_message':
        return {
          status: 'success',
          durationMs: 128,
          message: `Đã gửi tin nhắn Slack giả lập tới ${cfg.channel || '#it-alerts'}`,
          data: { ok: true, channel: cfg.channel || '#it-alerts', text: cfg.text || '', ts: `${nowSec()}.004200`, demo: true },
        };
      case 'telegram_message':
        return {
          status: 'success',
          durationMs: 112,
          message: 'Đã gửi tin nhắn Telegram giả lập',
          data: { ok: true, messageId: Math.floor(1000 + Math.random() * 9000), text: cfg.text || '', demo: true },
        };
      case 'teams_message':
        return {
          status: 'success',
          durationMs: 135,
          message: 'Đã gửi thông báo Teams giả lập',
          data: { ok: true, status: 202, demo: true },
        };
      case 'send_email':
        return {
          status: 'success',
          durationMs: 145,
          message: `Đã gửi email giả lập tới ${cfg.to || 'admin@company.com'}`,
          data: { sent: true, to: cfg.to || 'admin@company.com', subject: cfg.subject || '(Không tiêu đề)', demo: true },
        };
      case 'http_request':
        return {
          status: 'success',
          durationMs: 164,
          message: `Giả lập ${cfg.method || 'POST'} ${cfg.url || 'https://api.example.com'} → 200`,
          data: { ok: true, status: 200, url: cfg.url || '', body: { received: true, demo: true } },
        };
      case 'it_asset_ticket':
        return {
          status: 'success',
          durationMs: 96,
          message: 'Đã tạo Ticket IT Asset giả lập',
          data: { ticketCode: `ITA-${Math.floor(1000 + Math.random() * 9000)}`, title: cfg.title || '', priority: cfg.priority || 'MEDIUM', demo: true },
        };
      case 'it_asset_lookup':
        return {
          status: 'success',
          durationMs: 82,
          message: 'Tra cứu hồ sơ IT Asset giả lập',
          data: {
            employee: { email: cfg.query || 'an.nguyen@cybersma.org', department: 'Vận hành IT', status: 'active' },
            assets: [{ code: 'LAP-0142', model: 'MacBook Pro 14"' }],
            demo: true,
          },
        };
      case 'docs_search':
        return {
          status: 'success',
          durationMs: 68,
          message: 'Tìm thấy 2 bài Docs giả lập',
          data: {
            count: 2,
            top: { title: 'Quy trình xử lý sự cố mạng văn phòng', url: 'https://docs-demo.cybersma.org/xu-ly-su-co-mang' },
            items: [{ title: 'Quy trình xử lý sự cố mạng văn phòng' }, { title: 'Hướng dẫn kiểm tra VPN Gateway' }],
            demo: true,
          },
        };
      case 'desk_action':
        return {
          status: 'success',
          durationMs: 118,
          message: `Đã thực hiện ${cfg.action || 'add_comment'} giả lập`,
          data: { ok: true, ticketCode: cfg.ticketCode || 'DESK-1042', isInternal: Boolean(cfg.isInternal), demo: true },
        };
      case 'ai_prompt':
        return {
          status: 'success',
          durationMs: 320,
          message: 'Phản hồi AI giả lập (Gemini)',
          data: { text: 'Tóm tắt demo: Sự cố mức độ cao, khuyến nghị đội IT kiểm tra gateway VPN chính và chuyển sang backup.', model: cfg.model || 'gemini-2.0-flash', demo: true },
        };
      case 'google_sheets':
        return {
          status: 'success',
          durationMs: 140,
          message: `Giả lập ${cfg.operation || 'append'} dòng vào Google Sheets`,
          data: { ok: true, updatedRows: 1, demo: true },
        };
      case 'iterator': {
        const arr = getPath(ctx, cfg.arrayField || 'trigger.items');
        const items = Array.isArray(arr) ? arr : ['Mục mẫu 1', 'Mục mẫu 2', 'Mục mẫu 3'];
        return { status: 'success', durationMs: 5, message: `Tách ${items.length} mục`, data: { count: items.length, items } };
      }
      case 'aggregator':
        return {
          status: 'success',
          durationMs: 6,
          message: 'Đã gom kết quả thành 1 bản tin',
          data: { count: 3, text: '• Mục mẫu 1\n• Mục mẫu 2\n• Mục mẫu 3', demo: true },
        };
      case 'sleep':
        return { status: 'success', durationMs: 25, message: `Chờ giả lập ${cfg.seconds || 1}s`, data: { sleptSeconds: Number(cfg.seconds || 1), demo: true } };
      default:
        return {
          status: 'success',
          durationMs: 42,
          message: `Thực thi giả lập module ${type}`,
          data: { ok: true, type, config: cfg, demo: true },
        };
    }
  }

  function simulateFlowRun(flow, payload) {
    const graph = normalizeGraph(flow.graph);
    const nodeMap = new Map(graph.nodes.map(n => [n.id, n]));
    const outEdges = new Map();
    graph.edges.forEach(e => {
      if (!outEdges.has(e.source)) outEdges.set(e.source, []);
      outEdges.get(e.source).push(e);
    });

    const varsMap = {};
    variables.forEach(v => { varsMap[v.key] = v.value; });

    const ctx = {
      trigger: clone(payload || {}),
      flow: { id: flow.id, flowCode: flow.flowCode, name: flow.name },
      vars: varsMap,
      nodes: {},
    };

    const stepsLog = [];
    const visited = new Set();
    let totalMs = 0;

    function traverseFrom(sourceId, depth) {
      if (depth > 30) return;
      const edges = (outEdges.get(sourceId) || []).filter(e => !e.disabled && !e.isErrorRoute);
      const regular = edges.filter(e => !e.isFallback);
      const fallbacks = edges.filter(e => e.isFallback);
      let matchedAny = false;

      regular.forEach(edge => {
        if (evalEdgeFilter(edge.filter, ctx)) {
          matchedAny = true;
          runNode(edge.target, depth + 1);
        }
      });

      if (!matchedAny) {
        fallbacks.forEach(edge => runNode(edge.target, depth + 1));
      }
    }

    function runNode(nodeId, depth) {
      if (visited.has(nodeId) || depth > 30) return;
      const node = nodeMap.get(nodeId);
      if (!node) return;
      visited.add(nodeId);
      const outcome = simulateNode(node, ctx);
      totalMs += outcome.durationMs;
      ctx.nodes[node.id] = { status: outcome.status, data: outcome.data };
      stepsLog.push({
        nodeId: node.id,
        index: stepsLog.length,
        name: node.name || node.type,
        type: node.type,
        status: outcome.status,
        durationMs: outcome.durationMs,
        message: outcome.message,
        data: outcome.data,
      });
      if (outcome.status === 'skipped') return;
      traverseFrom(node.id, depth);
    }

    traverseFrom('trigger', 0);

    const anySkipped = stepsLog.some(s => s.status === 'skipped');
    const finalStatus = stepsLog.length === 0 || (anySkipped && stepsLog.every(s => s.status === 'skipped'))
      ? 'skipped'
      : 'success';
    const runId = genOpaqueId(16);
    const ts = nowSec();
    const run = {
      id: runId,
      flowId: flow.id,
      flowName: flow.name,
      triggerSource: 'test',
      status: finalStatus,
      durationMs: Math.max(12, totalMs),
      stepsExecuted: stepsLog.length,
      triggerPayload: clone(payload || {}),
      stepsLog,
      errorMessage: '',
      createdAt: ts,
    };
    runs.unshift(run);
    if (runs.length > 100) runs.length = 100;
    flow.runCount = Number(flow.runCount || 0) + 1;
    flow.lastRunAt = ts;
    flow.lastStatus = finalStatus;
    flow.updatedAt = ts;

    return {
      ok: true,
      runId,
      flowId: flow.id,
      status: finalStatus,
      durationMs: run.durationMs,
      stepsExecuted: stepsLog.length,
      errorMessage: '',
      stepsLog,
      webhookResponse: null,
    };
  }

  function jsonRes(body, status) {
    return new Response(JSON.stringify(body), {
      status: status || 200,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  async function readBody(input, init) {
    const raw = init && init.body !== undefined ? init.body : (input instanceof Request ? await input.clone().text() : null);
    if (!raw) return {};
    if (typeof raw === 'string') return safeParseJson(raw, {});
    return {};
  }

  const origFetch = window.fetch.bind(window);

  window.fetch = async function demoFetch(input, init) {
    const rawUrl = typeof input === 'string' ? input : (input instanceof Request ? input.url : String(input));
    let url;
    try { url = new URL(rawUrl, ORIGIN); } catch { return origFetch(input, init); }
    if (url.origin !== ORIGIN || !url.pathname.startsWith('/api/')) {
      return origFetch(input, init);
    }

    const method = String((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const path = url.pathname;

    // Auth
    if (path === '/api/auth/me' && method === 'GET') {
      return jsonRes(demoSession);
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      return jsonRes({ ok: true, demo: true });
    }
    if (path === '/api/health' && method === 'GET') {
      return jsonRes({ status: 'ok', product: 'autos', demo: true });
    }

    // Overview & Templates
    if (path === '/api/overview' && method === 'GET') {
      const ts = nowSec();
      const dayAgo = ts - 86400;
      const weekAgo = ts - 7 * 86400;
      const runs7d = runs.filter(r => r.createdAt >= weekAgo);
      const failed7d = runs7d.filter(r => r.status === 'failed').length;
      const avgDurationMs = runs7d.length > 0
        ? Math.round(runs7d.reduce((a, r) => a + Number(r.durationMs || 0), 0) / runs7d.length)
        : 0;
      return jsonRes({
        workspaceSlug: 'demo',
        limits: {
          maxActiveFlows: MAX_ACTIVE_FLOWS,
          maxRunsPerDay: MAX_RUNS_PER_DAY,
          maxAiCallsPerDay: MAX_AI_CALLS_PER_DAY,
          logRetentionDays: LOG_RETENTION_DAYS,
          maxDatastoreKeys: MAX_DATASTORE_KEYS,
          maxStores: MAX_STORES,
          maxVariables: MAX_VARIABLES,
          unlimited: false,
        },
        metrics: {
          activeFlows: flows.filter(f => f.enabled).length,
          totalFlows: flows.length,
          runsToday: runs.filter(r => r.createdAt >= dayAgo).length,
          connections: connections.length,
          variablesCount: variables.length,
          totalRuns7d: runs7d.length,
          failedRuns7d: failed7d,
          failureRate: runs7d.length > 0 ? Math.round((failed7d / runs7d.length) * 1000) / 10 : 0,
          avgDurationMs,
        },
      });
    }

    if (path === '/api/templates' && method === 'GET') {
      return jsonRes({ templates: clone(templates) });
    }

    // Flows
    if (path === '/api/flows' && method === 'GET') {
      return jsonRes({ flows: flows.map(serializeFlow) });
    }
    if (path === '/api/flows' && method === 'POST') {
      const body = await readBody(input, init);
      const name = String(body.name || '').trim().slice(0, 140);
      if (!name) return jsonRes({ error: 'Vui lòng nhập tên quy trình.' }, 400);
      const wantEnabled = Boolean(body.enabled);
      if (wantEnabled && flows.filter(f => f.enabled).length >= MAX_ACTIVE_FLOWS) {
        return jsonRes({ error: `Workspace đã đạt giới hạn ${MAX_ACTIVE_FLOWS} quy trình đang bật.` }, 409);
      }
      const ts = nowSec();
      const id = genOpaqueId(16);
      const flow = {
        id,
        flowCode: `AUT-${String(flowSeq++).padStart(4, '0')}`,
        name,
        description: String(body.description || '').trim().slice(0, 400),
        enabled: wantEnabled,
        triggerType: body.triggerType || 'webhook',
        triggerConfig: body.triggerConfig || {},
        hasWebhookToken: true,
        graph: normalizeGraph(body.graph || body.steps || []),
        runCount: 0,
        lastRunAt: null,
        lastStatus: null,
        createdBy: demoSession.email,
        createdAt: ts,
        updatedAt: ts,
      };
      flows.unshift(flow);
      return jsonRes({ ok: true, flow: serializeFlow(flow), webhookToken: `demo_${genOpaqueId(24)}` }, 201);
    }

    let m = /^\/api\/flows\/([^/]+)\/toggle$/.exec(path);
    if (m && method === 'POST') {
      const id = decodeURIComponent(m[1]);
      const flow = flows.find(f => f.id === id);
      if (!flow) return jsonRes({ error: 'Không tìm thấy quy trình.' }, 404);
      const body = await readBody(input, init);
      const next = body.enabled !== undefined ? Boolean(body.enabled) : !flow.enabled;
      if (next && flows.filter(f => f.enabled && f.id !== id).length >= MAX_ACTIVE_FLOWS) {
        return jsonRes({ error: `Workspace đã đạt giới hạn ${MAX_ACTIVE_FLOWS} quy trình đang bật.` }, 409);
      }
      flow.enabled = next;
      flow.updatedAt = nowSec();
      return jsonRes({ ok: true, id, enabled: next });
    }

    m = /^\/api\/flows\/([^/]+)\/rotate-webhook$/.exec(path);
    if (m && method === 'POST') {
      const id = decodeURIComponent(m[1]);
      const flow = flows.find(f => f.id === id);
      if (!flow) return jsonRes({ error: 'Không tìm thấy quy trình.' }, 404);
      return jsonRes({
        ok: true,
        id,
        webhookToken: `demo_${genOpaqueId(24)}`,
        webhookUrl: `${ORIGIN}/wh/${encodeURIComponent(id)}`,
      });
    }

    m = /^\/api\/flows\/([^/]+)\/test$/.exec(path);
    if (m && method === 'POST') {
      const id = decodeURIComponent(m[1]);
      const flow = flows.find(f => f.id === id);
      if (!flow) return jsonRes({ error: 'Không tìm thấy quy trình.' }, 404);
      const body = await readBody(input, init);
      const payload = body.payload && typeof body.payload === 'object' ? body.payload : {
        title: 'Mất kết nối VPN văn phòng HCM',
        severity: 'urgent',
        message: 'Gateway chính không phản hồi 3 phút',
        fullName: 'Nguyễn Minh An',
        email: 'an.nguyen@company.com',
        ticketCode: 'DESK-1042',
        requesterEmail: 'an.nguyen@company.com',
      };
      return jsonRes(simulateFlowRun(flow, payload));
    }

    m = /^\/api\/flows\/([^/]+)$/.exec(path);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const idx = flows.findIndex(f => f.id === id);
      if (idx < 0) return jsonRes({ error: 'Không tìm thấy quy trình.' }, 404);
      if (method === 'GET') return jsonRes({ flow: serializeFlow(flows[idx]) });
      if (method === 'PUT') {
        const body = await readBody(input, init);
        const f = flows[idx];
        const name = String(body.name ?? f.name).trim().slice(0, 140);
        if (!name) return jsonRes({ error: 'Tên quy trình không được để trống.' }, 400);
        f.name = name;
        f.description = String(body.description ?? f.description).trim().slice(0, 400);
        if (body.triggerType) f.triggerType = body.triggerType;
        if (body.triggerConfig) f.triggerConfig = clone(body.triggerConfig);
        if (body.graph && typeof body.graph === 'object') f.graph = normalizeGraph(body.graph);
        else if (body.steps !== undefined) f.graph = normalizeGraph(body.steps);
        f.updatedAt = nowSec();
        return jsonRes({ ok: true, flow: serializeFlow(f) });
      }
      if (method === 'DELETE') {
        flows.splice(idx, 1);
        for (let i = runs.length - 1; i >= 0; i -= 1) {
          if (runs[i].flowId === id) runs.splice(i, 1);
        }
        return jsonRes({ ok: true, deleted: true });
      }
    }

    // Runs
    if (path === '/api/runs' && method === 'GET') {
      const flowId = url.searchParams.get('flowId') || '';
      const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit') || 100)));
      const list = (flowId ? runs.filter(r => r.flowId === flowId) : runs).slice(0, limit);
      return jsonRes({ runs: clone(list) });
    }

    // KV Datastore
    if (path === '/api/datastore' && method === 'GET') {
      const ts = nowSec();
      const items = [];
      datastore.forEach(item => {
        if (!item.expiresAt || item.expiresAt > ts) items.push(clone(item));
      });
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      return jsonRes({ items, maxKeys: MAX_DATASTORE_KEYS });
    }
    m = /^\/api\/datastore\/([^/]+)$/.exec(path);
    if (m) {
      const key = decodeURIComponent(m[1]).trim();
      if (method === 'PUT') {
        const body = await readBody(input, init);
        const ttl = Math.max(0, Number(body.ttlSeconds || 0));
        const item = {
          key,
          value: body.value !== undefined ? body.value : '',
          expiresAt: ttl > 0 ? nowSec() + ttl : null,
          updatedAt: nowSec(),
        };
        datastore.set(key, item);
        return jsonRes({ ok: true, item: clone(item) });
      }
      if (method === 'DELETE') {
        datastore.delete(key);
        return jsonRes({ ok: true, deleted: true });
      }
    }

    // Structured Data Stores
    if (path === '/api/stores' && method === 'GET') {
      return jsonRes({ stores: stores.map(serializeStore), maxStores: MAX_STORES, maxRecordsPerStore: MAX_RECORDS_PER_STORE });
    }
    if (path === '/api/stores' && method === 'POST') {
      const body = await readBody(input, init);
      const name = String(body.name || '').trim().slice(0, 120);
      if (!name) return jsonRes({ error: 'Vui lòng nhập tên bảng dữ liệu.' }, 400);
      const ts = nowSec();
      const store = {
        id: genOpaqueId(16),
        name,
        description: String(body.description || '').trim().slice(0, 300),
        columns: Array.isArray(body.columns) ? clone(body.columns) : [],
        records: [],
        createdBy: demoSession.email,
        createdAt: ts,
        updatedAt: ts,
      };
      stores.unshift(store);
      return jsonRes({ ok: true, store: serializeStore(store) }, 201);
    }

    m = /^\/api\/stores\/([^/]+)\/records\/batch$/.exec(path);
    if (m && method === 'PUT') {
      const s = stores.find(x => x.id === decodeURIComponent(m[1]));
      if (!s) return jsonRes({ error: 'Không tìm thấy bảng dữ liệu.' }, 404);
      const body = await readBody(input, init);
      const ts = nowSec();
      const deletes = new Set(Array.isArray(body.deletes) ? body.deletes : []);
      if (deletes.size > 0) s.records = s.records.filter(r => !deletes.has(r.key));
      (Array.isArray(body.upserts) ? body.upserts : []).forEach(u => {
        const key = String(u.key || u.origKey || genOpaqueId(10)).trim();
        const matchKey = u.origKey || key;
        const found = s.records.find(r => r.key === matchKey);
        if (found) {
          found.key = key;
          found.data = clone(u.data || {});
          found.updatedAt = ts;
        } else {
          s.records.push({ key, data: clone(u.data || {}), createdAt: ts, updatedAt: ts });
        }
      });
      s.updatedAt = ts;
      return jsonRes({ ok: true, store: serializeStore(s), records: clone(s.records) });
    }

    m = /^\/api\/stores\/([^/]+)\/records\/([^/]+)$/.exec(path);
    if (m && method === 'DELETE') {
      const s = stores.find(x => x.id === decodeURIComponent(m[1]));
      if (!s) return jsonRes({ error: 'Không tìm thấy bảng dữ liệu.' }, 404);
      const key = decodeURIComponent(m[2]);
      s.records = s.records.filter(r => r.key !== key);
      s.updatedAt = nowSec();
      return jsonRes({ ok: true, deleted: 1 });
    }

    m = /^\/api\/stores\/([^/]+)\/records$/.exec(path);
    if (m) {
      const s = stores.find(x => x.id === decodeURIComponent(m[1]));
      if (!s) return jsonRes({ error: 'Không tìm thấy bảng dữ liệu.' }, 404);
      if (method === 'GET') {
        const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
        const recs = q
          ? s.records.filter(r => r.key.toLowerCase().includes(q) || JSON.stringify(r.data || {}).toLowerCase().includes(q))
          : s.records;
        return jsonRes({ ok: true, store: serializeStore(s), records: clone(recs) });
      }
      if (method === 'POST') {
        const body = await readBody(input, init);
        const key = String(body.key || genOpaqueId(10)).trim();
        const ts = nowSec();
        const existing = s.records.find(r => r.key === key);
        if (existing) {
          existing.data = clone(body.data || {});
          existing.updatedAt = ts;
          s.updatedAt = ts;
          return jsonRes({ ok: true, created: false, record: clone(existing) });
        }
        const rec = { key, data: clone(body.data || {}), createdAt: ts, updatedAt: ts };
        s.records.push(rec);
        s.updatedAt = ts;
        return jsonRes({ ok: true, created: true, record: clone(rec) }, 201);
      }
    }

    m = /^\/api\/stores\/([^/]+)$/.exec(path);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const idx = stores.findIndex(x => x.id === id);
      if (idx < 0) return jsonRes({ error: 'Không tìm thấy bảng dữ liệu.' }, 404);
      if (method === 'GET') return jsonRes({ store: serializeStore(stores[idx]) });
      if (method === 'PUT') {
        const body = await readBody(input, init);
        const s = stores[idx];
        if (body.name !== undefined) s.name = String(body.name).trim().slice(0, 120) || s.name;
        if (body.description !== undefined) s.description = String(body.description).trim().slice(0, 300);
        if (Array.isArray(body.columns)) s.columns = clone(body.columns);
        s.updatedAt = nowSec();
        return jsonRes({ ok: true, store: serializeStore(s) });
      }
      if (method === 'DELETE') {
        stores.splice(idx, 1);
        return jsonRes({ ok: true, deleted: true });
      }
    }

    // Variables
    if (path === '/api/variables' && method === 'GET') {
      return jsonRes({ variables: clone(variables), maxVariables: MAX_VARIABLES });
    }
    m = /^\/api\/variables\/([^/]+)$/.exec(path);
    if (m) {
      const key = decodeURIComponent(m[1]).trim();
      if (method === 'PUT') {
        const body = await readBody(input, init);
        const ts = nowSec();
        const existing = variables.find(v => v.key === key);
        const item = {
          key,
          value: String(body.value ?? ''),
          description: String(body.description || '').trim().slice(0, 240),
          updatedBy: demoSession.email,
          updatedAt: ts,
        };
        if (existing) Object.assign(existing, item);
        else variables.push(item);
        return jsonRes({ ok: true, variable: clone(item) });
      }
      if (method === 'DELETE') {
        const idx = variables.findIndex(v => v.key === key);
        if (idx >= 0) variables.splice(idx, 1);
        return jsonRes({ ok: true, deleted: true });
      }
    }

    // Connections
    if (path === '/api/connections' && method === 'GET') {
      return jsonRes({ connections: connections.map(serializeConnection) });
    }
    if (path === '/api/connections' && method === 'POST') {
      const body = await readBody(input, init);
      const name = String(body.name || '').trim().slice(0, 120);
      if (!name) return jsonRes({ error: 'Vui lòng nhập tên kết nối.' }, 400);
      const ts = nowSec();
      const kind = body.kind || 'http';
      let host = '';
      if (body.url) {
        try { host = new URL(body.url).hostname; } catch { host = ''; }
      }
      const conn = {
        id: genOpaqueId(16),
        name,
        kind,
        meta: {
          host,
          authType: body.authType || '',
          defaultChannel: body.defaultChannel || '',
          model: body.model || '',
          clientEmail: body.clientEmail || '',
          spreadsheetId: body.spreadsheetId || '',
          chatId: body.chatId || '',
          hasSigningSecret: Boolean(body.signingSecret),
          hasSecret: Boolean(body.bearerToken || body.apiKey || body.accessToken || body.privateKeyPem || body.signingSecret),
        },
        createdBy: demoSession.email,
        createdAt: ts,
        updatedAt: ts,
      };
      connections.unshift(conn);
      return jsonRes({ ok: true, connection: serializeConnection(conn) }, 201);
    }

    m = /^\/api\/connections\/([^/]+)\/test$/.exec(path);
    if (m && method === 'POST') {
      const conn = connections.find(c => c.id === decodeURIComponent(m[1]));
      if (!conn) return jsonRes({ error: 'Không tìm thấy kết nối.' }, 404);
      return jsonRes({ ok: true, message: `Kiểm tra kết nối "${conn.name}" thành công (dữ liệu giả lập demo).`, latencyMs: 64 });
    }

    m = /^\/api\/connections\/([^/]+)$/.exec(path);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const idx = connections.findIndex(c => c.id === id);
      if (idx < 0) return jsonRes({ error: 'Không tìm thấy kết nối.' }, 404);
      if (method === 'PUT') {
        const body = await readBody(input, init);
        const c = connections[idx];
        if (body.name) c.name = String(body.name).trim().slice(0, 120);
        if (body.defaultChannel !== undefined) c.meta.defaultChannel = String(body.defaultChannel).trim();
        if (body.model !== undefined) c.meta.model = String(body.model).trim();
        c.updatedAt = nowSec();
        return jsonRes({ ok: true, connection: serializeConnection(c) });
      }
      if (method === 'DELETE') {
        connections.splice(idx, 1);
        return jsonRes({ ok: true, deleted: true });
      }
    }

    return jsonRes({ error: `Demo mock chưa hỗ trợ endpoint: ${method} ${path}` }, 404);
  };
})();
