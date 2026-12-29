// 12 built-in 1-click Vietnamese v2 graph workflow templates (Make.com style) for CyberSMA Autos v0.3.0.

export const AUTOS_TEMPLATES = [
  {
    id: 'router-urgent-vs-normal',
    name: 'Router 2 nhánh: Khẩn cấp → Email + Slack | Thường → Ticket IT Asset',
    description: 'Mẫu chuẩn kiểu Make: dùng Router rẽ 2 nhánh theo mức độ ưu tiên, kèm nhánh Fallback tự động.',
    triggerType: 'webhook',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'r1', type: 'router', name: 'Phân loại mức độ', ui: { x: 250, y: 190 }, onError: 'stop', config: {} },
        { id: 'e1', type: 'send_email', name: 'Báo Email sếp', ui: { x: 470, y: 90 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[KHẨN CẤP] {{trigger.title}}', text: 'Mức độ: {{trigger.severity}}\n{{trigger.message}}' } },
        { id: 'h1', type: 'http_request', name: 'Bắn Slack kênh IT', ui: { x: 680, y: 90 }, onError: 'ignore', config: { method: 'POST', url: 'https://hooks.slack.com/services/THAY_URL_CUA_BAN', body: { text: '🚨 [{{trigger.severity}}] {{trigger.title}} — {{trigger.message}}' } } },
        { id: 't1', type: 'it_asset_ticket', name: 'Tạo Ticket IT Asset', ui: { x: 470, y: 290 }, onError: 'stop', config: { title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', template: 'STANDARD', category: 'OTHER', priority: 'MEDIUM', fullName: '{{trigger.fullName}}', email: '{{trigger.email}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'r1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'r1', target: 'e1', label: 'Khẩn cấp', isFallback: false, isErrorRoute: false, filter: { field: 'trigger.severity', operator: 'in', value: 'urgent,critical,high' } },
        { id: 'ed3', source: 'e1', target: 'h1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed4', source: 'r1', target: 't1', label: 'Fallback', isFallback: true, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'dedup-datastore-datetime',
    name: 'Chống spam cảnh báo (Data Store + Ngày giờ VN)',
    description: 'Kiểm tra khóa trong Data Store (TTL 30 phút) để không gửi email trùng lặp khi có sự cố lặp lại.',
    triggerType: 'webhook',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 180 },
      nodes: [
        { id: 'dt1', type: 'date_time', name: 'Giờ Việt Nam', ui: { x: 250, y: 180 }, onError: 'stop', config: { timezone: 'Asia/Ho_Chi_Minh' } },
        { id: 'ds1', type: 'datastore', name: 'Kiểm tra đã gửi', ui: { x: 450, y: 180 }, onError: 'stop', config: { operation: 'get', key: 'alert:{{trigger.title}}' } },
        { id: 'ds2', type: 'datastore', name: 'Đánh dấu 30 phút', ui: { x: 660, y: 180 }, onError: 'stop', config: { operation: 'set', key: 'alert:{{trigger.title}}', value: '{{nodes.dt1.data.viDateTime}}', ttlSeconds: 1800 } },
        { id: 'em1', type: 'send_email', name: 'Gửi Email cảnh báo', ui: { x: 860, y: 180 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Cảnh báo] {{trigger.title}}', text: 'Thời gian: {{nodes.dt1.data.viDateTime}}\nNội dung: {{trigger.message}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'dt1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'dt1', target: 'ds1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed3', source: 'ds1', target: 'ds2', label: 'Chưa gửi', isFallback: false, isErrorRoute: false, filter: { field: 'nodes.ds1.data.exists', operator: 'equals', value: 'false' } },
        { id: 'ed4', source: 'ds2', target: 'em1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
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
        { id: 'tr1', type: 'transform', name: 'Định dạng dòng', ui: { x: 450, y: 180 }, onError: 'stop', config: { output: { line: '• {{item}}' } } },
        { id: 'ag1', type: 'aggregator', name: 'Gom bản tin', ui: { x: 650, y: 180 }, onError: 'stop', config: { itemTemplate: '{{item.line}}', separator: '\n' } },
        { id: 'em1', type: 'send_email', name: 'Gửi tổng hợp', ui: { x: 850, y: 180 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Tổng hợp] {{trigger.title}}', text: 'Danh sách ({{nodes.ag1.data.count}} mục):\n\n{{nodes.ag1.data.text}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'it1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'it1', target: 'tr1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed3', source: 'tr1', target: 'ag1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed4', source: 'ag1', target: 'em1', label: '', isFallback: false, isErrorRoute: false, filter: null },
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
        { id: 'h1', type: 'http_request', name: 'Gửi Slack / Discord', ui: { x: 470, y: 180 }, onError: 'stop', config: { method: 'POST', url: 'https://hooks.slack.com/services/THAY_URL_CUA_BAN', body: { text: '{{nodes.tr1.data.text}}' } } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'tr1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'tr1', target: 'h1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'webhook-m365-email',
    name: 'Webhook → Gửi Email Microsoft 365',
    description: 'Gửi email thông báo qua Microsoft Graph API dùng chung của CyberSMA.',
    triggerType: 'webhook',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 180 },
      nodes: [
        { id: 'em1', type: 'send_email', name: 'Gửi Email M365', ui: { x: 280, y: 180 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Autos] {{trigger.title}}', text: 'Sự kiện từ {{flow.name}}:\n\n{{trigger.message}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'em1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'webhook-it-asset-ticket',
    name: 'Webhook → Tạo Ticket IT Asset',
    description: 'Chuyển tiếp yêu cầu bên ngoài thành Ticket xử lý kèm checklist trên IT Asset.',
    triggerType: 'webhook',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 180 },
      nodes: [
        { id: 't1', type: 'it_asset_ticket', name: 'Tạo Ticket IT Asset', ui: { x: 280, y: 180 }, onError: 'stop', config: { title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', template: 'STANDARD', category: 'OTHER', priority: 'HIGH', fullName: '{{trigger.fullName}}', email: '{{trigger.email}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 't1', label: '', isFallback: false, isErrorRoute: false, filter: null },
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
        { id: 'h1', type: 'http_request', name: 'Gọi webhook n8n', ui: { x: 270, y: 180 }, onError: 'stop', config: { method: 'POST', url: 'https://n8n.example.com/webhook/cybersma', body: { source: 'cybersma-autos', title: '{{trigger.title}}', message: '{{trigger.message}}' } } },
        { id: 'em1', type: 'send_email', name: 'Dự phòng khi lỗi', ui: { x: 490, y: 270 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Lỗi n8n] {{trigger.title}}', text: 'Webhook n8n lỗi: {{error.message}}\n\n{{trigger.message}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'h1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'h1', target: 'em1', label: 'Khi lỗi', isFallback: false, isErrorRoute: true, filter: null },
      ],
    },
  },
  {
    id: 'desk-ticket-enrich',
    name: 'Desk Ticket mới → Tra thiết bị IT Asset + Docs → Ghi chú nội bộ',
    description: 'Tự động đính kèm thiết bị/license nhân viên đang giữ và bài Docs gợi ý vào ghi chú nội bộ của ticket Desk.',
    triggerType: 'desk.ticket.created',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'ia1', type: 'it_asset_lookup', name: 'Tra IT Asset', ui: { x: 250, y: 120 }, onError: 'ignore', config: { query: '{{trigger.requesterEmail}}' } },
        { id: 'dc1', type: 'docs_search', name: 'Tìm bài Docs', ui: { x: 250, y: 260 }, onError: 'ignore', config: { query: '{{trigger.title}}', includeInternal: true, limit: 3 } },
        { id: 'dk1', type: 'desk_action', name: 'Ghi chú nội bộ', ui: { x: 480, y: 190 }, onError: 'stop', config: { action: 'add_comment', ticketCode: '{{trigger.ticketCode}}', isInternal: true, body: '🤖 Hồ sơ IT Asset: {{nodes.ia1.data.employee.department}} | Trạng thái: {{nodes.ia1.data.employee.status}}\n📚 Bài Docs gợi ý: {{nodes.dc1.data.top.title}} ({{nodes.dc1.data.top.url}})' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'ia1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'ia1', target: 'dc1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed3', source: 'dc1', target: 'dk1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'pulse-down-desk-chat',
    name: 'Pulse Monitor Down → Tạo Ticket Desk + Cảnh báo Chat',
    description: 'Khi website/dịch vụ trên Pulse bị sập, tự mở ticket khẩn cấp trên Desk và bắn cảnh báo Teams/Slack/Telegram.',
    triggerType: 'pulse.monitor.down',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'dk1', type: 'desk_action', name: 'Mở Ticket Desk', ui: { x: 260, y: 190 }, onError: 'stop', config: { action: 'create_ticket', title: '[DOWN] {{trigger.siteName}}', description: 'URL: {{trigger.url}}\nChi tiết: {{trigger.detail}}', category: 'network', priority: 'urgent' } },
        { id: 'ch1', type: 'chat_notify', name: 'Cảnh báo Chat', ui: { x: 480, y: 190 }, onError: 'stop', config: { channel: 'teams', severity: 'critical', title: 'Dịch vụ sập: {{trigger.siteName}}', message: '{{trigger.url}} — {{trigger.detail}}\nTicket Desk: {{nodes.dk1.data.ticket.ticketCode}}', linkUrl: '{{trigger.url}}', linkLabel: 'Kiểm tra dịch vụ' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'dk1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'dk1', target: 'ch1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'daily-desk-digest-email',
    name: 'Lịch 8h sáng → Tổng hợp Ticket Desk → Bảng HTML → Email M365',
    description: 'Chạy mỗi ngày lúc 08:00 giờ VN, lấy danh sách ticket đang mở, dựng bảng HTML đẹp và gửi email báo cáo.',
    triggerType: 'schedule',
    triggerConfig: { mode: 'daily_at', time: '08:00', timezone: 'Asia/Ho_Chi_Minh' },
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'dk1', type: 'desk_action', name: 'Lấy ticket mở', ui: { x: 250, y: 190 }, onError: 'stop', config: { action: 'list_tickets', status: 'open', limit: 30 } },
        { id: 'fm1', type: 'data_format', name: 'Dựng bảng HTML', ui: { x: 460, y: 190 }, onError: 'stop', config: { operation: 'html_table', sourceField: 'nodes.dk1.data.tickets', columns: 'ticketCode,title,priority,requesterName' } },
        { id: 'em1', type: 'send_email', name: 'Gửi Email báo cáo', ui: { x: 680, y: 190 }, onError: 'stop', config: { to: 'admin@company.com', subject: '[Desk 8h] {{nodes.dk1.data.count}} ticket đang mở', text: 'Có {{nodes.dk1.data.count}} ticket đang chờ xử lý.', html: '<h3>Báo cáo CyberSMA Desk ({{nodes.dk1.data.count}} ticket)</h3>{{nodes.fm1.data.html}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'dk1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'dk1', target: 'fm1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed3', source: 'fm1', target: 'em1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'rss-security-ai-chat',
    name: 'Lịch 30 phút → RSS bảo mật (chống trùng) → AI tóm tắt → Chat',
    description: 'Quét tin RSS bảo mật mỗi 30 phút, chỉ xử lý tin mới qua Data Store, tóm tắt tiếng Việt bằng Workers AI miễn phí.',
    triggerType: 'schedule',
    triggerConfig: { mode: 'every_30m', timezone: 'Asia/Ho_Chi_Minh' },
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'rs1', type: 'rss_reader', name: 'Đọc RSS mới', ui: { x: 250, y: 190 }, onError: 'stop', config: { url: 'https://www.cloudflarestatus.com/history.rss', limit: 5, dedup: true } },
        { id: 'ai1', type: 'ai_node', name: 'AI tóm tắt', ui: { x: 470, y: 190 }, onError: 'ignore', config: { provider: 'workers_ai', task: 'summarize', input: '{{nodes.rs1.data.newItems}}' } },
        { id: 'ch1', type: 'chat_notify', name: 'Báo nhóm IT', ui: { x: 690, y: 190 }, onError: 'stop', config: { channel: 'slack', severity: 'info', title: 'Cập nhật RSS ({{nodes.rs1.data.newCount}} tin mới)', message: '{{nodes.ai1.data.text}}' } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'rs1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'rs1', target: 'ai1', label: 'Có tin mới', isFallback: false, isErrorRoute: false, filter: { field: 'nodes.rs1.data.newCount', operator: 'gt', value: '0' } },
        { id: 'ed3', source: 'ai1', target: 'ch1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
  {
    id: 'webhook-hmac-sheets-reply',
    name: 'Webhook → Xác thực HMAC → Ghi Google Sheets → Trả JSON',
    description: 'Biến Autos thành mini-API bảo mật: kiểm tra chữ ký webhook, ghi dòng vào Google Sheets và trả JSON tùy biến.',
    triggerType: 'webhook',
    graph: {
      version: 2,
      triggerUi: { x: 60, y: 190 },
      nodes: [
        { id: 'cr1', type: 'crypto_util', name: 'Verify HMAC', ui: { x: 250, y: 190 }, onError: 'stop', config: { operation: 'hmac_verify', input: '{{trigger.message}}', signature: '{{trigger.signature}}', secret: 'THAY_SECRET_CUA_BAN', failOnMismatch: true } },
        { id: 'gs1', type: 'google_sheets', name: 'Ghi Sheets', ui: { x: 460, y: 190 }, onError: 'stop', config: { operation: 'append_row', range: 'Sheet1!A:D', values: ['{{trigger.title}}', '{{trigger.message}}', '{{trigger.email}}', 'OK'] } },
        { id: 'wr1', type: 'webhook_response', name: 'Trả JSON', ui: { x: 680, y: 190 }, onError: 'stop', config: { statusCode: 201, body: { ok: true, range: '{{nodes.gs1.data.updatedRange}}' } } },
      ],
      edges: [
        { id: 'ed1', source: 'trigger', target: 'cr1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed2', source: 'cr1', target: 'gs1', label: '', isFallback: false, isErrorRoute: false, filter: null },
        { id: 'ed3', source: 'gs1', target: 'wr1', label: '', isFallback: false, isErrorRoute: false, filter: null },
      ],
    },
  },
];
