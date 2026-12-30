// CyberSMA Autos v0.4 — 99% Make.com Studio UI & App Categorization, 1% CyberSMA Orange (#f38020).
// Strictly XSS-safe: zero innerHTML — all DOM & SVG icons are built with createElement / createElementNS / textContent.

const SVG_NS = 'http://www.w3.org/2000/svg';
const BUBBLE_CENTER_X = 56;
const BUBBLE_CENTER_Y = 37;
const STAR_STORAGE_KEY = 'cybersma_autos_starred_apps_v1';

// Minimalist Lucide-style vector paths (24x24 viewBox)
const ICON_PATHS = {
  scenarios: ['M5 7h4', 'M15 17h4', 'M9 7c4 0 2 10 6 10', 'M3 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M17 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0'],
  templates: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  connections: ['M12 22v-5', 'M9 8V2', 'M15 8V2', 'M18 8v5a6 6 0 0 1-12 0V8z'],
  webhooks: ['M12 3a3 3 0 1 0 2.8 4', 'M6 15a3 3 0 1 0 2.5 4.6', 'M18 15a3 3 0 1 0 -1.5 5.6', 'M12 6v6l-4 3', 'M12 12l4 3'],
  datastore: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z', 'M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'],
  runs: ['M12 8v4l3 2', 'M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  overview: ['M3 13h8V3H3z', 'M13 21h8v-6h-8z', 'M13 11h8V3h-8z', 'M3 21h8v-6H3z'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  back: ['M19 12H5', 'M12 19l-7-7 7-7'],
  settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
  copy: ['M9 9h10v10H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
  play: ['M6 4l14 8-14 8V4z'],
  pause: ['M6 4h4v16H6z', 'M14 4h4v16h-4z'],
  save: ['M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z', 'M17 21v-8H7v8', 'M7 3v5h8'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  close: ['M18 6L6 18', 'M6 6l12 12'],
  braces: ['M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1', 'M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1'],
  grid: ['M5 5h2v2H5z', 'M11 5h2v2h-2z', 'M17 5h2v2h-2z', 'M5 11h2v2H5z', 'M11 11h2v2h-2z', 'M17 11h2v2h-2z', 'M5 17h2v2H5z', 'M11 17h2v2h-2z', 'M17 17h2v2h-2z'],
  clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 6v6l4 2'],
  bolt: ['M13 2L3 14h8l-1 8 10-12h-8l1-8z'],
  star: ['M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z'],
  sparkles: ['M12 3l1.8 4.8L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.7z', 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'],
  router: ['M4 12h6', 'M10 12l6-6h4', 'M10 12l6 6h4', 'M18 4l2 2-2 2', 'M18 16l2 2-2 2'],
  sheets: ['M4 3h16v18H4z', 'M4 9h16', 'M4 15h16', 'M10 3v18'],
  laptop: ['M4 6h16v10H4z', 'M2 19h20'],
  headset: ['M4 13a8 8 0 0 1 16 0', 'M4 13v4a2 2 0 0 0 2 2h1v-6H4z', 'M20 13v4a2 2 0 0 1-2 2h-1v-6h3z'],
  book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  mail: ['M4 4h16v16H4z', 'M4 6l8 7 8-7'],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  wrench: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'],
  globe: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M2 12h20', 'M12 2a15 15 0 0 1 0 20', 'M12 2a15 15 0 0 0 0 20'],
  text: ['M4 6h16', 'M4 12h10', 'M4 18h14'],
  rss: ['M4 11a9 9 0 0 1 9 9', 'M4 4a16 16 0 0 1 16 16', 'M5 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
  building: ['M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16', 'M9 21v-4h6v4', 'M8 7h2', 'M14 7h2', 'M8 11h2', 'M14 11h2'],
  filter: ['M3 4h18l-7 8v6l-4 2v-8L3 4z'],
};

function makeIcon(name, size = 18) {
  const paths = ICON_PATHS[name] || ICON_PATHS.bolt;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  paths.forEach(d => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  });
  return svg;
}

// Make.com-style 15 Categorized Apps -> 46 presets mapping onto the 24 engine node types
const PICKER_CATEGORIES = [
  { id: 'starred', label: 'Đã ghim', icon: 'star' },
  { id: 'all', label: 'Tất cả ứng dụng', icon: 'templates' },
  { id: 'ai', label: 'AI của CyberSMA', icon: 'sparkles' },
  { id: 'popular', label: 'Phổ biến nhất', icon: 'bolt' },
  { id: 'cybersma', label: 'Hệ sinh thái CyberSMA', icon: 'building' },
  { id: 'builtin', label: 'Công cụ tích hợp', icon: 'wrench' },
  { id: 'external', label: 'Ứng dụng & Web', icon: 'globe' },
];

const APP_CATALOG = [
  {
    id: 'flow_control', name: 'Flow Control', color: '#16a34a', icon: 'router',
    desc: 'Router rẽ nhánh, Iterator tách mảng, Aggregator gom & Bộ lọc.',
    cats: ['popular', 'builtin'],
    modules: [
      { type: 'router', name: 'Router (Rẽ nhánh)', kind: 'FLOW', desc: 'Chia luồng thành nhiều nhánh kèm Filter & Fallback.', config: {} },
      { type: 'iterator', name: 'Iterator (Tách mảng)', kind: 'FLOW', desc: 'Lặp qua từng phần tử trong mảng dữ liệu (tối đa 50).', config: { arrayField: 'trigger.items', separator: ',' } },
      { type: 'aggregator', name: 'Aggregator (Gom)', kind: 'FLOW', desc: 'Gom kết quả từ Iterator thành 1 chuỗi tổng hợp.', config: { itemTemplate: '• {{item}}', separator: '\n' } },
      { type: 'filter', name: 'Bộ lọc (Filter)', kind: 'FLOW', desc: 'Dừng nhánh ngay nếu không thỏa điều kiện.', config: { field: 'trigger.severity', operator: 'equals', value: 'high' } },
    ],
  },
  {
    id: 'google_sheets', name: 'Google Sheets', color: '#0f9d58', icon: 'sheets',
    desc: 'Thêm dòng, đọc và tra cứu bảng tính qua Service Account.',
    cats: ['popular', 'external'],
    modules: [
      { type: 'google_sheets', name: 'Thêm dòng mới (Append Row)', kind: 'ACTION', desc: 'Ghi thêm 1 dòng vào cuối bảng tính.', config: { operation: 'append_row', connectionId: '', spreadsheetId: '', range: 'Sheet1!A:D', values: ['{{trigger.title}}', '{{trigger.message}}'] } },
      { type: 'google_sheets', name: 'Đọc các dòng (Read Rows)', kind: 'SEARCH', desc: 'Đọc tối đa 100 dòng từ vùng chọn.', config: { operation: 'read_rows', connectionId: '', spreadsheetId: '', range: 'Sheet1!A:D' } },
      { type: 'google_sheets', name: 'Tra cứu 1 dòng (Lookup Row)', kind: 'SEARCH', desc: 'Tìm dòng đầu tiên khớp giá trị cột.', config: { operation: 'lookup_row', connectionId: '', spreadsheetId: '', range: 'Sheet1!A:D', matchColumn: '', matchValue: '{{trigger.email}}' } },
    ],
  },
  {
    id: 'it_asset', name: 'CyberSMA IT Asset', color: '#0d9488', icon: 'laptop',
    desc: 'Tra cứu hồ sơ nhân viên, thiết bị & tạo Ticket IT Asset.',
    cats: ['popular', 'cybersma'],
    modules: [
      { type: 'it_asset_lookup', name: 'Tra cứu nhân viên & thiết bị', kind: 'SEARCH', desc: 'Lấy phòng ban, trạng thái ACTIVE, laptop & license.', config: { query: '{{trigger.requesterEmail}}' } },
      { type: 'it_asset_ticket', name: 'Tạo Ticket IT Asset', kind: 'ACTION', desc: 'Tạo ticket kèm checklist trên hệ thống IT Asset.', config: { title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', template: 'STANDARD', category: 'OTHER', priority: 'MEDIUM', fullName: '{{trigger.fullName}}', email: '{{trigger.email}}' } },
    ],
  },
  {
    id: 'desk', name: 'CyberSMA Desk', color: '#ea580c', icon: 'headset',
    desc: 'Tạo ticket, ghi chú nội bộ, cập nhật & liệt kê ticket Desk.',
    cats: ['popular', 'cybersma'],
    modules: [
      { type: 'desk_action', name: 'Tạo Ticket Desk', kind: 'ACTION', desc: 'Mở ticket hỗ trợ mới trên CyberSMA Desk.', config: { action: 'create_ticket', title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', priority: 'medium', category: 'support' } },
      { type: 'desk_action', name: 'Thêm ghi chú nội bộ', kind: 'ACTION', desc: 'Gắn ghi chú IT hoặc bình luận vào ticket Desk.', config: { action: 'add_comment', ticketCode: '{{trigger.ticketCode}}', body: '{{trigger.message}}', isInternal: true } },
      { type: 'desk_action', name: 'Cập nhật Ticket', kind: 'ACTION', desc: 'Đổi trạng thái, ưu tiên hoặc người phụ trách.', config: { action: 'update_ticket', ticketCode: '{{trigger.ticketCode}}', status: 'in_progress', assigneeName: '' } },
      { type: 'desk_action', name: 'Lấy danh sách Ticket', kind: 'SEARCH', desc: 'Truy vấn ticket đang mở hoặc trễ SLA.', config: { action: 'list_tickets', status: 'open', limit: 20 } },
    ],
  },
  {
    id: 'docs', name: 'CyberSMA Docs', color: '#0891b2', icon: 'book',
    desc: 'Tìm kiếm bài hướng dẫn nhanh trong Knowledge Base.',
    cats: ['cybersma'],
    modules: [
      { type: 'docs_search', name: 'Tìm bài hướng dẫn (KB Search)', kind: 'SEARCH', desc: 'Trả về tiêu đề & link bài viết khớp từ khóa.', config: { query: '{{trigger.title}}', includeInternal: true, limit: 5 } },
    ],
  },
  {
    id: 'mail_m365', name: 'Email Microsoft 365', color: '#0284c7', icon: 'mail',
    desc: 'Gửi email thông báo & báo cáo bảng HTML qua M365 dùng chung.',
    cats: ['popular', 'cybersma'],
    modules: [
      { type: 'send_email', name: 'Gửi Email M365', kind: 'ACTION', desc: 'Gửi plain text hoặc báo cáo HTML tới hộp thư bất kỳ.', config: { to: 'admin@company.com', subject: '[Autos] {{trigger.title}}', text: '{{trigger.message}}', html: '' } },
    ],
  },
  {
    id: 'ai', name: 'AI (Workers / Gemini / OpenAI)', color: '#db2777', icon: 'sparkles',
    desc: 'Workers AI miễn phí 50 lượt/ngày hoặc gắn key BYOK.',
    cats: ['ai', 'popular'],
    modules: [
      { type: 'ai_node', name: 'Tóm tắt tiếng Việt', kind: 'AI', desc: 'Tóm tắt 3–5 ý chính từ văn bản, email hoặc tin RSS.', config: { provider: 'workers_ai', task: 'summarize', input: '{{trigger.message}}' } },
      { type: 'ai_node', name: 'Phân loại Ticket (JSON)', kind: 'AI', desc: 'Trả về JSON category, priority & lý do ngắn.', config: { provider: 'workers_ai', task: 'classify', input: '{{trigger.message}}' } },
      { type: 'ai_node', name: 'Trích xuất JSON có cấu trúc', kind: 'AI', desc: 'Tách dữ liệu tự do thành JSON theo mô tả trường.', config: { provider: 'workers_ai', task: 'extract_json', schemaHint: 'tên, số tiền, mã đơn', input: '{{trigger.message}}' } },
      { type: 'ai_node', name: 'Dịch sang tiếng Việt', kind: 'AI', desc: 'Dịch nội dung Anh → Việt tự nhiên.', config: { provider: 'workers_ai', task: 'translate_vi', input: '{{trigger.message}}' } },
      { type: 'ai_node', name: 'Prompt tùy chỉnh', kind: 'AI', desc: 'Tự đặt system prompt với Workers AI / Gemini / OpenAI.', config: { provider: 'workers_ai', task: 'custom', systemPrompt: 'Bạn là trợ lý IT CyberSMA.', input: '{{trigger.message}}' } },
    ],
  },
  {
    id: 'slack', name: 'Slack', color: '#4a154b', icon: 'chat',
    desc: 'Gửi thông báo Block Kit bằng Bot Access Token hoặc Webhook.',
    cats: ['popular', 'external'],
    modules: [
      { type: 'chat_notify', name: 'Gửi tin nhắn Slack', kind: 'ACTION', desc: 'Gửi Simple Text hoặc Block Kit chuẩn Slack.', config: { channel: 'slack', messageType: 'text', slackChannel: '', severity: 'info', title: '{{trigger.title}}', message: '{{trigger.message}}', linkUrl: '', linkLabel: 'Xem chi tiết', threadTs: '' } },
    ],
  },
  {
    id: 'teams', name: 'Microsoft Teams', color: '#4f46e5', icon: 'chat',
    desc: 'Gửi AdaptiveCard v1.4 kèm nút liên kết tới kênh Teams.',
    cats: ['popular', 'external'],
    modules: [
      { type: 'chat_notify', name: 'Gửi Microsoft Teams Card', kind: 'ACTION', desc: 'Gửi AdaptiveCard v1.4 kèm nút liên kết.', config: { channel: 'teams', severity: 'info', title: '{{trigger.title}}', message: '{{trigger.message}}', linkUrl: '', linkLabel: 'Xem chi tiết' } },
    ],
  },
  {
    id: 'telegram', name: 'Telegram', color: '#0284c7', icon: 'chat',
    desc: 'Gửi tin nhắn HTML tới Bot hoặc nhóm Telegram.',
    cats: ['popular', 'external'],
    modules: [
      { type: 'chat_notify', name: 'Gửi tin nhắn Telegram', kind: 'ACTION', desc: 'Gửi tin nhắn HTML tới Bot/Nhóm Telegram.', config: { channel: 'telegram', severity: 'info', title: '{{trigger.title}}', message: '{{trigger.message}}', chatId: '' } },
    ],
  },
  {
    id: 'discord', name: 'Discord', color: '#5865f2', icon: 'chat',
    desc: 'Gửi Embed có màu theo mức độ cảnh báo tới kênh Discord.',
    cats: ['external'],
    modules: [
      { type: 'chat_notify', name: 'Gửi Discord Embed', kind: 'ACTION', desc: 'Gửi Embed có màu theo mức độ cảnh báo.', config: { channel: 'discord', severity: 'info', title: '{{trigger.title}}', message: '{{trigger.message}}' } },
    ],
  },
  {
    id: 'tools', name: 'Tools & Format', color: '#7c3aed', icon: 'wrench',
    desc: 'Biến tạm, JSON, Ngày giờ VN, Bảng HTML, CSV & Markdown.',
    cats: ['builtin'],
    modules: [
      { type: 'set_variable', name: 'Đặt biến tạm (Set Variable)', kind: 'TOOL', desc: 'Lưu biến {{vars.*}} dùng ở các module sau.', config: { vars: { summary: '{{trigger.title}}' } } },
      { type: 'transform', name: 'Biến đổi JSON', kind: 'TOOL', desc: 'Tạo object JSON mới từ template biến.', config: { output: { text: '{{trigger.title}} — {{trigger.message}}' } } },
      { type: 'date_time', name: 'Ngày / Giờ Việt Nam', kind: 'TOOL', desc: 'Định dạng thời gian Asia/Ho_Chi_Minh, cộng/trừ ngày.', config: { input: '', timezone: 'Asia/Ho_Chi_Minh', offsetDays: 0, offsetMinutes: 0 } },
      { type: 'data_format', name: 'Mảng → Bảng HTML', kind: 'FORMAT', desc: 'Dựng bảng HTML đẹp nhúng thẳng vào Email M365.', config: { operation: 'html_table', sourceField: 'trigger.items', columns: '' } },
      { type: 'data_format', name: 'Mảng → CSV', kind: 'FORMAT', desc: 'Xuất chuỗi CSV chuẩn RFC-4180.', config: { operation: 'csv_build', sourceField: 'trigger.items', columns: '' } },
      { type: 'data_format', name: 'Markdown → HTML', kind: 'FORMAT', desc: 'Chuyển Markdown an toàn sang HTML.', config: { operation: 'markdown_html', input: '# Tiêu đề\n- Mục 1' } },
      { type: 'data_format', name: 'Phân tích chuỗi JSON', kind: 'FORMAT', desc: 'Parse JSON string thành object sử dụng được.', config: { operation: 'json_parse', input: '{{trigger.message}}' } },
    ],
  },
  {
    id: 'http', name: 'HTTP', color: '#0369a1', icon: 'globe',
    desc: 'Gọi mọi REST API / Webhook HTTPS bên ngoài (bảo vệ SSRF).',
    cats: ['popular', 'external'],
    modules: [
      { type: 'http_request', name: 'Gửi HTTP / REST Request', kind: 'ACTION', desc: 'GET / POST / PUT / PATCH / DELETE HTTPS.', config: { method: 'POST', url: '', connectionId: '', body: { text: '{{trigger.message}}' } } },
    ],
  },
  {
    id: 'webhooks', name: 'Webhooks', color: '#be123c', icon: 'webhooks',
    desc: 'Trả HTTP Status & JSON tùy biến ngay trong request webhook.',
    cats: ['builtin', 'external'],
    modules: [
      { type: 'webhook_response', name: 'Webhook Response (Trả JSON)', kind: 'RESPONSE', desc: 'Biến quy trình thành mini-API trả phản hồi tùy chỉnh.', config: { statusCode: 200, contentType: 'application/json; charset=utf-8', body: { ok: true, message: 'Đã xử lý' } } },
    ],
  },
  {
    id: 'datastore', name: 'Bảng dữ liệu (Data Store)', color: '#0e7490', icon: 'datastore',
    desc: 'Quản lý bảng nhiều cột kiểu Make.com & KV/TTL chống spam.',
    cats: ['popular', 'builtin'],
    modules: [
      { type: 'datastore', name: 'Thêm / Ghi đè dòng (Add / Replace)', kind: 'ACTION', desc: 'Thêm dòng mới hoặc ghi đè theo Key.', config: { operation: 'add_replace', storeId: '', key: '', record: {} } },
      { type: 'datastore', name: 'Lấy dòng theo Key (Get Record)', kind: 'SEARCH', desc: 'Tra cứu nhanh 1 dòng theo khóa chính.', config: { operation: 'get_record', storeId: '', key: '{{trigger.email}}' } },
      { type: 'datastore', name: 'Tìm kiếm dòng (Search Records)', kind: 'SEARCH', desc: 'Lọc các dòng theo cột & toán tử.', config: { operation: 'search_records', storeId: '', filterColumn: '', filterOperator: 'equals', filterValue: '', limit: 50 } },
      { type: 'datastore', name: 'Cập nhật dòng (Update Record)', kind: 'ACTION', desc: 'Cập nhật một số cột của dòng theo Key.', config: { operation: 'update_record', storeId: '', key: '', record: {} } },
      { type: 'datastore', name: 'Xóa dòng (Delete Record)', kind: 'ACTION', desc: 'Xóa dòng theo Key trong bảng.', config: { operation: 'delete_record', storeId: '', key: '' } },
      { type: 'datastore', name: 'KV · Đọc khóa (GET)', kind: 'SEARCH', desc: 'Đọc giá trị nhanh có TTL.', config: { operation: 'get', key: 'alert:{{trigger.title}}' } },
      { type: 'datastore', name: 'KV · Lưu khóa (SET)', kind: 'ACTION', desc: 'Ghi giá trị kèm TTL tự hết hạn.', config: { operation: 'set', key: 'alert:{{trigger.title}}', value: 'seen', ttlSeconds: 1800 } },
      { type: 'datastore', name: 'KV · Tăng bộ đếm (INCREMENT)', kind: 'ACTION', desc: 'Cộng thêm 1 (hoặc N) vào khóa số.', config: { operation: 'increment', key: 'counter:daily', delta: 1 } },
      { type: 'datastore', name: 'KV · Xóa khóa (DELETE)', kind: 'ACTION', desc: 'Xóa vĩnh viễn khóa khỏi KV.', config: { operation: 'delete', key: 'alert:{{trigger.title}}' } },
    ],
  },
  {
    id: 'text_parser', name: 'Text Parser', color: '#6d28d9', icon: 'text',
    desc: 'Regex, thay thế chuỗi, tách mảng & chuẩn hóa chữ hoa/thường.',
    cats: ['builtin'],
    modules: [
      { type: 'text_parser', name: 'Trích xuất Regex', kind: 'TOOL', desc: 'Lấy mã ticket, email, số tiền bằng RegExp.', config: { operation: 'regex_extract', input: '{{trigger.message}}', pattern: '(TCK-\\d+)' } },
      { type: 'text_parser', name: 'Thay thế chuỗi', kind: 'TOOL', desc: 'Tìm và thay thế văn bản.', config: { operation: 'replace', input: '{{trigger.message}}', pattern: '', replacement: '' } },
      { type: 'text_parser', name: 'Tách mảng (Split)', kind: 'TOOL', desc: 'Tách chuỗi thành mảng theo ký tự phân cách.', config: { operation: 'split', input: '{{trigger.message}}', separator: ',' } },
      { type: 'text_parser', name: 'Cắt & chữ thường / HOA', kind: 'TOOL', desc: 'Trim khoảng trắng và đổi kiểu chữ.', config: { operation: 'trim_lower', input: '{{trigger.message}}' } },
    ],
  },
  {
    id: 'web_net', name: 'Web, RSS & Mạng', color: '#4f46e5', icon: 'rss',
    desc: 'HTMLRewriter cào web nhẹ, RSS chống trùng & DNS 1.1.1.1.',
    cats: ['external'],
    modules: [
      { type: 'html_extract', name: 'HTML Extractor (HTMLRewriter)', kind: 'SEARCH', desc: 'Lấy tiêu đề & nội dung theo CSS selector.', config: { url: 'https://example.com', selectors: { heading: 'h1' } } },
      { type: 'rss_reader', name: 'RSS / Feed Watcher', kind: 'SEARCH', desc: 'Đọc RSS/Atom và lọc bài mới qua Data Store.', config: { url: 'https://www.cloudflarestatus.com/history.rss', limit: 5, dedup: true } },
      { type: 'net_probe', name: 'HTTP Endpoint Probe', kind: 'SEARCH', desc: 'Đo latency, kiểm tra HTTP status & nội dung.', config: { mode: 'http', url: 'https://cybersma.org/api/health', expectedStatus: 200, containsText: '' } },
      { type: 'net_probe', name: 'Tra cứu DNS (DoH 1.1.1.1)', kind: 'SEARCH', desc: 'Kiểm tra bản ghi A, MX, TXT, CNAME, NS.', config: { mode: 'dns', domain: 'cybersma.org', recordType: 'A' } },
    ],
  },
  {
    id: 'crypto', name: 'Crypto & Bảo mật', color: '#d97706', icon: 'shield',
    desc: 'Xác thực chữ ký webhook HMAC, SHA-256, Base64, Token & UUID.',
    cats: ['builtin'],
    modules: [
      { type: 'crypto_util', name: 'Xác thực chữ ký HMAC', kind: 'SECURITY', desc: 'So sánh constant-time chữ ký GitHub/Stripe/SePay.', config: { operation: 'hmac_verify', input: '{{trigger.message}}', secret: '', signature: '{{trigger.signature}}', failOnMismatch: true } },
      { type: 'crypto_util', name: 'Tạo chữ ký HMAC-SHA256', kind: 'SECURITY', desc: 'Ký payload gửi sang hệ thống đối tác.', config: { operation: 'hmac_sha256', input: '{{trigger.message}}', secret: '' } },
      { type: 'crypto_util', name: 'Băm SHA-256', kind: 'SECURITY', desc: 'Tạo mã hash chống trùng dữ liệu.', config: { operation: 'sha256', input: '{{trigger.message}}' } },
      { type: 'crypto_util', name: 'Mã hóa / Giải mã Base64', kind: 'SECURITY', desc: 'Chuyển đổi UTF-8 ↔ Base64.', config: { operation: 'base64_encode', input: '{{trigger.message}}' } },
      { type: 'crypto_util', name: 'Sinh Token / UUID v4', kind: 'SECURITY', desc: 'Tạo khóa ngẫu nhiên an toàn bằng WebCrypto.', config: { operation: 'uuid', input: '' } },
    ],
  },
];

// Map node type -> App visual metadata for Canvas bubbles & Inspector header
const NODE_TYPE_APP_MAP = {};
APP_CATALOG.forEach(app => {
  app.modules.forEach(m => {
    if (!NODE_TYPE_APP_MAP[m.type]) NODE_TYPE_APP_MAP[m.type] = app;
  });
});

// Quick-tools strip on the right edge of App Picker (matching Make.com right circle strip)
const QUICK_APP_IDS = ['flow_control', 'google_sheets', 'desk', 'it_asset', 'tools', 'datastore', 'text_parser', 'ai', 'http'];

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

const state = {
  me: null,
  activeView: 'overview',
  overviewTab: 'workflows',
  wfPage: 1,
  wfPageSize: 15,
  editingConnId: null,
  credDialogCallback: null,
  editingVarKey: null,
  limits: { maxActiveFlows: 20, maxStepsPerFlow: 0, maxRunsPerDay: 1000, logRetentionDays: 7, maxDatastoreKeys: 500, maxVariables: 100 },
  metrics: { activeFlows: 0, totalFlows: 0, runsToday: 0, connections: 0, variablesCount: 0, totalRuns7d: 0, failedRuns7d: 0, failureRate: 0, avgDurationMs: 0 },
  templates: [],
  templateFilter: 'all',
  flows: [],
  connections: [],
  variables: [],
  runs: [],
  runsFlowFilter: '',
  datastore: [],
  stores: [],
  activeStoreId: null,
  storeDraft: null, // { store, rows: [{ uid, origKey, key, data, dirty, isNew, selected }], deletedKeys: [], dirty: false }
  editingStoreId: null,
  storeDialogCallback: null,
  selectedFlowId: null,
  draftFlow: null,
  dirty: false,
  selection: null, // { kind: 'trigger' | 'node' | 'edge', id } | null
  lastWebhookToken: '',
  lastTestResult: null,
  latestRunPayload: null,
  isRunningFlow: false,
  historyOpen: false,
  historyRuns: [],
  viewingRunId: null,
  execAnim: { token: 0, activeNodeId: null, activeEdgeId: null, revealedNodeIds: null, executedEdges: new Map() },
  outputViewMode: 'json',
  kvModes: {},
  zoom: 1,
  lastFocusedInput: null,
  picker: { open: false, sourceId: null, category: 'all', selectedAppId: null, search: '' },
  starredApps: loadStarredApps(),
};

const TRIGGER_SAMPLE_PRESETS = {
  webhook: { event: 'alert', title: 'Cảnh báo hệ thống', message: 'Nội dung chi tiết', severity: 'high' },
  manual: { title: 'Chạy thử quy trình', message: 'Nội dung kiểm tra' },
  schedule: { scheduledAt: '2026-12-29T08:00:00+07:00', mode: 'daily_at', localTime: '08:00' },
  'desk.ticket.created': { ticketId: 'dk-1', ticketCode: 'DSK-2026-0001', title: 'Không vào được VPN', description: 'Lỗi kết nối từ sáng nay', category: 'network', priority: 'high', requesterName: 'Nguyễn Văn A', requesterEmail: 'a@company.com' },
  'desk.sla.breached': { ticketId: 'dk-1', ticketCode: 'DSK-2026-0001', title: 'Ticket sắp quá hạn SLA', priority: 'urgent', requesterEmail: 'a@company.com' },
  'pulse.monitor.down': { siteId: 'site-1', siteName: 'Portal chính', url: 'https://cybersma.org', status: 'down', detail: 'HTTP 502 Bad Gateway', at: '2026-12-29T08:00:00Z' },
  'pulse.monitor.recovered': { siteId: 'site-1', siteName: 'Portal chính', url: 'https://cybersma.org', status: 'up', durationMs: 180000, at: '2026-12-29T08:03:00Z' },
  'it_asset.ticket.created': { id: 'it-1', ticketCode: 'TCK-2026-0001', title: 'Cấp laptop mới', category: 'DEVICE', priority: 'MEDIUM', email: 'a@company.com' },
};

function getSamplePayloadForFlow(flow) {
  const saved = flow?.triggerConfig?.samplePayload;
  if (saved && typeof saved === 'object' && !Array.isArray(saved) && Object.keys(saved).length > 0) {
    return saved;
  }
  if (state.latestRunPayload && typeof state.latestRunPayload === 'object' && !Array.isArray(state.latestRunPayload) && Object.keys(state.latestRunPayload).length > 0) {
    return state.latestRunPayload;
  }
  return structuredClone(TRIGGER_SAMPLE_PRESETS[flow?.triggerType] || TRIGGER_SAMPLE_PRESETS.manual);
}

function setSamplePayloadForFlow(flow, obj) {
  if (!flow) return;
  if (!flow.triggerConfig || typeof flow.triggerConfig !== 'object') flow.triggerConfig = {};
  flow.triggerConfig.samplePayload = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
}

function loadStarredApps() {
  try {
    const raw = JSON.parse(localStorage.getItem(STAR_STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : ['flow_control', 'desk', 'ai'];
  } catch {
    return ['flow_control', 'desk', 'ai'];
  }
}

function toggleStarApp(appId) {
  if (state.starredApps.includes(appId)) {
    state.starredApps = state.starredApps.filter(id => id !== appId);
  } else {
    state.starredApps = [...state.starredApps, appId];
  }
  try { localStorage.setItem(STAR_STORAGE_KEY, JSON.stringify(state.starredApps)); } catch { /* ignore */ }
  renderAppPicker();
}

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

function appOfType(type, node = null) {
  if (type === 'chat_notify') {
    const ch = String(node?.config?.channel || '').toLowerCase();
    const matched = APP_CATALOG.find(a => a.id === ch);
    if (matched) return matched;
    return APP_CATALOG.find(a => a.id === 'teams') || { id: 'teams', name: 'Microsoft Teams', color: '#4f46e5', icon: 'chat' };
  }
  return NODE_TYPE_APP_MAP[type] || { id: 'http', name: type, color: '#475569', icon: 'bolt' };
}

function toast(msg) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = msg;
  node.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3400);
}

// In-app accessible confirmation dialog (never use window.confirm/alert/prompt)
function showConfirmDialog({ title = 'Xác nhận thao tác', message = '', confirmLabel = 'Xác nhận', cancelLabel = 'Hủy', danger = true } = {}) {
  return new Promise(resolve => {
    const dialog = document.getElementById('confirm-dialog');
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const cancelBtn = document.getElementById('confirm-cancel-btn');
    const okBtn = document.getElementById('confirm-ok-btn');
    if (!dialog || !titleEl || !msgEl || !cancelBtn || !okBtn) {
      resolve(false);
      return;
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    cancelBtn.textContent = cancelLabel;
    okBtn.textContent = confirmLabel;
    okBtn.className = danger ? 'btn-danger' : 'btn-primary';

    const cleanup = result => {
      cancelBtn.removeEventListener('click', onCancel);
      okBtn.removeEventListener('click', onOk);
      dialog.removeEventListener('cancel', onCancel);
      if (dialog.open) dialog.close();
      resolve(result);
    };
    const onCancel = ev => {
      if (ev?.preventDefault) ev.preventDefault();
      cleanup(false);
    };
    const onOk = () => cleanup(true);

    cancelBtn.addEventListener('click', onCancel);
    okBtn.addEventListener('click', onOk);
    dialog.addEventListener('cancel', onCancel);
    dialog.showModal();
    cancelBtn.focus();
  });
}

function formatDate(unixSec) {
  if (!unixSec) return '—';
  return new Date(Number(unixSec) * 1000).toLocaleString('vi-VN');
}

function setDirty(flag) {
  state.dirty = Boolean(flag);
  const dot = document.getElementById('editor-dirty-dot');
  const saveBtn = document.getElementById('editor-save-btn');
  if (dot) dot.hidden = !state.dirty;
  if (saveBtn) saveBtn.classList.toggle('is-dirty', state.dirty);
}

function statusBadge(status) {
  if (status === 'success') return el('span', 'badge ok', 'Thành công');
  if (status === 'failed') return el('span', 'badge err', 'Lỗi');
  if (status === 'skipped') return el('span', 'badge warn', 'Bỏ qua (lọc)');
  return el('span', 'badge', 'Chưa chạy');
}

function triggerSummaryText(flow) {
  if (!flow) return 'Webhook';
  if (flow.triggerType === 'schedule') {
    const cfg = flow.triggerConfig || {};
    const m = cfg.mode || 'daily_at';
    if (m === 'every_15m') return 'Mỗi 15 phút';
    if (m === 'every_30m') return 'Mỗi 30 phút';
    if (m === 'hourly') return 'Mỗi giờ';
    if (m === 'weekly_at') {
      const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      return `${days[Number(cfg.dayOfWeek ?? 1)] || 'T2'} lúc ${cfg.time || '08:00'}`;
    }
    return `Hằng ngày ${cfg.time || '08:00'}`;
  }
  return TRIGGER_LABELS[flow.triggerType] || flow.triggerType;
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

function ensureGraph(flow) {
  if (!flow.graph || !Array.isArray(flow.graph.nodes)) {
    flow.graph = { version: 2, triggerUi: { x: 140, y: 240 }, nodes: [], edges: [] };
  }
  if (!flow.graph.triggerUi) flow.graph.triggerUi = { x: 140, y: 240 };
  if (!Array.isArray(flow.graph.edges)) flow.graph.edges = [];
  return flow.graph;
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

// --- SPA URL Router (History API + deep links + human-readable workflow IDs) ---
const VALID_OV_TABS = new Set(['workflows', 'credentials', 'executions', 'variables', 'datastore']);
const TAB_TITLES = {
  workflows: 'Quy trình',
  credentials: 'Kết nối',
  executions: 'Nhật ký chạy',
  variables: 'Biến',
  datastore: 'Bảng dữ liệu',
};

function flowUrlSlug(flow) {
  if (!flow?.id) return 'new';
  return encodeURIComponent(flow.id);
}

function buildRoutePath({ view = state.activeView, tab = state.overviewTab, flow = state.draftFlow, historyOpen = state.historyOpen, runId = state.viewingRunId, storeId = state.activeStoreId } = {}) {
  if (view === 'templates') return '/templates';
  if (view === 'webhooks') return '/webhooks';
  if (view === 'editor') {
    if (!flow?.id) return '/workflows/new';
    const slug = flowUrlSlug(flow);
    if (runId) return `/workflows/${slug}/executions/${encodeURIComponent(runId)}`;
    if (historyOpen) return `/workflows/${slug}/executions`;
    return `/workflows/${slug}`;
  }
  const safeTab = VALID_OV_TABS.has(tab) ? tab : 'workflows';
  if (safeTab === 'datastore' && storeId) return `/datastore/${encodeURIComponent(storeId)}`;
  return `/${safeTab}`;
}

function buildDocumentTitle({ view = state.activeView, tab = state.overviewTab, flow = state.draftFlow } = {}) {
  const base = 'CyberSMA Autos';
  if (view === 'templates') return `Thư viện mẫu — ${base}`;
  if (view === 'webhooks') return `Incoming Webhooks — ${base}`;
  if (view === 'editor') {
    const name = flow?.name || 'Quy trình mới';
    return `${name} — ${base}`;
  }
  if (tab === 'datastore' && state.activeStoreId) {
    const st = state.stores.find(s => s.id === state.activeStoreId);
    if (st) return `${st.name} · Bảng dữ liệu — ${base}`;
  }
  return `${TAB_TITLES[tab] || 'Tổng quan'} — ${base}`;
}

function syncUrl(path, { replace = false, title = null } = {}) {
  if (typeof window === 'undefined' || !window.history) return;
  const nextTitle = title || buildDocumentTitle();
  document.title = nextTitle;
  if (window.location.pathname === path) return;
  const fn = replace ? 'replaceState' : 'pushState';
  window.history[fn]({ path }, nextTitle, path);
}

function findFlowByParam(param) {
  let key = '';
  try { key = decodeURIComponent(String(param || '')).trim(); } catch { key = String(param || '').trim(); }
  if (!key) return null;
  const low = key.toLowerCase();
  return state.flows.find(f => f.id === key || String(f.flowCode || '').toLowerCase() === low) || null;
}

async function applyRouteFromUrl({ replace = true } = {}) {
  const rawPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  if (rawPath === '/' || rawPath === '/workflows') {
    switchView('overview', 'workflows', { skipUrl: true });
    syncUrl('/workflows', { replace: true });
    return;
  }
  const storeRouteMatch = /^\/datastore\/([^/]+)$/.exec(rawPath);
  if (storeRouteMatch) {
    let storeId = '';
    try { storeId = decodeURIComponent(storeRouteMatch[1]); } catch { storeId = storeRouteMatch[1]; }
    switchView('overview', 'datastore', { skipUrl: true });
    await openStoreDetail(storeId, { skipUrl: true });
    syncUrl(`/datastore/${encodeURIComponent(state.activeStoreId || '')}`.replace(/\/$/, '') || '/datastore', { replace: true });
    return;
  }
  const singleTab = rawPath.slice(1);
  if (VALID_OV_TABS.has(singleTab)) {
    if (singleTab === 'datastore') state.activeStoreId = null;
    switchView('overview', singleTab, { skipUrl: true });
    syncUrl(`/${singleTab}`, { replace });
    return;
  }
  if (rawPath === '/templates') {
    switchView('templates', null, { skipUrl: true });
    syncUrl('/templates', { replace });
    return;
  }
  if (rawPath === '/webhooks') {
    switchView('webhooks', null, { skipUrl: true });
    syncUrl('/webhooks', { replace });
    return;
  }
  const wfMatch = /^\/workflows\/([^/]+)(?:\/executions(?:\/([^/]+))?)?$/.exec(rawPath);
  if (wfMatch) {
    const [, wfParam, runParam] = wfMatch;
    if (wfParam === 'new') {
      if (!state.me?.canEdit) {
        switchView('overview', 'workflows', { skipUrl: true });
        syncUrl('/workflows', { replace: true });
        return;
      }
      openFlowInEditor({
        name: 'Quy trình mới',
        description: '',
        triggerType: 'webhook',
        triggerConfig: {},
        enabled: true,
        graph: { version: 2, triggerUi: { x: 140, y: 240 }, nodes: [], edges: [] },
      }, { skipUrl: true });
      syncUrl('/workflows/new', { replace: true });
      return;
    }
    const flow = findFlowByParam(wfParam);
    if (!flow) {
      toast('Không tìm thấy quy trình.');
      switchView('overview', 'workflows', { skipUrl: true });
      syncUrl('/workflows', { replace: true });
      return;
    }
    const hasExecSegment = rawPath.includes('/executions');
    let runId = '';
    if (runParam) {
      try { runId = decodeURIComponent(runParam); } catch { runId = runParam; }
    }
    openFlowInEditor(flow, { skipUrl: true, skipAutoLatest: Boolean(runId) });
    if (hasExecSegment) {
      state.historyOpen = true;
      renderHistoryDrawer();
      await loadEditorHistory();
      if (runId) {
        const run = state.historyRuns.find(r => r.id === runId);
        if (run) await inspectHistoricalRun(run, { skipUrl: true });
      }
    }
    syncUrl(buildRoutePath({ view: 'editor', flow, historyOpen: hasExecSegment, runId: state.viewingRunId }), { replace: true });
    return;
  }
  switchView('overview', 'workflows', { skipUrl: true });
  syncUrl('/workflows', { replace: true });
}

// --- Navigation between Studio Views & n8n Overview Tabs ---
function switchView(view, ovTab = null, { skipUrl = false, replace = false } = {}) {
  state.activeView = view;
  if (ovTab) state.overviewTab = ovTab;
  const views = ['overview', 'editor', 'templates', 'webhooks'];
  views.forEach(v => {
    const sec = document.getElementById(`view-${v}`);
    if (sec) sec.hidden = v !== view;
  });
  document.querySelectorAll('#rail-nav .rail-item').forEach(btn => {
    const nav = btn.dataset.nav || '';
    const active = (view === 'overview' && nav === `overview:${state.overviewTab}`)
      || (view === 'editor' && nav === 'overview:workflows')
      || (nav === view);
    btn.classList.toggle('is-active', active);
  });
  closeAppPicker();
  if (view === 'overview') {
    switchOverviewTab(state.overviewTab, { skipUrl: true });
    renderOverviewKpis();
  }
  if (view === 'templates') renderTemplatesView();
  if (view === 'webhooks') renderWebhooksView();
  if (view === 'editor') renderEditor();
  if (!skipUrl && view !== 'editor') {
    syncUrl(buildRoutePath({ view, tab: state.overviewTab }), { replace });
  }
}

function switchOverviewTab(tab, { skipUrl = false, replace = false } = {}) {
  state.overviewTab = tab;
  document.querySelectorAll('.ov-tab').forEach(b => b.classList.toggle('is-active', b.dataset.ovTab === tab));
  ['workflows', 'credentials', 'executions', 'variables', 'datastore'].forEach(t => {
    const p = document.getElementById(`ov-panel-${t}`);
    if (p) p.hidden = t !== tab;
  });
  document.querySelectorAll('#rail-nav .rail-item').forEach(btn => {
    if (state.activeView === 'overview') {
      btn.classList.toggle('is-active', btn.dataset.nav === `overview:${tab}`);
    }
  });
  if (tab === 'workflows') renderWorkflowsTab();
  if (tab === 'credentials') loadConnections();
  if (tab === 'executions') loadRuns();
  if (tab === 'variables') loadVariables();
  if (tab === 'datastore') {
    loadStores();
    loadDatastore();
    if (state.activeStoreId) openStoreDetail(state.activeStoreId, { skipUrl: true });
    else renderStoresView();
  }
  if (!skipUrl && state.activeView === 'overview') {
    syncUrl(buildRoutePath({ view: 'overview', tab }), { replace });
  }
}

function openFlowInEditor(flow, { skipAutoLatest = false, skipUrl = false, replace = false } = {}) {
  state.selectedFlowId = flow.id || null;
  state.draftFlow = structuredClone(flow);
  ensureGraph(state.draftFlow);
  state.selection = null;
  state.lastWebhookToken = '';
  state.lastTestResult = null;
  state.latestRunPayload = null;
  state.isRunningFlow = false;
  state.historyOpen = false;
  state.historyRuns = [];
  state.viewingRunId = null;
  state.execAnim = { token: state.execAnim.token + 1, activeNodeId: null, activeEdgeId: null, revealedNodeIds: null, executedEdges: new Map() };
  state.kvModes = {};
  setDirty(!flow.id);
  renderHistoryDrawer();
  renderHistoryBanner();
  switchView('editor', null, { skipUrl: true });
  if (!skipUrl) {
    syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: false, runId: null }), { replace });
  } else {
    document.title = buildDocumentTitle({ view: 'editor', flow: state.draftFlow });
  }

  // Auto-load latest real run data so INPUT / OUTPUT JSON trees reflect actual flow payloads immediately
  if (flow.id && !skipAutoLatest) {
    const targetId = flow.id;
    api(`/api/runs?flowId=${encodeURIComponent(targetId)}`).then(res => {
      if (state.draftFlow?.id !== targetId || state.viewingRunId) return;
      const latest = (res?.runs || [])[0];
      if (!latest) return;
      if (!state.latestRunPayload && latest.triggerPayload && typeof latest.triggerPayload === 'object') {
        state.latestRunPayload = latest.triggerPayload;
      }
      if (!state.lastTestResult && Array.isArray(latest.stepsLog) && latest.stepsLog.length) {
        state.lastTestResult = {
          ok: latest.status !== 'failed',
          status: latest.status,
          durationMs: latest.durationMs,
          stepsLog: latest.stepsLog,
          fromHistory: true,
        };
        state.execAnim.executedEdges = computeExecutedEdges(ensureGraph(state.draftFlow), latest.stepsLog);
        renderEditorCanvas();
      }
      if (state.selection) renderInspectorDrawer();
    }).catch(() => {});
  }
}

// --- Data Loaders ---
async function loadOverview() {
  const data = await api('/api/overview');
  state.limits = data.limits || state.limits;
  state.metrics = data.metrics || state.metrics;
  const sub = document.getElementById('overview-subtitle');
  if (sub && data.workspaceSlug) {
    sub.textContent = `Workspace autos-${data.workspaceSlug}.cybersma.org · Tất cả quy trình, kết nối, nhật ký chạy và biến dùng chung.`;
  }
  renderOverviewKpis();
}

async function loadFlows() {
  const data = await api('/api/flows');
  state.flows = data.flows || [];
}

async function loadConnections() {
  const data = await api('/api/connections');
  state.connections = data.connections || [];
  renderCredentialsTab();
}

async function loadVariables() {
  const data = await api('/api/variables');
  state.variables = data.variables || [];
  renderVariablesTab();
}

async function loadStores() {
  try {
    const data = await api('/api/stores');
    state.stores = data.stores || [];
  } catch { state.stores = []; }
  if (!state.activeStoreId) renderStoresView();
}

async function loadDatastore() {
  const data = await api('/api/datastore');
  state.datastore = data.items || [];
  renderDatastoreView();
}

async function loadRuns() {
  const q = state.runsFlowFilter ? `?flowId=${encodeURIComponent(state.runsFlowFilter)}` : '';
  const data = await api(`/api/runs${q}`);
  state.runs = data.runs || [];
  renderRunsView();
}

// --- View Renderers (n8n-Style Unified Overview) ---
function formatDurationSec(ms) {
  const val = Number(ms || 0);
  if (val <= 0) return '—';
  if (val < 1000) return `${val} ms`;
  return `${(val / 1000).toFixed(2)}s`;
}

function renderOverviewKpis() {
  const box = document.getElementById('overview-kpis');
  if (!box) return;
  const m = state.metrics || {};
  const lim = state.limits || {};
  const failRate = Number(m.failureRate || 0);
  const cell = (label, value, subText = '', subCls = '') => {
    const c = el('div', 'kpi-cell');
    const row = el('div', 'kpi-val-row');
    row.append(el('strong', '', value));
    if (subText) row.append(el('span', `kpi-sub ${subCls}`, subText));
    c.append(el('small', '', label), row);
    return c;
  };
  box.replaceChildren(
    cell('Lượt chạy (7 ngày)', String(m.totalRuns7d ?? 0), `Hôm nay ${m.runsToday ?? 0}/${(lim.maxRunsPerDay ?? 1000).toLocaleString('vi-VN')}`),
    cell('Lượt chạy lỗi (7 ngày)', String(m.failedRuns7d ?? 0), (m.failedRuns7d ?? 0) === 0 ? 'Ổn định' : 'Cần kiểm tra', (m.failedRuns7d ?? 0) === 0 ? 'ok' : 'err'),
    cell('Tỷ lệ lỗi', `${failRate}%`, failRate === 0 ? '0 lỗi' : (failRate > 10 ? 'Cao' : 'Thấp'), failRate === 0 ? 'ok' : (failRate > 10 ? 'err' : '')),
    cell('Quy trình đang bật', `${m.activeFlows ?? 0}`, `/ ${lim.maxActiveFlows ?? 20} · ${m.connections ?? 0} kết nối`),
    cell('Thời gian chạy TB', formatDurationSec(m.avgDurationMs), `${m.variablesCount ?? 0} biến dùng chung`),
  );
}

function renderAppStrip(nodes) {
  const strip = el('div', 'scenario-app-strip');
  const seenKeys = new Set();
  const list = [];
  for (const n of nodes || []) {
    const app = appOfType(n.type, n);
    if (seenKeys.has(app.id)) continue;
    seenKeys.add(app.id);
    list.push(app);
    if (list.length >= 7) break;
  }
  list.forEach(app => {
    const dot = el('span', 'mini-app-dot');
    dot.style.background = app.color;
    dot.title = app.name;
    dot.append(makeIcon(app.icon, 13));
    strip.append(dot);
  });
  return strip;
}

function renderWorkflowsTab() {
  const host = document.getElementById('wf-rows');
  const pag = document.getElementById('wf-pagination');
  if (!host) return;
  const q = String(document.getElementById('wf-search')?.value || '').trim().toLowerCase();
  const filt = document.getElementById('wf-filter')?.value || 'all';
  const sort = document.getElementById('wf-sort')?.value || 'updated';

  let items = state.flows.filter(f => {
    if (q && !`${f.name} ${f.flowCode} ${f.description}`.toLowerCase().includes(q)) return false;
    if (filt === 'enabled') return f.enabled;
    if (filt === 'disabled') return !f.enabled;
    if (filt === 'webhook') return f.triggerType === 'webhook';
    if (filt === 'schedule') return f.triggerType === 'schedule';
    return true;
  });

  if (sort === 'name') items = [...items].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  else if (sort === 'runs') items = [...items].sort((a, b) => (b.runCount || 0) - (a.runCount || 0));
  else items = [...items].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / state.wfPageSize));
  if (state.wfPage > totalPages) state.wfPage = totalPages;
  const slice = items.slice((state.wfPage - 1) * state.wfPageSize, state.wfPage * state.wfPageSize);

  if (!slice.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', q || filt !== 'all' ? 'Không có quy trình phù hợp bộ lọc.' : 'Chưa có quy trình nào. Bấm "+ Tạo quy trình" hoặc "Dùng mẫu" để bắt đầu!'));
    host.replaceChildren(empty);
    pag.replaceChildren();
    return;
  }

  host.replaceChildren(...slice.map(f => {
    const row = el('div', 'n8n-row is-clickable');
    const nodes = f.graph?.nodes || f.steps || [];

    const main = el('div', 'n8n-row-main');
    const text = el('div', 'n8n-row-text');
    const title = el('div', 'n8n-row-title');
    title.append(el('span', '', f.name), el('span', 'badge info', f.flowCode));
    const meta = el('div', 'n8n-row-meta');
    meta.append(
      el('span', '', `Cập nhật ${formatDate(f.updatedAt)} | Tạo ${formatDate(f.createdAt)}`),
      el('span', '', `· ${f.runCount} lượt chạy`),
    );
    if (f.lastStatus) meta.append(statusBadge(f.lastStatus));
    text.append(title, meta);
    main.append(text);

    const right = el('div', 'n8n-row-right');
    right.append(renderAppStrip(nodes));
    right.append(el('span', 'pill-chip', `${nodes.length} module`));
    right.append(el('span', 'pill-chip', triggerSummaryText(f)));

    const statusChip = el('button', `pill-chip ${f.enabled ? 'ok' : 'off'}`);
    statusChip.type = 'button';
    statusChip.disabled = !state.me?.canEdit;
    statusChip.title = f.enabled ? 'Bấm để tạm tắt' : 'Bấm để bật';
    statusChip.append(el('span', 'status-dot'), el('span', '', f.enabled ? 'Đang bật' : 'Tạm tắt'));
    statusChip.addEventListener('click', async ev => {
      ev.stopPropagation();
      try {
        const res = await api(`/api/flows/${encodeURIComponent(f.id)}/toggle`, {
          method: 'POST',
          body: JSON.stringify({ enabled: !f.enabled }),
        });
        f.enabled = res.enabled;
        toast(res.enabled ? `Đã bật "${f.name}".` : `Đã tạm tắt "${f.name}".`);
        await loadOverview();
        renderWorkflowsTab();
      } catch (err) { toast(err.message); }
    });
    right.append(statusChip);

    if (state.me?.canEdit) {
      const delBtn = el('button', 'icon-btn danger');
      delBtn.type = 'button';
      delBtn.title = 'Xóa quy trình';
      delBtn.append(makeIcon('trash', 15));
      delBtn.addEventListener('click', async ev => {
        ev.stopPropagation();
        const ok = await showConfirmDialog({
          title: 'Xóa quy trình?',
          message: `Quy trình "${f.name}" cùng toàn bộ lịch sử chạy sẽ bị xóa vĩnh viễn.`,
          confirmLabel: 'Xóa quy trình',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        await api(`/api/flows/${encodeURIComponent(f.id)}`, { method: 'DELETE' });
        toast('Đã xóa quy trình.');
        await Promise.all([loadOverview(), loadFlows()]);
        renderWorkflowsTab();
      });
      right.append(delBtn);
    }

    row.append(main, right);
    row.addEventListener('click', () => openFlowInEditor(f));
    return row;
  }));

  // Pagination footer
  const prevBtn = el('button', 'page-num-btn', '‹'); prevBtn.type = 'button'; prevBtn.disabled = state.wfPage <= 1;
  prevBtn.addEventListener('click', () => { state.wfPage -= 1; renderWorkflowsTab(); });
  const nextBtn = el('button', 'page-num-btn', '›'); nextBtn.type = 'button'; nextBtn.disabled = state.wfPage >= totalPages;
  nextBtn.addEventListener('click', () => { state.wfPage += 1; renderWorkflowsTab(); });
  pag.replaceChildren(
    el('span', '', `Tổng ${total}`),
    prevBtn,
    el('button', 'page-num-btn is-active', String(state.wfPage)),
    el('span', '', `/ ${totalPages}`),
    nextBtn,
  );
}

function credVisual(kind) {
  if (kind === 'google_sheets') return { color: '#0f9d58', icon: 'sheets', label: 'Google Sheets' };
  if (kind === 'ai_gemini') return { color: '#db2777', icon: 'sparkles', label: 'Gemini AI' };
  if (kind === 'ai_openai') return { color: '#db2777', icon: 'sparkles', label: 'OpenAI' };
  if (kind === 'teams') return { color: '#2563eb', icon: 'chat', label: 'MS Teams' };
  if (kind === 'slack') return { color: '#4a154b', icon: 'chat', label: 'Slack' };
  if (kind === 'discord') return { color: '#5865f2', icon: 'chat', label: 'Discord' };
  if (kind === 'telegram') return { color: '#0284c7', icon: 'chat', label: 'Telegram' };
  if (kind === 'n8n') return { color: '#ea580c', icon: 'webhooks', label: 'n8n' };
  return { color: '#0369a1', icon: 'globe', label: 'HTTP / REST' };
}

function openCredDialog(conn = null, opts = {}) {
  state.editingConnId = conn?.id || null;
  state.credDialogCallback = typeof opts.onCreated === 'function' ? opts.onCreated : null;
  const dialog = document.getElementById('cred-dialog');
  document.getElementById('cred-dialog-title').textContent = conn ? `Chỉnh sửa kết nối: ${conn.name}` : 'Thêm kết nối mới';
  document.getElementById('cred-name-input').value = conn?.name || '';
  const kindSel = document.getElementById('cred-kind-select');
  kindSel.value = conn?.kind || opts.defaultKind || 'teams';
  kindSel.disabled = Boolean(conn);

  document.getElementById('cred-field-url').value = conn?.meta?.host ? `https://${conn.meta.host}` : '';
  document.getElementById('cred-field-token').value = '';
  document.getElementById('cred-slack-auth-select').value = conn?.kind === 'slack' && conn?.meta?.authType === 'webhook' ? 'webhook' : 'bot_token';
  document.getElementById('cred-field-slack-token').value = '';
  document.getElementById('cred-field-slack-signing').value = '';
  document.getElementById('cred-field-slack-channel').value = conn?.meta?.defaultChannel || '';
  document.getElementById('cred-field-chat').value = conn?.meta?.chatId || '';
  document.getElementById('cred-field-apikey').value = '';
  document.getElementById('cred-field-model').value = conn?.meta?.model || '';
  document.getElementById('cred-field-email').value = conn?.meta?.clientEmail || '';
  document.getElementById('cred-field-pem').value = '';
  document.getElementById('cred-field-sheet').value = conn?.meta?.spreadsheetId || '';

  const keepNote = conn ? '(để trống để giữ nguyên khóa cũ)' : '';
  document.getElementById('cred-token-hint').textContent = conn ? keepNote : '(tùy chọn)';
  document.getElementById('cred-slack-token-hint').textContent = conn?.meta?.authType === 'bot_token' ? keepNote : '(bắt buộc khi tạo mới)';
  document.getElementById('cred-slack-signing-hint').textContent = conn?.meta?.hasSigningSecret ? keepNote : '(tùy chọn, dùng xác thực HMAC)';
  document.getElementById('cred-apikey-hint').textContent = conn ? keepNote : '(bắt buộc khi tạo mới)';
  document.getElementById('cred-pem-hint').textContent = conn ? keepNote : '(bắt buộc khi tạo mới)';

  syncCredDialogFields();
  dialog.showModal();
  document.getElementById('cred-name-input').focus();
}

function syncCredDialogFields() {
  const kind = document.getElementById('cred-kind-select')?.value || 'teams';
  const isSheets = kind === 'google_sheets';
  const isAi = kind === 'ai_gemini' || kind === 'ai_openai';
  const isSlack = kind === 'slack';
  const slackAuth = document.getElementById('cred-slack-auth-select')?.value || 'bot_token';
  const isSlackBot = isSlack && slackAuth === 'bot_token';
  const editingConn = state.editingConnId ? state.connections.find(c => c.id === state.editingConnId) : null;
  const hasExistingSlackBot = Boolean(editingConn && editingConn.kind === 'slack' && editingConn.meta?.authType === 'bot_token' && editingConn.meta?.hasSecret);

  document.getElementById('cred-wrap-slack-auth').hidden = !isSlack;
  document.getElementById('cred-wrap-slack-token').hidden = !isSlackBot;
  document.getElementById('cred-wrap-slack-signing').hidden = !isSlackBot;
  document.getElementById('cred-wrap-slack-channel').hidden = !isSlackBot;
  document.getElementById('cred-field-slack-token').required = isSlackBot && !hasExistingSlackBot;

  document.getElementById('cred-wrap-url').hidden = isSheets || kind === 'ai_gemini' || isSlackBot;
  document.getElementById('cred-field-url').required = !isSheets && !isAi && !isSlackBot && !state.editingConnId;
  document.getElementById('cred-wrap-token').hidden = isSheets || isAi || isSlackBot;
  document.getElementById('cred-wrap-chat').hidden = kind !== 'telegram';
  document.getElementById('cred-wrap-apikey').hidden = !isAi;
  document.getElementById('cred-wrap-model').hidden = !isAi;
  document.getElementById('cred-wrap-email').hidden = !isSheets;
  document.getElementById('cred-wrap-pem').hidden = !isSheets;
  document.getElementById('cred-wrap-sheet').hidden = !isSheets;
}

function renderCredentialsTab() {
  const host = document.getElementById('cred-rows');
  if (!host) return;
  const q = String(document.getElementById('cred-search')?.value || '').trim().toLowerCase();
  const filt = document.getElementById('cred-filter')?.value || 'all';
  const items = state.connections.filter(c => {
    if (filt !== 'all' && c.kind !== filt) return false;
    if (q && !`${c.name} ${c.kind} ${c.meta?.host || ''} ${c.meta?.defaultChannel || ''} ${c.meta?.clientEmail || ''} ${c.meta?.model || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
  if (!items.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', q || filt !== 'all' ? 'Không có kết nối phù hợp.' : 'Chưa có kết nối nào. Bấm "+ Thêm kết nối" để lưu Webhook, Google Sheets hoặc AI API Key.'));
    host.replaceChildren(empty);
    return;
  }

  host.replaceChildren(...items.map(c => {
    const vis = credVisual(c.kind);
    const row = el('div', 'n8n-row');
    const main = el('div', 'n8n-row-main');
    const iconDot = el('span', 'picker-app-icon');
    iconDot.style.width = '36px'; iconDot.style.height = '36px'; iconDot.style.background = vis.color;
    iconDot.append(makeIcon(vis.icon, 18));
    const text = el('div', 'n8n-row-text');
    const title = el('div', 'n8n-row-title');
    title.append(el('span', '', c.name), el('span', 'badge', vis.label));
    if (c.meta?.hasSecret) title.append(el('span', 'badge ok', 'AES-256-GCM'));
    const metaParts = [];
    if (c.kind === 'slack' && c.meta?.authType === 'bot_token') metaParts.push('Bot Token');
    if (c.kind === 'slack' && c.meta?.defaultChannel) metaParts.push(`Kênh: ${c.meta.defaultChannel}`);
    if (c.kind === 'slack' && c.meta?.hasSigningSecret) metaParts.push('Signing Secret');
    if (c.meta?.host) metaParts.push(c.meta.host);
    if (c.meta?.model) metaParts.push(`Model: ${c.meta.model}`);
    if (c.meta?.clientEmail) metaParts.push(c.meta.clientEmail);
    if (c.meta?.chatId) metaParts.push(`Chat: ${c.meta.chatId}`);
    metaParts.push(`Cập nhật ${formatDate(c.updatedAt || c.createdAt)}`);
    text.append(title, el('div', 'n8n-row-meta', metaParts.join(' · ')));
    main.append(iconDot, text);

    const right = el('div', 'n8n-row-right');
    right.append(el('span', `pill-chip ${c.usedByCount > 0 ? 'brand' : 'off'}`, `${c.usedByCount || 0} quy trình`));
    if (state.me?.canEdit) {
      const testBtn = el('button', 'btn-ghost btn-sm', 'Kiểm tra');
      testBtn.type = 'button';
      testBtn.addEventListener('click', async () => {
        testBtn.disabled = true;
        try {
          const res = await api(`/api/connections/${encodeURIComponent(c.id)}/test`, { method: 'POST' });
          toast(`✓ ${res.message} (${res.latencyMs} ms)`);
        } catch (err) { toast(`✗ ${err.message}`); }
        finally { testBtn.disabled = false; }
      });
      const editBtn = el('button', 'btn-ghost btn-sm', 'Sửa');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openCredDialog(c));
      const delBtn = el('button', 'btn-danger btn-sm', 'Xóa');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        const warnUsed = c.usedByCount > 0 ? ` Lưu ý: ${c.usedByCount} quy trình đang tham chiếu kết nối này.` : '';
        const ok = await showConfirmDialog({
          title: 'Xóa kết nối?',
          message: `Kết nối "${c.name}" sẽ bị xóa vĩnh viễn.${warnUsed}`,
          confirmLabel: 'Xóa kết nối',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        await api(`/api/connections/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        toast('Đã xóa kết nối.');
        await Promise.all([loadConnections(), loadOverview()]);
      });
      right.append(testBtn, editBtn, delBtn);
    }
    row.append(main, right);
    return row;
  }));
}

function openVarDialog(variable = null) {
  state.editingVarKey = variable?.key || null;
  const dialog = document.getElementById('var-dialog');
  document.getElementById('var-dialog-title').textContent = variable ? `Sửa biến: ${variable.key}` : 'Thêm biến môi trường';
  const keyInp = document.getElementById('var-key-input');
  keyInp.value = variable?.key || '';
  keyInp.disabled = Boolean(variable);
  document.getElementById('var-value-input').value = variable?.value ?? '';
  document.getElementById('var-desc-input').value = variable?.description || '';
  dialog.showModal();
  (variable ? document.getElementById('var-value-input') : keyInp).focus();
}

function renderVariablesTab() {
  const host = document.getElementById('var-rows');
  if (!host) return;
  const q = String(document.getElementById('var-search')?.value || '').trim().toLowerCase();
  const items = state.variables.filter(v => !q || `${v.key} ${v.value} ${v.description}`.toLowerCase().includes(q));
  if (!items.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', q ? 'Không tìm thấy biến phù hợp.' : 'Chưa có biến môi trường nào. Bấm "+ Thêm biến" để tạo biến dùng chung cho mọi quy trình.'));
    host.replaceChildren(empty);
    return;
  }

  host.replaceChildren(...items.map(v => {
    const row = el('div', 'n8n-row');
    const main = el('div', 'n8n-row-main');
    const text = el('div', 'n8n-row-text');
    const title = el('div', 'n8n-row-title');
    const keyPill = el('button', 'var-key-pill', v.key);
    keyPill.type = 'button';
    keyPill.title = `Bấm để copy {{vars.${v.key}}}`;
    keyPill.addEventListener('click', () => {
      navigator.clipboard?.writeText(`{{vars.${v.key}}}`).catch(() => {});
      toast(`Đã copy {{vars.${v.key}}}`);
    });
    title.append(keyPill, el('span', 'mono-code', v.value || '(trống)'));
    const meta = el('div', 'n8n-row-meta', `${v.description || 'Không có mô tả'} · Cập nhật ${formatDate(v.updatedAt)}${v.updatedBy ? ` bởi ${v.updatedBy}` : ''}`);
    text.append(title, meta);
    main.append(text);

    const right = el('div', 'n8n-row-right');
    if (state.me?.canEdit) {
      const editBtn = el('button', 'btn-ghost btn-sm', 'Sửa');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openVarDialog(v));
      const delBtn = el('button', 'btn-danger btn-sm', 'Xóa');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        const ok = await showConfirmDialog({
          title: 'Xóa biến môi trường?',
          message: `Biến "${v.key}" ({{vars.${v.key}}}) sẽ bị xóa khỏi workspace.`,
          confirmLabel: 'Xóa biến',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        await api(`/api/variables/${encodeURIComponent(v.key)}`, { method: 'DELETE' });
        toast('Đã xóa biến môi trường.');
        await Promise.all([loadVariables(), loadOverview()]);
      });
      right.append(editBtn, delBtn);
    }
    row.append(main, right);
    return row;
  }));
}

function renderTemplatesView() {
  const filterWrap = document.getElementById('template-filters');
  const groups = [
    ['all', 'Tất cả'],
    ['cybersma', 'CyberSMA (Desk / Pulse / IT)'],
    ['schedule', 'Theo lịch (Cron)'],
    ['webhook', 'Webhook & API'],
  ];
  filterWrap.replaceChildren(...groups.map(([id, label]) => {
    const btn = el('button', state.templateFilter === id ? 'btn-primary btn-sm' : 'btn-ghost btn-sm', label);
    btn.type = 'button';
    btn.addEventListener('click', () => { state.templateFilter = id; renderTemplatesView(); });
    return btn;
  }));

  const grid = document.getElementById('template-grid');
  const items = state.templates.filter(t => {
    if (state.templateFilter === 'all') return true;
    if (state.templateFilter === 'schedule') return t.triggerType === 'schedule';
    if (state.templateFilter === 'webhook') return t.triggerType === 'webhook';
    return ['desk.ticket.created', 'pulse.monitor.down', 'pulse.monitor.recovered', 'it_asset.ticket.created'].includes(t.triggerType);
  });
  grid.replaceChildren(...items.map(t => {
    const card = el('button', 'template-card');
    card.type = 'button';
    const badges = el('div', 'badges');
    badges.append(el('span', 'badge info', TRIGGER_LABELS[t.triggerType] || t.triggerType));
    card.append(badges, el('strong', '', t.name), el('p', '', t.description), renderAppStrip(t.graph?.nodes || []));
    card.addEventListener('click', () => {
      if (!state.me?.canEdit) { toast('Tài khoản Viewer chỉ có quyền xem.'); return; }
      openFlowInEditor({
        name: t.name,
        description: t.description,
        triggerType: t.triggerType,
        triggerConfig: structuredClone(t.triggerConfig || {}),
        enabled: true,
        graph: structuredClone(t.graph),
      });
    });
    return card;
  }));
}

function renderWebhooksView() {
  const host = document.getElementById('webhooks-list');
  const hooks = state.flows.filter(f => f.triggerType === 'webhook');
  if (!hooks.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', 'Chưa có quy trình nào dùng Incoming Webhook.'));
    host.replaceChildren(empty);
    return;
  }
  host.replaceChildren(...hooks.map(f => {
    const row = el('div', 'list-row');
    const left = el('div');
    const top = el('div', 'inline-row');
    top.append(el('span', 'badge info', f.flowCode), el('strong', '', f.name), el('span', f.enabled ? 'badge ok' : 'badge', f.enabled ? 'Active' : 'Inactive'));
    left.append(top, el('div', 'mono-code', `POST ${f.webhookUrl}`));
    left.lastChild.style.marginTop = '6px';
    const right = el('div', 'inline-row');
    const openBtn = el('button', 'btn-ghost btn-sm', 'Mở Editor');
    openBtn.type = 'button';
    openBtn.addEventListener('click', () => openFlowInEditor(f));
    right.append(openBtn);
    if (state.me?.canEdit) {
      const rotBtn = el('button', 'btn-primary btn-sm', 'Xoay token');
      rotBtn.type = 'button';
      rotBtn.addEventListener('click', async () => {
        const res = await api(`/api/flows/${encodeURIComponent(f.id)}/rotate-webhook`, { method: 'POST' });
        await navigator.clipboard?.writeText(res.webhookToken).catch(() => {});
        toast(`Token mới (đã copy): ${res.webhookToken.slice(0, 12)}...`);
      });
      right.append(rotBtn);
    }
    row.append(left, right);
    return row;
  }));
}

function colTypeBadge(type) {
  if (type === 'number') return '#';
  if (type === 'boolean') return '✓';
  if (type === 'date') return '📅';
  return 'T';
}

function openStoreDialog(store = null, opts = {}) {
  state.editingStoreId = store?.id || null;
  state.storeDialogCallback = typeof opts.onCreated === 'function' ? opts.onCreated : null;
  const dialog = document.getElementById('store-dialog');
  document.getElementById('store-dialog-title').textContent = store ? `Sửa bảng: ${store.name}` : 'Tạo bảng dữ liệu mới';
  document.getElementById('store-name-input').value = store?.name || '';
  document.getElementById('store-desc-input').value = store?.description || '';
  document.getElementById('store-cols-input').value = '';
  document.getElementById('store-init-cols-wrap').hidden = Boolean(store);
  dialog.showModal();
  document.getElementById('store-name-input').focus();
}

function renderStoresView() {
  const listView = document.getElementById('stores-list-view');
  const detailView = document.getElementById('store-detail-view');
  const host = document.getElementById('stores-rows');
  if (!listView || !detailView || !host) return;
  listView.hidden = Boolean(state.activeStoreId);
  detailView.hidden = !state.activeStoreId;
  if (state.activeStoreId) return;

  const q = String(document.getElementById('store-search')?.value || '').trim().toLowerCase();
  const items = state.stores.filter(s => !q || `${s.name} ${s.description}`.toLowerCase().includes(q));
  if (!items.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', q ? 'Không có bảng dữ liệu phù hợp.' : 'Chưa có bảng dữ liệu nào. Bấm "+ Tạo bảng dữ liệu" để tạo bảng nhiều cột kiểu Make.com.'));
    host.replaceChildren(empty);
    return;
  }

  host.replaceChildren(...items.map(s => {
    const row = el('div', 'n8n-row is-clickable');
    const main = el('div', 'n8n-row-main');
    const iconDot = el('span', 'picker-app-icon');
    iconDot.style.width = '36px'; iconDot.style.height = '36px'; iconDot.style.background = '#0e7490';
    iconDot.append(makeIcon('datastore', 18));
    const text = el('div', 'n8n-row-text');
    const title = el('div', 'n8n-row-title');
    title.append(el('span', '', s.name), el('span', 'badge', `${(s.columns || []).length} cột`));
    const metaParts = [`${s.recordCount || 0} dòng`];
    if (s.description) metaParts.push(s.description);
    metaParts.push(`Cập nhật ${formatDate(s.updatedAt || s.createdAt)}`);
    text.append(title, el('div', 'n8n-row-meta', metaParts.join(' · ')));
    main.append(iconDot, text);

    const right = el('div', 'n8n-row-right');
    right.append(el('span', `pill-chip ${s.usedByCount > 0 ? 'brand' : 'off'}`, `${s.usedByCount || 0} quy trình`));
    const openBtn = el('button', 'btn-ghost btn-sm', 'Mở bảng');
    openBtn.type = 'button';
    openBtn.addEventListener('click', ev => { ev.stopPropagation(); openStoreDetail(s.id); });
    right.append(openBtn);
    if (state.me?.canEdit) {
      const delBtn = el('button', 'btn-danger btn-sm', 'Xóa');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async ev => {
        ev.stopPropagation();
        const warnUsed = s.usedByCount > 0 ? ` Lưu ý: ${s.usedByCount} quy trình đang tham chiếu bảng này.` : '';
        const ok = await showConfirmDialog({
          title: 'Xóa bảng dữ liệu?',
          message: `Bảng "${s.name}" cùng toàn bộ ${s.recordCount || 0} dòng sẽ bị xóa vĩnh viễn.${warnUsed}`,
          confirmLabel: 'Xóa bảng',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        await api(`/api/stores/${encodeURIComponent(s.id)}`, { method: 'DELETE' });
        toast('Đã xóa bảng dữ liệu.');
        await loadStores();
      });
      right.append(delBtn);
    }
    row.append(main, right);
    row.addEventListener('click', () => openStoreDetail(s.id));
    return row;
  }));
}

async function openStoreDetail(storeId, { skipUrl = false } = {}) {
  try {
    const res = await api(`/api/stores/${encodeURIComponent(storeId)}/records?limit=1000`);
    state.activeStoreId = res.store.id;
    state.storeDraft = {
      store: res.store,
      rows: (res.records || []).map((r, i) => ({
        uid: `r_${i}_${r.key}`,
        origKey: r.key,
        key: r.key,
        data: { ...(r.data || {}) },
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        dirty: false,
        isNew: false,
        selected: false,
      })),
      deletedKeys: [],
      dirty: false,
    };
    const idx = state.stores.findIndex(s => s.id === res.store.id);
    if (idx >= 0) state.stores[idx] = res.store;
    else state.stores.unshift(res.store);
    if (!skipUrl) syncUrl(`/datastore/${encodeURIComponent(res.store.id)}`);
    renderStoresView();
    renderStoreGrid();
  } catch (err) {
    toast(err.message || 'Không tìm thấy bảng dữ liệu.');
    state.activeStoreId = null;
    state.storeDraft = null;
    renderStoresView();
  }
}

function syncStoreToolbar() {
  const draft = state.storeDraft;
  const canEdit = Boolean(state.me?.canEdit);
  const saveBtn = document.getElementById('store-save-btn');
  const discBtn = document.getElementById('store-discard-btn');
  const delBtn = document.getElementById('store-delete-selected-btn');
  const selectedCount = draft ? draft.rows.filter(r => r.selected).length : 0;
  if (saveBtn) saveBtn.disabled = !canEdit || !draft?.dirty;
  if (discBtn) discBtn.disabled = !canEdit || !draft?.dirty;
  if (delBtn) {
    delBtn.disabled = !canEdit || selectedCount === 0;
    delBtn.textContent = selectedCount > 0 ? `Xóa đã chọn (${selectedCount})` : 'Xóa đã chọn';
  }
  const usageEl = document.getElementById('store-detail-usage');
  if (usageEl && draft?.store) {
    usageEl.textContent = `${draft.rows.length} / 1.000 dòng · ${draft.store.usedByCount || 0} quy trình`;
    usageEl.className = `pill-chip ${draft.store.usedByCount > 0 ? 'brand' : 'off'}`;
  }
}

function renderStoreGrid() {
  const draft = state.storeDraft;
  const wrap = document.getElementById('store-grid-wrap');
  const nameEl = document.getElementById('store-detail-name');
  if (!wrap || !draft) return;
  if (nameEl) nameEl.textContent = draft.store.name;
  syncStoreToolbar();

  const canEdit = Boolean(state.me?.canEdit);
  const cols = draft.store.columns || [];
  const q = String(document.getElementById('store-rec-search')?.value || '').trim().toLowerCase();
  const visibleRows = draft.rows.filter(r => {
    if (!q) return true;
    if (String(r.key || '').toLowerCase().includes(q)) return true;
    return Object.values(r.data || {}).some(v => String(v ?? '').toLowerCase().includes(q));
  });

  const table = el('table', 'store-grid');
  const thead = document.createElement('thead');
  const hr = document.createElement('tr');

  const chkTh = el('th', 'store-chk-col');
  const allChk = el('input'); allChk.type = 'checkbox'; allChk.disabled = !canEdit || !visibleRows.length;
  allChk.checked = visibleRows.length > 0 && visibleRows.every(r => r.selected);
  allChk.addEventListener('change', () => {
    visibleRows.forEach(r => { r.selected = allChk.checked; });
    renderStoreGrid();
  });
  chkTh.append(allChk);
  hr.append(chkTh);

  const keyTh = document.createElement('th');
  keyTh.append(el('span', 'col-type-badge', '🔑'), el('span', '', 'key'));
  hr.append(keyTh);

  cols.forEach(c => {
    const th = document.createElement('th');
    th.append(el('span', 'col-type-badge', colTypeBadge(c.type)), el('span', '', c.name));
    if (canEdit) {
      const rmCol = el('button', 'col-rm-btn', '×');
      rmCol.type = 'button';
      rmCol.title = `Xóa cột "${c.name}"`;
      rmCol.addEventListener('click', async () => {
        const ok = await showConfirmDialog({
          title: `Xóa cột "${c.name}"?`,
          message: 'Cột sẽ bị ẩn khỏi cấu trúc bảng (dữ liệu đã lưu cũ vẫn an toàn cho đến khi ghi đè).',
          confirmLabel: 'Xóa cột',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        const nextCols = cols.filter(x => x.name !== c.name);
        const res = await api(`/api/stores/${encodeURIComponent(draft.store.id)}`, {
          method: 'PUT',
          body: JSON.stringify({ columns: nextCols }),
        });
        draft.store = res.store;
        renderStoreGrid();
        toast(`Đã xóa cột "${c.name}".`);
      });
      th.append(rmCol);
    }
    hr.append(th);
  });

  const updTh = document.createElement('th');
  updTh.textContent = 'updatedAt';
  hr.append(updTh);
  thead.append(hr);

  const tbody = document.createElement('tbody');
  if (!visibleRows.length) {
    const tr = document.createElement('tr');
    const td = el('td', 'muted store-empty-cell', q ? 'Không có dòng nào khớp bộ lọc.' : 'Bảng chưa có dữ liệu. Bấm "+ Thêm dòng" để nhập nhanh hoặc ghi từ quy trình.');
    td.colSpan = cols.length + 3;
    tr.append(td);
    tbody.append(tr);
  } else {
    visibleRows.forEach(rowObj => {
      const tr = document.createElement('tr');
      if (rowObj.dirty || rowObj.isNew) tr.className = 'is-dirty-row';

      const chkTd = el('td', 'store-chk-col');
      const chk = el('input'); chk.type = 'checkbox'; chk.checked = rowObj.selected; chk.disabled = !canEdit;
      chk.addEventListener('change', () => { rowObj.selected = chk.checked; syncStoreToolbar(); });
      chkTd.append(chk);
      tr.append(chkTd);

      const keyTd = document.createElement('td');
      const keyInp = el('input', 'cell-input mono');
      keyInp.value = rowObj.key;
      keyInp.placeholder = 'Tự sinh 16 ký tự nếu trống';
      keyInp.disabled = !canEdit;
      keyInp.addEventListener('input', () => {
        rowObj.key = keyInp.value;
        rowObj.dirty = true;
        draft.dirty = true;
        tr.classList.add('is-dirty-row');
        syncStoreToolbar();
      });
      keyTd.append(keyInp);
      tr.append(keyTd);

      cols.forEach(c => {
        const td = document.createElement('td');
        const val = rowObj.data[c.name];
        if (c.type === 'boolean') {
          const bSel = el('select', 'cell-input');
          bSel.disabled = !canEdit;
          [['', '—'], ['true', 'true'], ['false', 'false']].forEach(([v, l]) => {
            bSel.append(new Option(l, v, false, (val === true ? 'true' : (val === false ? 'false' : '')) === v));
          });
          bSel.addEventListener('change', () => {
            rowObj.data[c.name] = bSel.value === '' ? null : (bSel.value === 'true');
            rowObj.dirty = true; draft.dirty = true; tr.classList.add('is-dirty-row'); syncStoreToolbar();
          });
          td.append(bSel);
        } else {
          const inp = el('input', 'cell-input');
          inp.type = c.type === 'number' ? 'number' : (c.type === 'date' ? 'date' : 'text');
          if (c.type === 'number') inp.step = 'any';
          inp.value = val === null || val === undefined ? '' : String(val);
          inp.disabled = !canEdit;
          inp.addEventListener('input', () => {
            rowObj.data[c.name] = c.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
            rowObj.dirty = true; draft.dirty = true; tr.classList.add('is-dirty-row'); syncStoreToolbar();
          });
          td.append(inp);
        }
        tr.append(td);
      });

      const updTd = el('td', 'muted store-date-cell', rowObj.updatedAt ? formatDate(rowObj.updatedAt) : 'Mới');
      tr.append(updTd);
      tbody.append(tr);
    });
  }

  table.append(thead, tbody);
  wrap.replaceChildren(table);
}

function exportStoreCsv() {
  const draft = state.storeDraft;
  if (!draft) return;
  const cols = draft.store.columns || [];
  const header = ['key', ...cols.map(c => c.name), 'createdAt', 'updatedAt'];
  const esc = v => {
    const s = v === null || v === undefined ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.map(esc).join(',')];
  draft.rows.forEach(r => {
    lines.push([
      r.key,
      ...cols.map(c => r.data[c.name]),
      r.createdAt || '',
      r.updatedAt || '',
    ].map(esc).join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${draft.store.name.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'datastore'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Đã xuất CSV.');
}

function renderDatastoreView() {
  const host = document.getElementById('ds-list');
  if (!state.datastore.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', 'Chưa có khóa KV/TTL nào.'));
    host.replaceChildren(empty);
    return;
  }
  host.replaceChildren(...state.datastore.map(item => {
    const row = el('div', 'list-row');
    const left = el('div');
    left.append(
      el('strong', '', item.key),
      el('div', 'muted', `${JSON.stringify(item.value)}${item.expiresAt ? ` · hết hạn ${formatDate(item.expiresAt)}` : ' · không hết hạn'}`),
    );
    row.append(left);
    if (state.me?.canEdit) {
      const del = el('button', 'btn-danger btn-sm', 'Xóa');
      del.type = 'button';
      del.addEventListener('click', async () => {
        const ok = await showConfirmDialog({
          title: 'Xóa khóa Data Store?',
          message: `Khóa "${item.key}" sẽ bị xóa vĩnh viễn khỏi Bảng dữ liệu.`,
          confirmLabel: 'Xóa khóa',
          cancelLabel: 'Hủy',
          danger: true,
        });
        if (!ok) return;
        await api(`/api/datastore/${encodeURIComponent(item.key)}`, { method: 'DELETE' });
        toast('Đã xóa khóa.');
        await loadDatastore();
      });
      row.append(del);
    }
    return row;
  }));
}

function renderRunsView() {
  const clearBtn = document.getElementById('clear-runs-filter-btn');
  if (clearBtn) clearBtn.hidden = !state.runsFlowFilter;
  const stFilter = document.getElementById('runs-status-filter')?.value || 'all';
  const filtered = state.runs.filter(r => stFilter === 'all' || r.status === stFilter);
  const host = document.getElementById('runs-list');
  if (!filtered.length) {
    const empty = el('div', 'panel-card');
    empty.append(el('p', 'muted', stFilter === 'all' ? 'Chưa có lượt chạy nào trong 7 ngày gần nhất.' : 'Không có lượt chạy khớp trạng thái đã chọn.'));
    host.replaceChildren(empty);
    return;
  }
  host.replaceChildren(...filtered.map(r => {
    const card = el('div', 'run-card');
    const top = el('div', 'badges');
    top.append(statusBadge(r.status), el('strong', '', r.flowName || r.flowId), el('span', 'badge info', r.triggerSource), el('small', 'muted', `${r.durationMs} ms · ${formatDate(r.createdAt)}`));
    const targetFlow = state.flows.find(f => f.id === r.flowId);
    if (state.me?.canEdit && targetFlow) {
      const editBtn = el('button', 'btn-ghost btn-sm', 'Mở & Nạp Payload');
      editBtn.type = 'button';
      editBtn.style.marginLeft = 'auto';
      editBtn.addEventListener('click', () => loadRunPayloadToEditor(r, { openFlow: true }));
      top.append(editBtn);
    }
    card.append(top);
    if (r.errorMessage) card.append(el('div', 'muted', `Lỗi: ${r.errorMessage}`));
    const ul = el('ul', 'run-steps');
    (r.stepsLog || []).forEach(s => ul.append(el('li', '', `${s.nodeId || s.index + 1} (${s.name}): ${s.status} (${s.durationMs || 0} ms) — ${s.message}`)));
    card.append(ul);
    return card;
  }));
}

// --- Live Execution Animation & In-Editor History ---
function computeExecutedEdges(graph, stepsLog) {
  const statusByNode = new Map();
  (stepsLog || []).forEach(s => {
    if (s?.nodeId) statusByNode.set(s.nodeId, s.status === 'failed' ? 'failed' : 'success');
  });
  const map = new Map();
  (graph?.edges || []).forEach(edge => {
    if (edge.disabled) return;
    const srcExecuted = edge.source === 'trigger' || statusByNode.has(edge.source);
    const tgtStatus = statusByNode.get(edge.target);
    if (srcExecuted && tgtStatus) {
      map.set(edge.id, tgtStatus);
    }
  });
  return map;
}

function animateEdgeDot(edgeId, durationMs = 240) {
  return new Promise(resolve => {
    const svg = document.getElementById('canvas-edges');
    const pathEl = svg?.querySelector(`path[data-edge-id="${CSS.escape(edgeId)}"]`);
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') {
      setTimeout(resolve, 60);
      return;
    }
    const len = pathEl.getTotalLength();
    if (!len || !Number.isFinite(len)) {
      resolve();
      return;
    }
    const dot = svgEl('circle', { r: '5.5', class: 'flow-pulse-dot' });
    svg.append(dot);
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / durationMs);
      const pt = pathEl.getPointAtLength(p * len);
      dot.setAttribute('cx', String(pt.x));
      dot.setAttribute('cy', String(pt.y));
      if (p < 1) requestAnimationFrame(tick);
      else {
        dot.remove();
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
}

async function replayExecutionAnimation(graph, res) {
  const steps = Array.isArray(res?.stepsLog) ? res.stepsLog : [];
  if (!steps.length) {
    state.execAnim.executedEdges = new Map();
    renderEditorCanvas();
    return;
  }
  const myToken = state.execAnim.token + 1;
  state.execAnim.token = myToken;
  const revealed = new Set();
  const executedEdges = new Map();
  state.execAnim.revealedNodeIds = revealed;
  state.execAnim.executedEdges = executedEdges;
  state.execAnim.activeNodeId = null;
  state.execAnim.activeEdgeId = null;
  renderEditorCanvas();

  const seenNodes = new Set(['trigger']);
  for (const step of steps) {
    if (state.execAnim.token !== myToken) return;
    const nodeId = step?.nodeId;
    if (!nodeId) continue;
    const incoming = (graph?.edges || []).find(e => !e.disabled && e.target === nodeId && seenNodes.has(e.source));
    if (incoming) {
      state.execAnim.activeEdgeId = incoming.id;
      renderEdgesOnly();
      await animateEdgeDot(incoming.id, 240);
      if (state.execAnim.token !== myToken) return;
      executedEdges.set(incoming.id, step.status === 'failed' ? 'failed' : 'success');
      state.execAnim.activeEdgeId = null;
    }
    state.execAnim.activeNodeId = nodeId;
    revealed.add(nodeId);
    seenNodes.add(nodeId);
    renderEditorCanvas();
    await new Promise(r => setTimeout(r, 180));
  }
  if (state.execAnim.token !== myToken) return;
  state.execAnim.activeNodeId = null;
  state.execAnim.activeEdgeId = null;
  state.execAnim.revealedNodeIds = null;
  renderEditorCanvas();
}

function renderHistoryBanner() {
  const banner = document.getElementById('editor-history-banner');
  if (!banner) return;
  if (!state.viewingRunId || !state.lastTestResult) {
    banner.hidden = true;
    return;
  }
  const run = state.historyRuns.find(r => r.id === state.viewingRunId);
  const txt = document.getElementById('history-banner-text');
  if (txt) {
    const label = run ? `${run.status.toUpperCase()} · ${run.durationMs} ms · ${formatDate(run.createdAt)}` : state.lastTestResult.status;
    txt.textContent = `Đang xem lại lượt chạy: ${label}`;
  }
  banner.hidden = false;
}

async function loadEditorHistory() {
  if (!state.draftFlow?.id) {
    state.historyRuns = [];
    renderEditorHistory();
    return;
  }
  const flowId = state.draftFlow.id;
  try {
    const res = await api(`/api/runs?flowId=${encodeURIComponent(flowId)}&limit=30`);
    if (state.draftFlow?.id !== flowId) return;
    state.historyRuns = res?.runs || [];
  } catch (err) {
    toast(err.message);
  }
  renderEditorHistory();
}

function renderHistoryDrawer() {
  const drawer = document.getElementById('editor-history-drawer');
  if (!drawer) return;
  drawer.hidden = !state.historyOpen;
  if (state.historyOpen) renderEditorHistory();
}

function renderEditorHistory() {
  const list = document.getElementById('history-runs-list');
  const sub = document.getElementById('history-drawer-subtitle');
  if (!list) return;
  if (sub) {
    sub.textContent = state.draftFlow?.id
      ? `${state.historyRuns.length} lượt chạy · 7 ngày gần nhất`
      : 'Lưu quy trình để xem lịch sử';
  }
  const stFilter = document.getElementById('history-status-filter')?.value || 'all';
  const items = state.historyRuns.filter(r => stFilter === 'all' || r.status === stFilter);
  if (!items.length) {
    list.replaceChildren(el('p', 'muted history-empty', stFilter === 'all' ? 'Chưa có lượt chạy nào.' : 'Không có lượt chạy khớp bộ lọc.'));
    return;
  }
  list.replaceChildren(...items.map(r => {
    const card = el('div', `history-item${state.viewingRunId === r.id ? ' is-active' : ''}`);
    const top = el('div', 'history-item-top');
    top.append(statusBadge(r.status), el('span', 'badge info', r.triggerSource || 'run'), el('small', 'muted', `${r.durationMs} ms`));
    const meta = el('div', 'history-item-meta', `${formatDate(r.createdAt)} · ${(r.stepsLog || []).length} bước`);
    card.append(top, meta);
    if (r.errorMessage) card.append(el('div', 'history-item-err', r.errorMessage));
    if (state.me?.canEdit) {
      const actions = el('div', 'history-item-actions');
      const loadBtn = el('button', 'btn-ghost btn-sm', 'Nạp & Sửa');
      loadBtn.type = 'button';
      loadBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        loadRunPayloadToEditor(r);
      });
      actions.append(loadBtn);
      card.append(actions);
    }
    card.addEventListener('click', () => inspectHistoricalRun(r));
    return card;
  }));
}

async function inspectHistoricalRun(run, { skipUrl = false } = {}) {
  if (!run || !state.draftFlow) return;
  state.viewingRunId = run.id;
  state.latestRunPayload = run.triggerPayload && typeof run.triggerPayload === 'object' ? structuredClone(run.triggerPayload) : {};
  state.lastTestResult = {
    ok: run.status !== 'failed',
    status: run.status,
    durationMs: run.durationMs,
    stepsLog: run.stepsLog || [],
    errorMessage: run.errorMessage || '',
    fromHistory: true,
  };
  if (!skipUrl && state.draftFlow?.id) {
    syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: true, runId: run.id }), { replace: true });
  }
  renderHistoryBanner();
  renderEditorHistory();
  if (state.selection) renderInspectorDrawer();
  await replayExecutionAnimation(ensureGraph(state.draftFlow), state.lastTestResult);
  if (state.selection) renderInspectorDrawer();
}

function loadRunPayloadToEditor(run, { openFlow = false } = {}) {
  if (!run) return;
  if (openFlow) {
    const flow = state.flows.find(f => f.id === run.flowId);
    if (!flow) {
      toast('Không tìm thấy quy trình gốc.');
      return;
    }
    openFlowInEditor(flow, { skipAutoLatest: true });
  }
  if (!state.draftFlow) return;
  const payload = run.triggerPayload && typeof run.triggerPayload === 'object' && !Array.isArray(run.triggerPayload)
    ? structuredClone(run.triggerPayload)
    : {};
  if (Object.keys(payload).length > 0) {
    setSamplePayloadForFlow(state.draftFlow, payload);
  }
  state.latestRunPayload = payload;
  state.lastTestResult = {
    ok: run.status !== 'failed',
    status: run.status,
    durationMs: run.durationMs,
    stepsLog: run.stepsLog || [],
    errorMessage: run.errorMessage || '',
    fromHistory: true,
  };
  state.viewingRunId = null;
  state.execAnim.executedEdges = computeExecutedEdges(ensureGraph(state.draftFlow), run.stepsLog || []);
  state.selection = { kind: 'trigger', id: 'trigger' };
  if (state.draftFlow?.id) {
    syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: state.historyOpen, runId: null }), { replace: true });
  }
  renderHistoryBanner();
  renderEditorHistory();
  renderEditorTopBars();
  renderEditorCanvas();
  renderInspectorDrawer();
  toast('Đã nạp Payload từ lịch sử chạy vào quy trình để chỉnh sửa.');
}

// --- Fullscreen Make.com Scenario Editor ---
function getNodeRunResult(nodeId) {
  if (!state.lastTestResult?.stepsLog) return null;
  const matches = state.lastTestResult.stepsLog.filter(s => s.nodeId === nodeId);
  return matches.length ? matches[matches.length - 1] : null;
}

function edgeFilterCount(filter) {
  if (!filter || typeof filter !== 'object') return 0;
  if (Array.isArray(filter.groups)) {
    return filter.groups.reduce((sum, g) => sum + (Array.isArray(g) ? g.filter(r => r && String(r.field || '').trim()).length : 0), 0);
  }
  return String(filter.field || '').trim() ? 1 : 0;
}

function edgeHasFilter(filter) {
  return edgeFilterCount(filter) > 0;
}

function renderEdgesOnly() {
  const edgesSvg = document.getElementById('canvas-edges');
  const pillsWrap = document.getElementById('canvas-edge-pills');
  edgesSvg.replaceChildren();
  pillsWrap.replaceChildren();
  if (!state.draftFlow) return;
  const g = ensureGraph(state.draftFlow);

  const posOf = id => (id === 'trigger' ? g.triggerUi : g.nodes.find(n => n.id === id)?.ui || null);

  g.edges.forEach(edge => {
    const p1 = posOf(edge.source);
    const p2 = posOf(edge.target);
    if (!p1 || !p2) return;
    const x1 = p1.x + BUBBLE_CENTER_X + 37;
    const y1 = p1.y + BUBBLE_CENTER_Y;
    const x2 = p2.x + BUBBLE_CENTER_X - 37;
    const y2 = p2.y + BUBBLE_CENTER_Y;
    const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
    const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    const isSel = state.selection?.kind === 'edge' && state.selection.id === edge.id;
    const hasFilter = edgeHasFilter(edge.filter);
    const execEdgeStatus = state.execAnim.executedEdges?.get(edge.id) || '';
    const isEdgeActive = state.execAnim.activeEdgeId === edge.id;
    const isEdgeRunning = state.isRunningFlow && !edge.disabled;
    const cls = `canvas-edge-path${isSel ? ' is-selected' : ''}${edge.disabled ? ' is-disabled' : ''}${edge.isFallback ? ' is-fallback' : ''}${edge.isErrorRoute ? ' is-error' : ''}${isEdgeRunning ? ' is-running' : ''}${isEdgeActive ? ' is-active-flow' : ''}${execEdgeStatus === 'success' ? ' is-executed-ok' : ''}${execEdgeStatus === 'failed' ? ' is-executed-err' : ''}`;
    const path = svgEl('path', { d, class: cls, 'data-edge-id': edge.id });
    path.addEventListener('click', ev => {
      ev.stopPropagation();
      state.selection = { kind: 'edge', id: edge.id };
      renderEdgesOnly();
      renderInspectorDrawer();
    });
    edgesSvg.append(path);

    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const group = el('div', `edge-pill-group${isSel ? ' is-selected' : ''}`);
    group.style.left = `${mx}px`;
    group.style.top = `${my}px`;

    const pill = el('button', `edge-pill${isSel ? ' is-selected' : ''}${edge.disabled ? ' is-disabled' : ''}${hasFilter ? ' has-filter' : ''}${edge.isFallback ? ' is-fallback' : ''}${edge.isErrorRoute ? ' is-error' : ''}`);
    pill.type = 'button';
    if (edge.disabled) pill.textContent = '⏸ Tạm tắt';
    else if (edge.isErrorRoute) pill.textContent = '⚠ Khi lỗi';
    else if (edge.isFallback) pill.textContent = '↪ Fallback';
    else if (hasFilter) pill.textContent = `⧩ ${edge.label || `${edgeFilterCount(edge.filter)} điều kiện`}`;
    else if (edge.label) pill.textContent = edge.label;
    else pill.append(makeIcon('filter', 11));

    pill.addEventListener('click', ev => {
      ev.stopPropagation();
      state.selection = { kind: 'edge', id: edge.id };
      renderEdgesOnly();
      renderInspectorDrawer();
    });
    group.append(pill);

    if (state.me?.canEdit) {
      const toggleEdgeBtn = el('button', `edge-toggle-btn${edge.disabled ? ' is-disabled' : ''}`);
      toggleEdgeBtn.type = 'button';
      toggleEdgeBtn.title = edge.disabled ? 'Bật lại dây nối' : 'Tạm tắt dây nối';
      toggleEdgeBtn.setAttribute('aria-label', toggleEdgeBtn.title);
      toggleEdgeBtn.append(makeIcon(edge.disabled ? 'play' : 'pause', 10));
      toggleEdgeBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        edge.disabled = !edge.disabled;
        setDirty(true);
        renderEdgesOnly();
        renderInspectorDrawer();
        toast(edge.disabled ? 'Đã tạm tắt dây nối.' : 'Đã bật lại dây nối.');
      });
      group.append(toggleEdgeBtn);

      const delEdgeBtn = el('button', 'edge-del-btn');
      delEdgeBtn.type = 'button';
      delEdgeBtn.title = 'Xóa dây nối';
      delEdgeBtn.setAttribute('aria-label', 'Xóa dây nối');
      delEdgeBtn.append(makeIcon('close', 11));
      delEdgeBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        g.edges = g.edges.filter(e => e.id !== edge.id);
        if (state.selection?.kind === 'edge' && state.selection.id === edge.id) state.selection = null;
        setDirty(true);
        renderEdgesOnly();
        renderInspectorDrawer();
        toast('Đã xóa dây nối.');
      });
      group.append(delEdgeBtn);
    }
    pillsWrap.append(group);
  });
}

function duplicateNode(nodeId) {
  if (!state.draftFlow || !state.me?.canEdit) return;
  const g = ensureGraph(state.draftFlow);
  const orig = g.nodes.find(n => n.id === nodeId);
  if (!orig) return;
  const copy = structuredClone(orig);
  copy.id = nextNodeId(g);
  copy.name = `${orig.name || 'Module'} (bản sao)`;
  copy.ui = {
    x: Math.min(2420, (orig.ui?.x || 200) + 36),
    y: Math.min(1340, (orig.ui?.y || 200) + 36),
  };
  g.nodes.push(copy);
  state.selection = { kind: 'node', id: copy.id };
  setDirty(true);
  renderEditorTopBars();
  renderEditorCanvas();
  renderInspectorDrawer();
  toast('Đã nhân bản module.');
}

function deleteNode(nodeId) {
  if (!state.draftFlow || !state.me?.canEdit) return;
  const g = ensureGraph(state.draftFlow);
  const node = g.nodes.find(n => n.id === nodeId);
  if (!node) return;
  g.nodes = g.nodes.filter(n => n.id !== node.id);
  g.edges = g.edges.filter(e => e.source !== node.id && e.target !== node.id);
  if (state.selection?.kind === 'node' && state.selection.id === node.id) state.selection = null;
  setDirty(true);
  renderEditorTopBars();
  renderEditorCanvas();
  renderInspectorDrawer();
  toast('Đã xóa module.');
}

function makeModuleBubble({ id, name, sub, color, iconName, pos, isTrigger = false }) {
  const isSel = state.selection && state.selection.id === id && state.selection.kind === (isTrigger ? 'trigger' : 'node');
  const isStepActive = isTrigger ? state.isRunningFlow : state.execAnim.activeNodeId === id;
  const wrap = el('div', `node-wrap${isSel ? ' is-selected' : ''}${isStepActive ? ' is-running-step' : ''}`);
  wrap.style.left = `${pos.x}px`;
  wrap.style.top = `${pos.y}px`;

  if (!isTrigger) {
    const bar = el('div', 'node-hover-bar');
    bar.addEventListener('pointerdown', ev => ev.stopPropagation());

    const cfgBtn = el('button', 'node-bar-btn');
    cfgBtn.type = 'button';
    cfgBtn.title = 'Cấu hình module';
    cfgBtn.append(makeIcon('settings', 13));
    cfgBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      state.selection = { kind: 'node', id };
      renderEditorCanvas();
      renderInspectorDrawer();
    });
    bar.append(cfgBtn);

    if (state.me?.canEdit) {
      const dupBtn = el('button', 'node-bar-btn');
      dupBtn.type = 'button';
      dupBtn.title = 'Nhân bản module';
      dupBtn.append(makeIcon('copy', 13));
      dupBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        duplicateNode(id);
      });

      const delBtn = el('button', 'node-bar-btn danger');
      delBtn.type = 'button';
      delBtn.title = 'Xóa module';
      delBtn.append(makeIcon('trash', 13));
      delBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        deleteNode(id);
      });
      bar.append(dupBtn, delBtn);
    }
    wrap.append(bar);
  }

  const bubble = el('div', 'node-bubble');
  bubble.style.background = color;
  bubble.append(makeIcon(iconName, 31));

  if (!isTrigger) {
    const showResult = !state.execAnim.revealedNodeIds || state.execAnim.revealedNodeIds.has(id);
    const runRes = showResult ? getNodeRunResult(id) : null;
    if (runRes) {
      const symbol = runRes.status === 'success' ? '✓' : runRes.status === 'failed' ? '✗' : '–';
      const dot = el('span', `node-status-dot ${runRes.status}`, symbol);
      dot.title = `${runRes.status} · ${runRes.durationMs} ms`;
      bubble.append(dot);
    }
  }

  if (state.me?.canEdit) {
    const addBtn = el('button', 'node-add-btn');
    addBtn.type = 'button';
    addBtn.title = 'Thêm module nối tiếp';
    addBtn.append(makeIcon('plus', 13));
    addBtn.addEventListener('pointerdown', ev => ev.stopPropagation());
    addBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      openAppPicker(id);
    });
    bubble.append(addBtn);
  }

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
    pos.x = Math.max(30, Math.min(2420, Math.round(origX + dx)));
    pos.y = Math.max(70, Math.min(1340, Math.round(origY + dy)));
    wrap.style.left = `${pos.x}px`;
    wrap.style.top = `${pos.y}px`;
    renderEdgesOnly();
  });
  bubble.addEventListener('pointerup', ev => {
    if (!dragging) return;
    dragging = false;
    bubble.releasePointerCapture(ev.pointerId);
    if (moved) {
      setDirty(true);
    } else {
      state.selection = { kind: isTrigger ? 'trigger' : 'node', id };
      renderEditorCanvas();
      renderInspectorDrawer();
    }
  });

  wrap.append(bubble, el('div', 'node-label', name));
  if (sub) wrap.append(el('div', 'node-sub', sub));
  return wrap;
}

function renderEditorCanvas() {
  const stage = document.getElementById('editor-stage');
  const nodesWrap = document.getElementById('canvas-nodes');
  const startEmpty = document.getElementById('editor-start-empty');
  stage.style.transform = `scale(${state.zoom})`;
  document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;

  if (!state.draftFlow) return;
  const g = ensureGraph(state.draftFlow);
  if (g.nodes.length === 0) {
    nodesWrap.replaceChildren();
    document.getElementById('canvas-edges').replaceChildren();
    document.getElementById('canvas-edge-pills').replaceChildren();
    startEmpty.hidden = false;
    return;
  }
  startEmpty.hidden = true;

  const isSched = state.draftFlow.triggerType === 'schedule';
  const trigIcon = isSched ? 'clock' : (state.draftFlow.triggerType === 'webhook' ? 'webhooks' : 'bolt');
  const items = [
    makeModuleBubble({
      id: 'trigger',
      name: triggerSummaryText(state.draftFlow),
      sub: 'Trigger',
      color: '#f38020',
      iconName: trigIcon,
      pos: g.triggerUi,
      isTrigger: true,
    }),
    ...g.nodes.map(n => {
      const app = appOfType(n.type, n);
      const showResult = !state.execAnim.revealedNodeIds || state.execAnim.revealedNodeIds.has(n.id);
      const runRes = showResult ? getNodeRunResult(n.id) : null;
      return makeModuleBubble({
        id: n.id,
        name: n.name || app.name,
        sub: runRes ? `${runRes.durationMs} ms` : app.name,
        color: app.color,
        iconName: app.icon,
        pos: n.ui,
        isTrigger: false,
      });
    }),
  ];
  nodesWrap.replaceChildren(...items);
  renderEdgesOnly();
}

function renderEditorTopBars() {
  if (!state.draftFlow) return;
  const canEdit = Boolean(state.me?.canEdit);
  const nameInp = document.getElementById('editor-name-input');
  nameInp.value = state.draftFlow.name || 'Quy trình mới';
  nameInp.disabled = !canEdit;

  const trigIcon = document.getElementById('editor-trigger-chip-icon');
  trigIcon.replaceChildren(makeIcon(state.draftFlow.triggerType === 'schedule' ? 'clock' : (state.draftFlow.triggerType === 'webhook' ? 'webhooks' : 'bolt'), 14));
  document.getElementById('editor-trigger-chip-label').textContent = triggerSummaryText(state.draftFlow);

  const sw = document.getElementById('editor-active-switch');
  sw.checked = Boolean(state.draftFlow.enabled);
  sw.disabled = !canEdit;
  document.getElementById('editor-active-label').textContent = state.draftFlow.enabled ? 'Bật' : 'Tắt';

  const hasModules = ensureGraph(state.draftFlow).nodes.length > 0;
  document.getElementById('editor-delete-btn').disabled = !canEdit || !state.draftFlow.id;
  document.getElementById('editor-run-btn').disabled = !canEdit || !hasModules;
  document.getElementById('editor-save-btn').disabled = !canEdit;
  document.getElementById('dock-add-btn').disabled = !canEdit;
}

function renderEditor() {
  if (!state.draftFlow) { switchView('scenarios'); return; }
  renderEditorTopBars();
  renderEditorCanvas();
  renderInspectorDrawer();
}

function autoLayoutGraph() {
  if (!state.draftFlow) return;
  const g = ensureGraph(state.draftFlow);
  g.triggerUi = { x: 140, y: 240 };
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
      if (!levels.has(next)) { levels.set(next, lv + 1); queue.push(next); }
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
    const baseY = 240 - ((list.length - 1) * 165) / 2;
    list.forEach((n, idx) => {
      n.ui = { x: 140 + lv * 220, y: Math.max(95, Math.round(baseY + idx * 165)) };
    });
  }
  setDirty(true);
  renderEditorCanvas();
}

// --- 3-Column Make.com App & Module Picker ---
function openAppPicker(sourceId = null) {
  if (!state.me?.canEdit || !state.draftFlow) return;
  state.picker.open = true;
  state.picker.sourceId = sourceId;
  state.picker.selectedAppId = null;
  state.picker.search = '';
  document.getElementById('picker-search').value = '';
  document.getElementById('picker-backdrop').hidden = false;
  document.getElementById('app-picker').hidden = false;
  renderAppPicker();
  setTimeout(() => document.getElementById('picker-search')?.focus(), 20);
}

function closeAppPicker() {
  state.picker.open = false;
  const bd = document.getElementById('picker-backdrop');
  const pk = document.getElementById('app-picker');
  if (bd) bd.hidden = true;
  if (pk) pk.hidden = true;
}

function addModulePresetToGraph(app, mod) {
  if (!state.draftFlow || !state.me?.canEdit) return;
  const g = ensureGraph(state.draftFlow);
  let sourceId = state.picker.sourceId;
  if (!sourceId && g.nodes.length > 0) sourceId = g.nodes[g.nodes.length - 1].id;
  if (!sourceId && g.nodes.length === 0) sourceId = 'trigger';

  const srcPos = sourceId === 'trigger'
    ? g.triggerUi
    : (g.nodes.find(n => n.id === sourceId)?.ui || g.triggerUi);
  const siblings = sourceId ? g.edges.filter(e => e.source === sourceId).length : 0;
  const id = nextNodeId(g);
  const node = {
    id,
    type: mod.type,
    name: mod.name,
    ui: {
      x: Math.max(80, Math.min(2380, srcPos.x + 220)),
      y: Math.max(95, Math.min(1300, srcPos.y + (siblings ? siblings * 145 : 0))),
    },
    onError: 'stop',
    config: structuredClone(mod.config || {}),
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
  closeAppPicker();
  setDirty(true);
  state.selection = { kind: 'node', id: node.id };
  renderEditorTopBars();
  renderEditorCanvas();
  renderInspectorDrawer();
  toast(`Đã thêm ${app.name} → ${mod.name}`);
}

function renderAppPicker() {
  // Left categories
  const catsEl = document.getElementById('picker-cats');
  catsEl.replaceChildren(...PICKER_CATEGORIES.map(c => {
    const b = el('button', `picker-cat-btn${state.picker.category === c.id && !state.picker.search ? ' is-active' : ''}`);
    b.type = 'button';
    b.append(makeIcon(c.icon, 15), el('span', '', c.label));
    b.addEventListener('click', () => {
      state.picker.category = c.id;
      state.picker.selectedAppId = null;
      state.picker.search = '';
      document.getElementById('picker-search').value = '';
      renderAppPicker();
    });
    return b;
  }));

  // Right quick-tools circle strip (Make.com style)
  const quickEl = document.getElementById('picker-quick');
  quickEl.replaceChildren(...QUICK_APP_IDS.map(appId => {
    const app = APP_CATALOG.find(a => a.id === appId);
    if (!app) return el('span');
    const qb = el('button', 'quick-tool-btn');
    qb.type = 'button';
    qb.style.background = app.color;
    qb.title = app.name;
    qb.append(makeIcon(app.icon, 16));
    qb.addEventListener('click', () => {
      state.picker.selectedAppId = app.id;
      state.picker.search = '';
      document.getElementById('picker-search').value = '';
      renderAppPicker();
    });
    return qb;
  }));

  const headerEl = document.getElementById('picker-header');
  const listEl = document.getElementById('picker-list');
  const q = state.picker.search.trim().toLowerCase();

  // Search mode: show matching modules across all apps immediately
  if (q) {
    headerEl.replaceChildren(el('span', '', `Kết quả tìm kiếm cho "${state.picker.search}"`));
    const matches = [];
    APP_CATALOG.forEach(app => {
      app.modules.forEach(mod => {
        if (`${app.name} ${app.desc} ${mod.name} ${mod.desc} ${mod.type}`.toLowerCase().includes(q)) {
          matches.push({ app, mod });
        }
      });
    });
    if (!matches.length) {
      listEl.replaceChildren(el('p', 'muted', 'Không tìm thấy ứng dụng hoặc module phù hợp.'));
      return;
    }
    listEl.replaceChildren(...matches.map(({ app, mod }) => {
      const row = el('button', 'picker-row');
      row.type = 'button';
      const icon = el('span', 'picker-app-icon'); icon.style.background = app.color; icon.append(makeIcon(app.icon, 19));
      const info = el('div', 'picker-row-info');
      info.append(el('strong', '', mod.name), el('small', '', `${app.name} · ${mod.desc}`));
      row.append(icon, info, el('span', 'picker-kind-badge', mod.kind));
      row.addEventListener('click', () => addModulePresetToGraph(app, mod));
      return row;
    }));
    return;
  }

  // Level 2: Drill-down into a specific App's modules
  if (state.picker.selectedAppId) {
    const app = APP_CATALOG.find(a => a.id === state.picker.selectedAppId);
    if (app) {
      const backBtn = el('button', 'picker-back-btn', '← Quay lại');
      backBtn.type = 'button';
      backBtn.addEventListener('click', () => { state.picker.selectedAppId = null; renderAppPicker(); });
      headerEl.replaceChildren(backBtn, el('span', '', `${app.name} (${app.modules.length} module)`));
      listEl.replaceChildren(...app.modules.map(mod => {
        const row = el('button', 'picker-row');
        row.type = 'button';
        const icon = el('span', 'picker-app-icon'); icon.style.background = app.color; icon.append(makeIcon(app.icon, 19));
        const info = el('div', 'picker-row-info');
        info.append(el('strong', '', mod.name), el('small', '', mod.desc));
        row.append(icon, info, el('span', 'picker-kind-badge', mod.kind));
        row.addEventListener('click', () => addModulePresetToGraph(app, mod));
        return row;
      }));
      return;
    }
  }

  // Level 1: App list for selected category
  const cat = PICKER_CATEGORIES.find(c => c.id === state.picker.category) || PICKER_CATEGORIES[1];
  const apps = APP_CATALOG.filter(app => {
    if (cat.id === 'all') return true;
    if (cat.id === 'starred') return state.starredApps.includes(app.id);
    return app.cats.includes(cat.id);
  });
  headerEl.replaceChildren(el('span', '', `${cat.label} (${apps.length})`));
  if (!apps.length) {
    listEl.replaceChildren(el('p', 'muted', 'Chưa có ứng dụng nào trong danh mục này. Bấm ★ bên cạnh ứng dụng để ghim.'));
    return;
  }
  listEl.replaceChildren(...apps.map(app => {
    const row = el('div', 'picker-row');
    row.style.padding = '4px 6px';
    const mainBtn = el('button', 'picker-row');
    mainBtn.type = 'button';
    mainBtn.style.padding = '6px 6px';
    const icon = el('span', 'picker-app-icon'); icon.style.background = app.color; icon.append(makeIcon(app.icon, 19));
    const info = el('div', 'picker-row-info');
    info.append(el('strong', '', app.name), el('small', '', `${app.modules.length} module · ${app.desc}`));
    mainBtn.append(icon, info);
    mainBtn.addEventListener('click', () => {
      state.picker.selectedAppId = app.id;
      renderAppPicker();
    });

    const isStar = state.starredApps.includes(app.id);
    const starBtn = el('button', `picker-star-btn${isStar ? ' is-starred' : ''}`, isStar ? '★' : '☆');
    starBtn.type = 'button';
    starBtn.title = isStar ? 'Bỏ ghim' : 'Ghim ứng dụng';
    starBtn.addEventListener('click', ev => { ev.stopPropagation(); toggleStarApp(app.id); });

    row.append(mainBtn, starBtn);
    return row;
  }));
}

// --- n8n-Style Split Data Mapper: Dynamic Upstream JSON Tree, Drag-and-Drop & Visual KV Builder ---
function getUpstreamInfo(graph, targetId, targetKind = 'node') {
  const edges = graph?.edges || [];
  const nodeMap = new Map((graph?.nodes || []).map(n => [n.id, n]));
  const startNode = targetKind === 'edge'
    ? edges.find(e => e.id === targetId)?.source
    : targetId;
  if (!startNode || startNode === 'trigger') {
    return { nodes: [], hasIterator: false, hasErrorRoute: false, setVarKeys: [] };
  }

  const visited = new Set();
  const ordered = [];
  let hasIterator = false;
  let hasErrorRoute = false;
  const setVarKeys = new Set();

  if (targetKind === 'edge') {
    const ed = edges.find(e => e.id === targetId);
    if (ed?.isErrorRoute) hasErrorRoute = true;
  }

  function walk(curId) {
    for (const e of edges) {
      if (e.target !== curId) continue;
      if (e.isErrorRoute) hasErrorRoute = true;
      if (e.source === 'trigger' || visited.has(e.source)) continue;
      visited.add(e.source);
      const node = nodeMap.get(e.source);
      if (!node) continue;
      if (node.type === 'iterator') hasIterator = true;
      if (node.type === 'set_variable' && node.config?.vars && typeof node.config.vars === 'object') {
        Object.keys(node.config.vars).forEach(k => setVarKeys.add(k));
      }
      walk(e.source);
      ordered.push(node);
    }
  }

  if (targetKind === 'edge') {
    const srcNode = nodeMap.get(startNode);
    if (srcNode && !visited.has(srcNode.id)) {
      visited.add(srcNode.id);
      if (srcNode.type === 'iterator') hasIterator = true;
      if (srcNode.type === 'set_variable' && srcNode.config?.vars && typeof srcNode.config.vars === 'object') {
        Object.keys(srcNode.config.vars).forEach(k => setVarKeys.add(k));
      }
      walk(srcNode.id);
      ordered.push(srcNode);
    }
  } else {
    walk(startNode);
  }
  return { nodes: ordered, hasIterator, hasErrorRoute, setVarKeys: [...setVarKeys] };
}

function inferNodeOutputSchema(node) {
  const cfg = node?.config || {};
  switch (node?.type) {
    case 'transform': return cfg.output && typeof cfg.output === 'object' ? cfg.output : {};
    case 'set_variable': return cfg.vars && typeof cfg.vars === 'object' ? cfg.vars : {};
    case 'date_time': return { iso: '2026-12-29T08:00:00Z', viDate: '29/12/2026', viDateTime: '08:00 29/12/2026', dateOnly: '2026-12-29', unix: 0 };
    case 'text_parser': return cfg.operation === 'split' ? { items: ['a', 'b'], count: 2, text: '' } : { text: '', value: '', matched: true };
    case 'datastore': return { exists: true, key: cfg.key || '', value: '' };
    case 'iterator': return { count: 0, truncated: false };
    case 'aggregator': return { count: 0, text: '', items: [] };
    case 'send_email': return { to: cfg.to || '', subject: cfg.subject || '', provider: 'm365_graph' };
    case 'it_asset_ticket': return { id: '', ticketCode: 'TCK-2026-0001', title: cfg.title || '' };
    case 'it_asset_lookup': return { found: true, count: 1, employee: { employeeId: '', fullName: '', email: '', department: '', jobTitle: '', status: 'ACTIVE', laptops: [] } };
    case 'docs_search': return { count: 1, top: { id: '', title: '', summary: '', url: '' }, items: [] };
    case 'desk_action':
      if (cfg.action === 'list_tickets') return { count: 0, tickets: [{ ticketCode: 'DSK-2026-0001', title: '', priority: 'medium', status: 'open', requesterName: '' }] };
      if (cfg.action === 'add_comment') return { commentId: '', ticketId: '', ticketCode: '', isInternal: true };
      return { ticket: { id: '', ticketCode: 'DSK-2026-0001', title: '', status: 'open', priority: 'medium' } };
    case 'chat_notify': return { channel: cfg.channel || 'teams', severity: cfg.severity || 'info', httpStatus: 200 };
    case 'http_request': return { httpStatus: 200, body: {} };
    case 'html_extract': {
      const ex = {};
      if (cfg.selectors && typeof cfg.selectors === 'object') Object.keys(cfg.selectors).forEach(k => { ex[k] = ['']; });
      return { url: cfg.url || '', title: '', description: '', extracted: ex };
    }
    case 'rss_reader': return { count: 0, newCount: 0, items: [{ guid: '', title: '', link: '', pubDate: '', summary: '' }], newItems: [] };
    case 'net_probe': return cfg.mode === 'dns'
      ? { mode: 'dns', domain: cfg.domain || '', recordType: cfg.recordType || 'A', latencyMs: 12, values: [] }
      : { mode: 'http', url: cfg.url || '', httpStatus: 200, latencyMs: 45, ok: true };
    case 'data_format':
      if (cfg.operation === 'csv_build') return { csv: '', rowCount: 0 };
      if (cfg.operation === 'json_parse') return { parsed: {} };
      return { html: '', rowCount: 0 };
    case 'crypto_util': return cfg.operation === 'hmac_verify' ? { valid: true } : { value: '', signature: '' };
    case 'google_sheets':
      if (cfg.operation === 'append_row') return { updatedRange: '', updatedRows: 1 };
      if (cfg.operation === 'lookup_row') return { found: true, row: {} };
      return { rowCount: 0, headers: [], rows: [] };
    case 'ai_node': return ['classify', 'extract_json'].includes(cfg.task) ? { provider: cfg.provider || 'workers_ai', text: '', json: {} } : { provider: cfg.provider || 'workers_ai', text: '' };
    default: return {};
  }
}

function typeBadgeMeta(val) {
  if (val === null || val === undefined) return { cls: '', label: '∅', preview: String(val) };
  if (Array.isArray(val)) return { cls: 'arr', label: '[]', preview: `[${val.length}]` };
  if (typeof val === 'object') return { cls: 'obj', label: '{}', preview: `{${Object.keys(val).length}}` };
  if (typeof val === 'number') return { cls: 'num', label: '#', preview: String(val) };
  if (typeof val === 'boolean') return { cls: 'bool', label: '✓', preview: String(val) };
  const s = String(val);
  return { cls: 'str', label: 'T', preview: s.length > 36 ? `${s.slice(0, 36)}…` : s };
}

function isSimpleFlatObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return Object.values(obj).every(v => v === null || ['string', 'number', 'boolean'].includes(typeof v));
}

function toggleDropHighlights(active) {
  document.querySelectorAll('.inspector-drawer input, .inspector-drawer textarea, .kv-drop-zone').forEach(elNode => {
    if (elNode.disabled) return;
    if (elNode.classList.contains('kv-key')) return;
    elNode.classList.toggle('is-drop-ready', active);
    if (!active) elNode.classList.remove('is-drop-over');
  });
}

function insertTokenIntoInput(input, token) {
  if (!input || input.disabled) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + token + input.value.slice(end);
  const nextPos = start + token.length;
  try { input.setSelectionRange(nextPos, nextPos); } catch { /* ignore */ }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
}

function readDraggedAutosToken(ev) {
  try {
    const raw = ev.dataTransfer?.getData('application/x-autos-pill');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed;
    }
  } catch { /* ignore */ }
  const text = ev.dataTransfer?.getData('text/plain') || '';
  if (text.startsWith('{{') && text.endsWith('}}')) {
    const path = text.slice(2, -2).trim();
    return { key: path.split('.').pop() || 'field', path, token: text };
  }
  return null;
}

function attachDropTarget(input) {
  input.addEventListener('focus', () => { state.lastFocusedInput = input; });
  input.addEventListener('dragover', ev => {
    if (input.disabled || input.classList.contains('kv-key')) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    input.classList.add('is-drop-over');
  });
  input.addEventListener('dragleave', () => input.classList.remove('is-drop-over'));
  input.addEventListener('drop', ev => {
    if (input.disabled || input.classList.contains('kv-key')) return;
    const dragged = readDraggedAutosToken(ev);
    if (!dragged) return;
    ev.preventDefault();
    input.classList.remove('is-drop-over');
    toggleDropHighlights(false);
    insertTokenIntoInput(input, dragged.token);
    toast(`Đã thả ${dragged.token}`);
  });
  return input;
}

function buildJsonTreeNode(keyLabel, value, pathStr, { draggable = true, depth = 0, maxDepth = 4 } = {}) {
  const wrap = el('div', 'tree-node');
  const isContainer = value !== null && typeof value === 'object';
  const keys = isContainer ? (Array.isArray(value) ? value.map((_, i) => String(i)).slice(0, 6) : Object.keys(value).slice(0, 20)) : [];
  const canExpand = isContainer && keys.length > 0 && depth < maxDepth;
  const meta = typeBadgeMeta(value);

  const row = el('div', `tree-row${draggable ? '' : ' is-readonly'}`);
  if (draggable && pathStr) {
    row.draggable = true;
    row.title = `Kéo thả hoặc click để chèn {{${pathStr}}}`;
    row.addEventListener('dragstart', ev => {
      const token = `{{${pathStr}}}`;
      if (ev.dataTransfer) {
        ev.dataTransfer.setData('text/plain', token);
        ev.dataTransfer.setData('application/x-autos-pill', JSON.stringify({ key: keyLabel, path: pathStr, token }));
        ev.dataTransfer.effectAllowed = 'copy';
      }
      toggleDropHighlights(true);
    });
    row.addEventListener('dragend', () => toggleDropHighlights(false));
    row.addEventListener('click', ev => {
      if (ev.target.classList.contains('tree-caret')) return;
      const token = `{{${pathStr}}}`;
      if (state.lastFocusedInput && document.body.contains(state.lastFocusedInput) && !state.lastFocusedInput.disabled) {
        insertTokenIntoInput(state.lastFocusedInput, token);
      } else {
        navigator.clipboard?.writeText(token).catch(() => {});
        toast(`Đã copy ${token} — kéo thả trực tiếp vào ô cần điền.`);
      }
    });
  }

  let childrenEl = null;
  if (canExpand) {
    const caret = el('button', 'tree-caret', depth < 1 ? '▾' : '▸');
    caret.type = 'button';
    caret.addEventListener('click', ev => {
      ev.stopPropagation();
      const hidden = !childrenEl.hidden;
      childrenEl.hidden = hidden;
      caret.textContent = hidden ? '▸' : '▾';
    });
    row.append(caret);
  } else {
    row.append(el('span', 'tree-caret', ''));
  }

  row.append(el('span', `tree-type ${meta.cls}`, meta.label), el('span', 'tree-key', keyLabel), el('span', 'tree-val', meta.preview));
  wrap.append(row);

  if (canExpand) {
    childrenEl = el('div', 'tree-children');
    childrenEl.hidden = depth >= 1;
    keys.forEach(k => {
      const nextPath = pathStr ? `${pathStr}.${k}` : k;
      childrenEl.append(buildJsonTreeNode(k, value[k], nextPath, { draggable, depth: depth + 1, maxDepth }));
    });
    wrap.append(childrenEl);
  }
  return wrap;
}

function buildInputTreePane(graph, targetId, targetKind) {
  const pane = el('div', 'input-pane');
  const head = el('div', 'pane-head');
  head.append(el('strong', '', 'INPUT'), el('small', '', 'Kéo thả vào ô →'));
  const scroll = el('div', 'input-pane-scroll');

  const mkGroup = ({ title, badgeText, badgeCls, dotColor, iconName, entries, collapsed = false }) => {
    const grp = el('div', `tree-group${collapsed ? ' is-collapsed' : ''}`);
    const gHead = el('button', 'tree-group-head');
    gHead.type = 'button';
    const dot = el('span', 'mini-app-dot');
    dot.style.width = '20px'; dot.style.height = '20px'; dot.style.background = dotColor;
    dot.append(makeIcon(iconName, 11));
    gHead.append(dot, el('strong', '', title));
    if (badgeText) gHead.append(el('span', `tree-group-badge ${badgeCls || ''}`, badgeText));
    gHead.addEventListener('click', () => grp.classList.toggle('is-collapsed'));
    const gBody = el('div', 'tree-group-body');
    if (!entries.length) {
      gBody.append(el('small', 'muted', 'Chưa có trường nào. Thêm ở cấu hình Trigger hoặc bấm Chạy thử.'));
    } else {
      entries.forEach(entry => gBody.append(entry));
    }
    grp.append(gHead, gBody);
    return grp;
  };

  // 1. Trigger payload group (dynamic from samplePayload or latest real run)
  const trigSample = getSamplePayloadForFlow(state.draftFlow);
  const trigIsLive = Boolean(state.latestRunPayload && Object.keys(state.latestRunPayload).length);
  const trigEntries = Object.keys(trigSample || {}).map(k =>
    buildJsonTreeNode(k, trigSample[k], `trigger.${k}`, { draggable: true, depth: 0 }),
  );
  scroll.append(mkGroup({
    title: `Trigger · ${triggerSummaryText(state.draftFlow)}`,
    badgeText: trigIsLive ? 'LIVE' : 'MẪU',
    badgeCls: trigIsLive ? 'live' : 'schema',
    dotColor: '#f38020',
    iconName: state.draftFlow.triggerType === 'schedule' ? 'clock' : 'webhooks',
    entries: trigEntries,
  }));

  // 2. Upstream nodes strictly connected BEFORE the selected node/edge
  const up = getUpstreamInfo(graph, targetId, targetKind);
  up.nodes.forEach(n => {
    const app = appOfType(n.type, n);
    const runRes = getNodeRunResult(n.id);
    const hasLive = Boolean(runRes && runRes.data && typeof runRes.data === 'object');
    const sourceObj = hasLive ? runRes.data : inferNodeOutputSchema(n);
    const entries = Object.keys(sourceObj || {}).map(k =>
      buildJsonTreeNode(k, sourceObj[k], `nodes.${n.id}.data.${k}`, { draggable: true, depth: 0 }),
    );
    scroll.append(mkGroup({
      title: `${n.name} (${n.id})`,
      badgeText: hasLive ? 'LIVE' : 'SCHEMA',
      badgeCls: hasLive ? 'live' : 'schema',
      dotColor: app.color,
      iconName: app.icon,
      entries,
    }));
  });

  // 2.5 Workspace Variables (persistent {{vars.<KEY>}} available in every flow)
  if (state.variables.length > 0) {
    const varEntries = state.variables.map(v =>
      buildJsonTreeNode(v.key, v.value, `vars.${v.key}`, { draggable: true, depth: 0 }),
    );
    scroll.append(mkGroup({
      title: 'Biến môi trường (Variables)',
      badgeText: 'VAR',
      badgeCls: 'live',
      dotColor: '#c25106',
      iconName: 'braces',
      entries: varEntries,
    }));
  }

  // 3. Context variables only when relevant to the branch
  const ctxEntries = [];
  if (up.hasIterator) {
    ctxEntries.push(buildJsonTreeNode('item', 'phần tử đang lặp', 'item', { draggable: true }));
    ctxEntries.push(buildJsonTreeNode('index', 0, 'index', { draggable: true }));
  }
  if (up.hasErrorRoute) {
    ctxEntries.push(buildJsonTreeNode('error', { message: 'Chi tiết lỗi', nodeName: 'Tên module' }, 'error', { draggable: true }));
  }
  up.setVarKeys.forEach(k => ctxEntries.push(buildJsonTreeNode(`vars.${k}`, '', `vars.${k}`, { draggable: true })));
  ctxEntries.push(buildJsonTreeNode('flow.name', state.draftFlow?.name || '', 'flow.name', { draggable: true }));
  scroll.append(mkGroup({
    title: 'Biến ngữ cảnh',
    badgeText: 'CTX',
    badgeCls: '',
    dotColor: '#64748b',
    iconName: 'braces',
    entries: ctxEntries,
    collapsed: !up.hasIterator && !up.hasErrorRoute && !up.setVarKeys.length,
  }));

  pane.append(head, scroll);
  return pane;
}

function buildKeyValueOrJsonEditor({ id, label, valueObj, onChange, canEdit, allowDropZone = true, extraActions = [] }) {
  const safeObj = valueObj && typeof valueObj === 'object' && !Array.isArray(valueObj) ? valueObj : {};
  if (!state.kvModes[id]) {
    state.kvModes[id] = isSimpleFlatObject(safeObj) || Object.keys(safeObj).length === 0 ? 'fields' : 'json';
  }
  const wrap = el('div', 'kv-editor');
  const head = el('div', 'kv-head');
  head.append(el('span', '', label));

  const tabs = el('div', 'seg-tabs');
  const fieldsBtn = el('button', `seg-tab${state.kvModes[id] === 'fields' ? ' is-active' : ''}`, 'Fields');
  fieldsBtn.type = 'button';
  const jsonBtn = el('button', `seg-tab${state.kvModes[id] === 'json' ? ' is-active' : ''}`, 'JSON');
  jsonBtn.type = 'button';
  tabs.append(fieldsBtn, jsonBtn);
  head.append(tabs);
  wrap.append(head);

  const content = el('div', 'form-stack');
  content.style.gap = '6px';
  const errEl = el('div', 'kv-error');
  errEl.hidden = true;

  let currentObj = structuredClone(safeObj);
  let pairs = Object.entries(currentObj).map(([k, v]) => ({ key: k, val: v === null || v === undefined ? '' : String(v) }));

  const commitPairs = () => {
    const next = {};
    pairs.forEach(p => {
      const k = p.key.trim();
      if (k) next[k] = p.val;
    });
    currentObj = next;
    onChange(next);
    setDirty(true);
  };

  const renderContent = () => {
    content.replaceChildren();
    errEl.hidden = true;
    const mode = state.kvModes[id];
    fieldsBtn.classList.toggle('is-active', mode === 'fields');
    jsonBtn.classList.toggle('is-active', mode === 'json');

    if (mode === 'fields') {
      const rows = el('div', 'kv-rows');
      pairs.forEach((p, idx) => {
        const r = el('div', 'kv-row');
        const kInp = el('input', 'kv-key'); kInp.placeholder = 'key'; kInp.value = p.key; kInp.disabled = !canEdit;
        kInp.addEventListener('input', () => { p.key = kInp.value; commitPairs(); });
        const vInp = el('input'); vInp.placeholder = 'giá trị hoặc {{...}}'; vInp.value = p.val; vInp.disabled = !canEdit;
        attachDropTarget(vInp);
        vInp.addEventListener('input', () => { p.val = vInp.value; commitPairs(); });
        const del = el('button', 'kv-del-btn', '×'); del.type = 'button'; del.disabled = !canEdit;
        del.title = 'Xóa trường';
        del.addEventListener('click', () => { pairs.splice(idx, 1); commitPairs(); renderContent(); });
        r.append(kInp, vInp, del);
        rows.append(r);
      });
      content.append(rows);

      if (canEdit && allowDropZone) {
        const dz = el('div', 'kv-drop-zone', '+ Kéo biến từ cột INPUT thả vào đây để tự tạo trường');
        dz.addEventListener('dragover', ev => { ev.preventDefault(); dz.classList.add('is-drop-over'); });
        dz.addEventListener('dragleave', () => dz.classList.remove('is-drop-over'));
        dz.addEventListener('drop', ev => {
          const dragged = readDraggedAutosToken(ev);
          if (!dragged) return;
          ev.preventDefault();
          dz.classList.remove('is-drop-over');
          toggleDropHighlights(false);
          const cleanKey = String(dragged.path || dragged.key).split('.').pop() || 'field';
          pairs.push({ key: cleanKey, val: dragged.token });
          commitPairs();
          renderContent();
          toast(`Đã thêm trường "${cleanKey}" = ${dragged.token}`);
        });
        content.append(dz);
      }

      if (canEdit) {
        const acts = el('div', 'kv-actions');
        const addBtn = el('button', 'btn-ghost btn-sm', '+ Thêm trường');
        addBtn.type = 'button';
        addBtn.addEventListener('click', () => { pairs.push({ key: '', val: '' }); renderContent(); });
        acts.append(addBtn, ...extraActions);
        content.append(acts);
      }
    } else {
      const ta = el('textarea', 'mono');
      ta.rows = 6;
      ta.value = JSON.stringify(currentObj, null, 2);
      ta.disabled = !canEdit;
      attachDropTarget(ta);
      ta.addEventListener('input', () => {
        try {
          const parsed = JSON.parse(ta.value || '{}');
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            errEl.textContent = 'Cần là một đối tượng JSON {...}';
            errEl.hidden = false;
            return;
          }
          errEl.hidden = true;
          currentObj = parsed;
          pairs = Object.entries(parsed).map(([k, v]) => ({ key: k, val: typeof v === 'object' ? JSON.stringify(v) : String(v ?? '') }));
          onChange(parsed);
          setDirty(true);
        } catch {
          errEl.textContent = 'JSON chưa hợp lệ — chỉnh tiếp để lưu.';
          errEl.hidden = false;
        }
      });
      content.append(ta, errEl);
      if (canEdit && extraActions.length) {
        const acts = el('div', 'kv-actions');
        acts.append(...extraActions);
        content.append(acts);
      }
    }
  };

  fieldsBtn.addEventListener('click', () => {
    if (!isSimpleFlatObject(currentObj)) {
      toast('JSON có cấu trúc lồng sâu — chuyển sang dạng chuỗi JSON để sửa phẳng hoặc dùng tab JSON.');
    }
    pairs = Object.entries(currentObj).map(([k, v]) => ({ key: k, val: typeof v === 'object' ? JSON.stringify(v) : String(v ?? '') }));
    state.kvModes[id] = 'fields';
    renderContent();
  });
  jsonBtn.addEventListener('click', () => {
    state.kvModes[id] = 'json';
    renderContent();
  });

  renderContent();
  wrap.append(content);
  return wrap;
}

function jpSpan(cls, text) {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

function appendSyntaxJsonLines(value, container, depth = 0, keyName = null, hasComma = false) {
  const makeLine = d => {
    const row = el('div', 'jp-line');
    for (let i = 0; i < d; i += 1) row.append(el('span', 'jp-indent'));
    return row;
  };
  const addKey = row => {
    if (keyName !== null) {
      row.append(jpSpan('jp-key', JSON.stringify(String(keyName))), jpSpan('jp-punct', ': '));
    }
  };
  const comma = hasComma ? ',' : '';

  if (value === null || value === undefined) {
    const row = makeLine(depth);
    addKey(row);
    row.append(jpSpan('jp-null', value === null ? 'null' : 'undefined'));
    if (comma) row.append(jpSpan('jp-punct', comma));
    container.append(row);
    return;
  }
  if (typeof value === 'boolean') {
    const row = makeLine(depth);
    addKey(row);
    row.append(jpSpan('jp-bool', String(value)));
    if (comma) row.append(jpSpan('jp-punct', comma));
    container.append(row);
    return;
  }
  if (typeof value === 'number') {
    const row = makeLine(depth);
    addKey(row);
    row.append(jpSpan('jp-num', String(value)));
    if (comma) row.append(jpSpan('jp-punct', comma));
    container.append(row);
    return;
  }
  if (typeof value === 'string') {
    const row = makeLine(depth);
    addKey(row);
    row.append(jpSpan('jp-str', JSON.stringify(value)));
    if (comma) row.append(jpSpan('jp-punct', comma));
    container.append(row);
    return;
  }
  if (Array.isArray(value)) {
    const open = makeLine(depth);
    addKey(open);
    if (value.length === 0) {
      open.append(jpSpan('jp-punct', `[]${comma}`));
      container.append(open);
      return;
    }
    open.append(jpSpan('jp-punct', '['));
    container.append(open);
    value.forEach((item, idx) => appendSyntaxJsonLines(item, container, depth + 1, null, idx < value.length - 1));
    const close = makeLine(depth);
    close.append(jpSpan('jp-punct', `]${comma}`));
    container.append(close);
    return;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    const open = makeLine(depth);
    addKey(open);
    if (keys.length === 0) {
      open.append(jpSpan('jp-punct', `{}${comma}`));
      container.append(open);
      return;
    }
    open.append(jpSpan('jp-punct', '{'));
    container.append(open);
    keys.forEach((k, idx) => appendSyntaxJsonLines(value[k], container, depth + 1, k, idx < keys.length - 1));
    const close = makeLine(depth);
    close.append(jpSpan('jp-punct', `}${comma}`));
    container.append(close);
    return;
  }
  const row = makeLine(depth);
  addKey(row);
  row.append(jpSpan('jp-str', JSON.stringify(String(value))));
  if (comma) row.append(jpSpan('jp-punct', comma));
  container.append(row);
}

function filterPayloadByQuery(payload, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return payload;
  if (Array.isArray(payload)) {
    return payload.filter(item => {
      try { return JSON.stringify(item).toLowerCase().includes(needle); } catch { return String(item).toLowerCase().includes(needle); }
    });
  }
  if (payload && typeof payload === 'object') {
    const out = {};
    Object.keys(payload).forEach(k => {
      const val = payload[k];
      let text = k;
      try { text += ` ${JSON.stringify(val)}`; } catch { text += ` ${String(val)}`; }
      if (text.toLowerCase().includes(needle)) out[k] = val;
    });
    return out;
  }
  return payload;
}

function buildOutputTable(payload) {
  const wrap = el('div', 'output-table-wrap');
  const table = el('table', 'output-table');
  const thead = document.createElement('thead');
  const tbody = document.createElement('tbody');

  if (Array.isArray(payload) && payload.length > 0 && payload.every(r => r && typeof r === 'object' && !Array.isArray(r))) {
    const cols = [...new Set(payload.flatMap(r => Object.keys(r)))];
    const hr = document.createElement('tr');
    cols.forEach(c => {
      const th = document.createElement('th');
      th.textContent = c;
      hr.append(th);
    });
    thead.append(hr);
    payload.forEach(rowObj => {
      const tr = document.createElement('tr');
      cols.forEach(c => {
        const td = document.createElement('td');
        const v = rowObj[c];
        td.textContent = v === null || v === undefined ? String(v) : (typeof v === 'object' ? JSON.stringify(v) : String(v));
        tr.append(td);
      });
      tbody.append(tr);
    });
  } else if (payload && typeof payload === 'object') {
    const hr = document.createElement('tr');
    ['Trường', 'Giá trị'].forEach(label => {
      const th = document.createElement('th');
      th.textContent = label;
      hr.append(th);
    });
    thead.append(hr);
    Object.keys(payload).forEach(k => {
      const tr = document.createElement('tr');
      const tdK = document.createElement('td');
      tdK.className = 'out-tbl-key';
      tdK.textContent = k;
      const tdV = document.createElement('td');
      const v = payload[k];
      if (v === null) { tdV.className = 'jp-null'; tdV.textContent = 'null'; }
      else if (typeof v === 'boolean') { tdV.className = 'jp-bool'; tdV.textContent = String(v); }
      else if (typeof v === 'number') { tdV.className = 'jp-num'; tdV.textContent = String(v); }
      else if (typeof v === 'object') { tdV.className = 'mono'; tdV.textContent = JSON.stringify(v); }
      else { tdV.textContent = String(v); }
      tr.append(tdK, tdV);
      tbody.append(tr);
    });
  } else {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.textContent = String(payload ?? '');
    tr.append(td);
    tbody.append(tr);
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

function buildOutputPane(node, runRes) {
  const pane = el('div', 'output-pane');
  const head = el('div', 'pane-head output-pane-head');

  const headLeft = el('div', 'output-head-left');
  headLeft.append(el('strong', '', 'OUTPUT'));
  if (runRes) {
    const sym = runRes.status === 'success' ? '✓' : runRes.status === 'failed' ? '✗' : '–';
    const badge = el('span', `out-status-badge ${runRes.status}`, sym);
    badge.title = `${runRes.status} · ${runRes.durationMs} ms`;
    headLeft.append(badge, el('small', 'muted', `${runRes.durationMs} ms`));
  }

  const headRight = el('div', 'output-head-right');
  const tabs = el('div', 'seg-tabs');
  const modeBtns = [
    ['schema', 'Schema'],
    ['table', 'Table'],
    ['json', 'JSON'],
  ].map(([mode, label]) => {
    const b = el('button', `seg-tab${state.outputViewMode === mode ? ' is-active' : ''}`, label);
    b.type = 'button';
    b.dataset.mode = mode;
    return b;
  });
  tabs.append(...modeBtns);

  const payload = runRes ? (runRes.data ?? { message: runRes.message }) : null;
  const copyBtn = el('button', 'icon-btn output-copy-btn');
  copyBtn.type = 'button';
  copyBtn.title = 'Sao chép JSON Output';
  copyBtn.setAttribute('aria-label', 'Sao chép JSON Output');
  copyBtn.disabled = !runRes;
  copyBtn.append(makeIcon('copy', 14));
  copyBtn.addEventListener('click', async () => {
    if (!runRes) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      toast('Đã sao chép JSON Output.');
    } catch {
      toast('Không thể sao chép tự động trên trình duyệt này.');
    }
  });

  headRight.append(tabs, copyBtn);
  head.append(headLeft, headRight);
  pane.append(head);

  if (!runRes) {
    const empty = el('div', 'output-empty');
    empty.append(
      el('p', 'muted', 'Chưa có dữ liệu Output cho module này. Bấm Chạy thử để xem kết quả chi tiết.'),
    );
    if (state.me?.canEdit) {
      const runNow = el('button', 'btn-ghost btn-sm', 'Chạy thử ngay');
      runNow.type = 'button';
      runNow.addEventListener('click', () => document.getElementById('editor-run-btn')?.click());
      empty.append(runNow);
    }
    pane.append(empty);
    return pane;
  }

  let searchQuery = '';
  const subbar = el('div', 'output-subbar');
  const itemCount = el('small', 'muted', Array.isArray(payload) ? `${payload.length} items` : '1 item');
  const searchInp = el('input', 'output-search');
  searchInp.type = 'search';
  searchInp.placeholder = 'Lọc output...';
  searchInp.setAttribute('aria-label', 'Lọc output');
  subbar.append(itemCount, searchInp);

  const scroll = el('div', 'output-pane-scroll');
  const renderContent = () => {
    const curMode = ['schema', 'table', 'json'].includes(state.outputViewMode) ? state.outputViewMode : 'json';
    state.outputViewMode = curMode;
    modeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.mode === curMode));

    const nodes = [];
    if (runRes.status === 'failed' && runRes.message) {
      nodes.push(el('div', 'output-err-banner', runRes.message));
    }

    const filtered = filterPayloadByQuery(payload, searchQuery);
    const hasFilter = Boolean(searchQuery.trim());
    if (Array.isArray(filtered)) itemCount.textContent = hasFilter ? `${filtered.length} / ${payload.length} items` : `${filtered.length} items`;
    else if (filtered && typeof filtered === 'object') {
      const cnt = Object.keys(filtered).length;
      itemCount.textContent = hasFilter ? `${cnt} trường khớp` : '1 item';
    }

    if (curMode === 'schema') {
      if (filtered && typeof filtered === 'object') {
        const tw = el('div', 'out-tree-wrap');
        const keys = Object.keys(filtered);
        if (!keys.length) tw.append(el('small', 'muted', 'Không có trường phù hợp.'));
        else keys.forEach(k => tw.append(buildJsonTreeNode(k, filtered[k], k, { draggable: false, depth: 0 })));
        nodes.push(tw);
      } else {
        nodes.push(el('div', 'output-box', String(filtered ?? '')));
      }
    } else if (curMode === 'table') {
      nodes.push(buildOutputTable(filtered));
    } else {
      const pretty = el('div', 'json-pretty');
      appendSyntaxJsonLines(filtered, pretty, 0, null, false);
      nodes.push(pretty);
    }
    scroll.replaceChildren(...nodes);
  };

  modeBtns.forEach(b => {
    b.addEventListener('click', () => {
      state.outputViewMode = b.dataset.mode;
      renderContent();
    });
  });
  searchInp.addEventListener('input', () => {
    searchQuery = searchInp.value;
    renderContent();
  });

  renderContent();
  pane.append(subbar, scroll);
  return pane;
}

function buildConnectionPicker({ label, kind, filterFn, placeholder, value, canEdit, onChange, showKind = false }) {
  const wrap = el('label', '', label);
  const row = el('div', 'cred-picker-row');
  const sel = el('select');
  sel.disabled = !canEdit;
  sel.append(new Option(placeholder, '', false, !value));
  state.connections.filter(filterFn).forEach(c => {
    const suffix = showKind ? ` (${c.kind})` : '';
    sel.append(new Option(`${c.name}${suffix}`, c.id, false, c.id === value));
  });
  sel.addEventListener('change', () => {
    onChange(sel.value || '');
    setDirty(true);
  });
  row.append(sel);
  if (canEdit) {
    const addBtn = el('button', 'btn-ghost btn-sm cred-quick-add');
    addBtn.type = 'button';
    addBtn.title = 'Thêm kết nối mới';
    addBtn.setAttribute('aria-label', 'Thêm kết nối mới');
    addBtn.append(makeIcon('plus', 14));
    addBtn.addEventListener('click', () => {
      openCredDialog(null, {
        defaultKind: kind || 'http',
        onCreated: newConn => {
          onChange(newConn.id);
          setDirty(true);
          renderInspectorDrawer();
        },
      });
    });
    row.append(addBtn);
  }
  wrap.append(row);
  return wrap;
}

function getPathVal(obj, path) {
  const parts = String(path || '').replace(/^\{\{\s*|\s*\}\}$/g, '').trim().split('.').filter(Boolean);
  let cur = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[p];
  }
  return cur;
}

function evalPreviewRule(rule, context) {
  const field = String(rule?.field || '').trim();
  const op = String(rule?.operator || 'equals').toLowerCase();
  const expected = rule?.value ?? '';
  const actual = getPathVal(context, field);
  let passed = false;
  if (op === 'exists') passed = actual !== undefined && actual !== null && String(actual).trim() !== '';
  else if (op === 'not_exists') passed = actual === undefined || actual === null || String(actual).trim() === '';
  else if (actual !== undefined && actual !== null) {
    const aStr = String(actual).trim().toLowerCase();
    const eStr = String(expected).trim().toLowerCase();
    if (op === 'equals') passed = aStr === eStr;
    else if (op === 'not_equals') passed = aStr !== eStr;
    else if (op === 'contains') passed = aStr.includes(eStr);
    else if (op === 'not_contains') passed = !aStr.includes(eStr);
    else if (op === 'gt') passed = Number(actual) > Number(expected);
    else if (op === 'gte') passed = Number(actual) >= Number(expected);
    else if (op === 'lt') passed = Number(actual) < Number(expected);
    else if (op === 'lte') passed = Number(actual) <= Number(expected);
    else if (op === 'in') {
      const list = eStr.split(',').map(v => v.trim()).filter(Boolean);
      passed = list.includes(aStr);
    }
  }
  return { field, operator: op, expected: (op === 'exists' || op === 'not_exists') ? null : expected, actual: actual === undefined ? null : actual, passed };
}

function buildEdgePreviewContext(graph, edge) {
  const trig = getSamplePayloadForFlow(state.draftFlow);
  const vars = {};
  (state.variables || []).forEach(v => { vars[v.key] = v.value; });
  const nodesMap = {};
  const up = getUpstreamInfo(graph, edge.id, 'edge');
  up.nodes.forEach(n => {
    const runRes = getNodeRunResult(n.id);
    const data = (runRes && runRes.data && typeof runRes.data === 'object') ? runRes.data : inferNodeOutputSchema(n);
    nodesMap[n.id] = { status: runRes?.status || 'schema', data };
  });
  return {
    flow: { name: state.draftFlow?.name || '' },
    trigger: trig,
    nodes: nodesMap,
    vars,
  };
}

function evaluateEdgeFilterPreview(graph, edge) {
  const ctx = buildEdgePreviewContext(graph, edge);
  const sourceOutput = edge.source === 'trigger'
    ? ctx.trigger
    : (ctx.nodes[edge.source]?.data ?? null);
  const mode = edge.isFallback ? 'fallback' : (edge.isErrorRoute ? 'error_route' : 'filter');

  if (edge.disabled) {
    return {
      status: 'skipped',
      durationMs: 0,
      message: 'Dây nối đang tạm tắt (Disable).',
      data: { passed: false, reason: 'disabled', mode, source: edge.source, target: edge.target, sourceOutput },
    };
  }

  let rawGroups = [];
  if (Array.isArray(edge.filter?.groups)) {
    rawGroups = edge.filter.groups
      .map(grp => (Array.isArray(grp) ? grp.filter(r => r && String(r.field || '').trim()) : []))
      .filter(grp => grp.length > 0);
  } else if (String(edge.filter?.field || '').trim()) {
    rawGroups = [[edge.filter]];
  }

  if (rawGroups.length === 0) {
    return {
      status: 'success',
      durationMs: 0,
      message: mode === 'fallback'
        ? 'Nhánh dự phòng (Fallback) — chạy khi các nhánh khác không khớp.'
        : mode === 'error_route'
          ? 'Nhánh xử lý lỗi (Error Route) — chạy khi module trước gặp lỗi.'
          : 'Không có điều kiện lọc — mọi dữ liệu đều đi qua.',
      data: { passed: true, mode, source: edge.source, target: edge.target, groups: [], sourceOutput },
    };
  }

  const groupResults = rawGroups.map((grp, idx) => {
    const rules = grp.map(r => evalPreviewRule(r, ctx));
    return { group: idx + 1, logic: 'AND', passed: rules.every(r => r.passed), rules };
  });
  const passed = groupResults.some(g => g.passed);
  return {
    status: passed ? 'success' : 'skipped',
    durationMs: 0,
    message: passed ? 'Điều kiện khớp — dữ liệu được chuyển tiếp.' : 'Điều kiện không khớp — nhánh này sẽ bị bỏ qua.',
    data: { passed, mode, source: edge.source, target: edge.target, groups: groupResults, sourceOutput },
  };
}

function renderInspectorDrawer() {
  const drawer = document.getElementById('inspector-drawer');
  const body = document.getElementById('inspector-body');
  const dot = document.getElementById('inspector-app-dot');
  const titleEl = document.getElementById('inspector-title');
  const subEl = document.getElementById('inspector-subtitle');

  if (!state.draftFlow || !state.selection) {
    drawer.hidden = true;
    drawer.classList.remove('is-split', 'is-triple');
    return;
  }
  drawer.hidden = false;
  const isSplit = state.selection.kind === 'node' || state.selection.kind === 'edge';
  drawer.classList.toggle('is-split', isSplit);
  drawer.classList.toggle('is-triple', isSplit);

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
    attachDropTarget(inp);
    inp.addEventListener('input', () => { setDirty(true); onInput(inp.value); });
    l.append(inp);
    return l;
  };

  if (state.selection.kind === 'trigger') {
    dot.style.background = '#f38020';
    dot.replaceChildren(makeIcon(state.draftFlow.triggerType === 'schedule' ? 'clock' : 'webhooks', 16));
    titleEl.textContent = 'Trigger & Cài đặt';
    subEl.textContent = triggerSummaryText(state.draftFlow);

    stack.append(mkField('Tên quy trình *', state.draftFlow.name, v => {
      state.draftFlow.name = v;
      document.getElementById('editor-name-input').value = v;
    }));
    const trigSel = el('select'); trigSel.disabled = !canEdit;
    Object.entries(TRIGGER_LABELS).forEach(([k, v]) => trigSel.append(new Option(v, k, false, k === state.draftFlow.triggerType)));
    trigSel.addEventListener('change', () => {
      state.draftFlow.triggerType = trigSel.value;
      setDirty(true);
      renderEditorTopBars();
      renderEditorCanvas();
      renderInspectorDrawer();
    });
    const tl = el('label', '', 'Loại Trigger'); tl.append(trigSel);
    stack.append(tl);

    if (state.draftFlow.triggerType === 'schedule') {
      const tcfg = state.draftFlow.triggerConfig || (state.draftFlow.triggerConfig = { mode: 'daily_at', time: '08:00', timezone: 'Asia/Ho_Chi_Minh', dayOfWeek: 1 });
      const modeSel = el('select'); modeSel.disabled = !canEdit;
      [['every_15m', 'Mỗi 15 phút'], ['every_30m', 'Mỗi 30 phút'], ['hourly', 'Mỗi giờ'], ['daily_at', 'Hằng ngày lúc HH:MM'], ['weekly_at', 'Hằng tuần theo thứ']].forEach(([v, l]) => modeSel.append(new Option(l, v, false, v === (tcfg.mode || 'daily_at'))));
      modeSel.addEventListener('change', () => { tcfg.mode = modeSel.value; setDirty(true); renderEditorTopBars(); renderInspectorDrawer(); });
      const ml = el('label', '', 'Tần suất lịch'); ml.append(modeSel);
      stack.append(ml);
      if (tcfg.mode === 'daily_at' || tcfg.mode === 'weekly_at' || !tcfg.mode) {
        stack.append(mkField('Giờ chạy (HH:MM)', tcfg.time || '08:00', v => { tcfg.time = v; renderEditorTopBars(); }, { placeholder: '08:00' }));
      }
      if (tcfg.mode === 'weekly_at') {
        const daySel = el('select'); daySel.disabled = !canEdit;
        [['1', 'Thứ 2'], ['2', 'Thứ 3'], ['3', 'Thứ 4'], ['4', 'Thứ 5'], ['5', 'Thứ 6'], ['6', 'Thứ 7'], ['0', 'Chủ nhật']].forEach(([v, l]) => daySel.append(new Option(l, v, false, Number(v) === Number(tcfg.dayOfWeek ?? 1))));
        daySel.addEventListener('change', () => { tcfg.dayOfWeek = Number(daySel.value); setDirty(true); renderEditorTopBars(); });
        const dl = el('label', '', 'Ngày trong tuần'); dl.append(daySel);
        stack.append(dl);
      }
      stack.append(mkField('Múi giờ', tcfg.timezone || 'Asia/Ho_Chi_Minh', v => { tcfg.timezone = v; }));
    }

    stack.append(mkField('Mô tả', state.draftFlow.description, v => { state.draftFlow.description = v; }));

    if (state.draftFlow.id && state.draftFlow.triggerType === 'webhook') {
      const wh = el('div', 'webhook-box');
      const row = el('div', 'webhook-url-row');
      const codeEl = el('code', '', state.draftFlow.webhookUrl);
      const copyBtn = el('button', 'icon-btn webhook-copy-btn');
      copyBtn.type = 'button';
      copyBtn.title = 'Sao chép Webhook URL';
      copyBtn.setAttribute('aria-label', 'Sao chép Webhook URL');
      copyBtn.append(makeIcon('copy', 15));
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(state.draftFlow.webhookUrl || '');
          toast('Đã sao chép Webhook URL.');
        } catch {
          toast('Không thể sao chép tự động trên trình duyệt này.');
        }
      });
      row.append(codeEl, copyBtn);
      wh.append(el('strong', '', 'POST Webhook URL:'), row);
      stack.append(wh);
    }

    // Per-flow dynamic Sample / Test Payload (Fields <-> JSON, preset button & import from real run)
    const presetBtn = el('button', 'btn-ghost btn-sm', '⚡ Mẫu theo Trigger');
    presetBtn.type = 'button';
    presetBtn.addEventListener('click', () => {
      setSamplePayloadForFlow(state.draftFlow, structuredClone(TRIGGER_SAMPLE_PRESETS[state.draftFlow.triggerType] || TRIGGER_SAMPLE_PRESETS.manual));
      setDirty(true);
      renderInspectorDrawer();
    });
    const extraBtns = [presetBtn];
    if (state.latestRunPayload && Object.keys(state.latestRunPayload).length) {
      const liveBtn = el('button', 'btn-ghost btn-sm', '📥 Từ lượt chạy thật');
      liveBtn.type = 'button';
      liveBtn.addEventListener('click', () => {
        setSamplePayloadForFlow(state.draftFlow, structuredClone(state.latestRunPayload));
        setDirty(true);
        renderInspectorDrawer();
        toast('Đã nạp payload từ lượt chạy gần nhất.');
      });
      extraBtns.push(liveBtn);
    }
    stack.append(buildKeyValueOrJsonEditor({
      id: `trig_sample_${state.draftFlow.id || 'new'}`,
      label: 'Dữ liệu đầu vào / Chạy thử',
      valueObj: getSamplePayloadForFlow(state.draftFlow),
      onChange: obj => setSamplePayloadForFlow(state.draftFlow, obj),
      canEdit,
      allowDropZone: false,
      extraActions: extraBtns,
    }));

    body.replaceChildren(stack);
    return;
  }

  if (state.selection.kind === 'edge') {
    const edge = g.edges.find(e => e.id === state.selection.id);
    if (!edge) { state.selection = null; renderInspectorDrawer(); return; }
    dot.style.background = '#475569';
    dot.replaceChildren(makeIcon('filter', 15));
    titleEl.textContent = 'Bộ lọc dây nối';
    subEl.textContent = `${edge.source} → ${edge.target}`;

    stack.append(mkField('Nhãn hiển thị', edge.label, v => { edge.label = v; renderEdgesOnly(); }, { placeholder: 'Vd: Khẩn cấp' }));

    let currentOutputPane = buildOutputPane(null, evaluateEdgeFilterPreview(g, edge));
    const refreshEdgeOutput = () => {
      const nextPane = buildOutputPane(null, evaluateEdgeFilterPreview(g, edge));
      if (currentOutputPane && currentOutputPane.parentNode) {
        currentOutputPane.replaceWith(nextPane);
      }
      currentOutputPane = nextPane;
    };

    const disChk = el('input'); disChk.type = 'checkbox'; disChk.checked = Boolean(edge.disabled); disChk.disabled = !canEdit;
    disChk.addEventListener('change', () => { edge.disabled = disChk.checked; setDirty(true); renderEdgesOnly(); refreshEdgeOutput(); });
    const disLbl = el('label', 'check-row'); disLbl.append(disChk, el('span', '', 'Tạm tắt dây nối này (Disable)'));

    const fbChk = el('input'); fbChk.type = 'checkbox'; fbChk.checked = Boolean(edge.isFallback); fbChk.disabled = !canEdit;
    const errChk = el('input'); errChk.type = 'checkbox'; errChk.checked = Boolean(edge.isErrorRoute); errChk.disabled = !canEdit;
    fbChk.addEventListener('change', () => { edge.isFallback = fbChk.checked; if (edge.isFallback) { edge.isErrorRoute = false; errChk.checked = false; } setDirty(true); renderEdgesOnly(); refreshEdgeOutput(); });
    const fbLbl = el('label', 'check-row'); fbLbl.append(fbChk, el('span', '', 'Nhánh dự phòng (Fallback của Router)'));

    errChk.addEventListener('change', () => { edge.isErrorRoute = errChk.checked; if (edge.isErrorRoute) { edge.isFallback = false; fbChk.checked = false; } setDirty(true); renderEdgesOnly(); refreshEdgeOutput(); });
    const errLbl = el('label', 'check-row'); errLbl.append(errChk, el('span', '', 'Nhánh xử lý lỗi (Error Route)'));
    stack.append(disLbl, fbLbl, errLbl);

    // Make.com-style OR-of-AND Filter Builder
    const FILTER_OPS = [
      ['equals', 'Bằng (=)'],
      ['not_equals', 'Khác (!=)'],
      ['contains', 'Chứa (contains)'],
      ['not_contains', 'Không chứa'],
      ['in', 'Thuộc danh sách (phẩy)'],
      ['gt', 'Lớn hơn (>)'],
      ['gte', 'Lớn hơn hoặc bằng (>=)'],
      ['lt', 'Nhỏ hơn (<)'],
      ['lte', 'Nhỏ hơn hoặc bằng (<=)'],
      ['exists', 'Có tồn tại (exists)'],
      ['not_exists', 'Không tồn tại (not exists)'],
    ];
    let groups;
    if (Array.isArray(edge.filter?.groups) && edge.filter.groups.length > 0) {
      groups = edge.filter.groups.map(grp => grp.map(r => ({ field: String(r.field || ''), operator: String(r.operator || 'equals'), value: r.value ?? '' })));
    } else if (edge.filter?.field) {
      groups = [[{ field: String(edge.filter.field), operator: String(edge.filter.operator || 'equals'), value: edge.filter.value ?? '' }]];
    } else {
      groups = [[{ field: '', operator: 'equals', value: '' }]];
    }

    const filterHost = el('div', 'filter-builder');
    const syncGroups = () => {
      const clean = groups
        .map(grp => grp.filter(r => String(r.field || '').trim()).map(r => ({ field: String(r.field).trim(), operator: r.operator || 'equals', value: r.value ?? '' })))
        .filter(grp => grp.length > 0);
      edge.filter = clean.length ? { groups: clean } : null;
      setDirty(true);
      renderEdgesOnly();
      refreshEdgeOutput();
    };
    const renderFilterBuilder = () => {
      const children = [el('strong', 'filter-title', 'Điều kiện lọc (AND trong nhóm · OR giữa các nhóm)')];
      groups.forEach((grp, gIdx) => {
        if (gIdx > 0) children.push(el('div', 'filter-or-sep', 'OR'));
        const card = el('div', 'filter-group-card');
        grp.forEach((rule, rIdx) => {
          if (rIdx > 0) card.append(el('div', 'filter-and-tag', 'AND'));
          const row = el('div', 'filter-rule-row');
          const inputsWrap = el('div', 'filter-rule-inputs');

          const fInp = el('input');
          fInp.type = 'text';
          fInp.placeholder = 'Trường (kéo từ INPUT thả vào)';
          fInp.value = rule.field;
          fInp.disabled = !canEdit;
          attachDropTarget(fInp);
          fInp.addEventListener('input', () => {
            rule.field = fInp.value.replace(/^\{\{\s*|\s*\}\}$/g, '');
            syncGroups();
          });

          const opSel = el('select');
          opSel.disabled = !canEdit;
          FILTER_OPS.forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (rule.operator || 'equals'))));
          const noVal = rule.operator === 'exists' || rule.operator === 'not_exists';
          const vInp = el('input');
          vInp.type = 'text';
          vInp.placeholder = 'Giá trị so sánh';
          vInp.value = rule.value ?? '';
          vInp.disabled = !canEdit;
          vInp.hidden = noVal;
          attachDropTarget(vInp);
          vInp.addEventListener('input', () => {
            rule.value = vInp.value;
            syncGroups();
          });
          opSel.addEventListener('change', () => {
            rule.operator = opSel.value;
            vInp.hidden = rule.operator === 'exists' || rule.operator === 'not_exists';
            syncGroups();
          });

          inputsWrap.append(fInp, opSel, vInp);
          row.append(inputsWrap);

          if (canEdit) {
            const rmBtn = el('button', 'icon-btn danger filter-rm-btn');
            rmBtn.type = 'button';
            rmBtn.title = 'Xóa điều kiện';
            rmBtn.append(makeIcon('close', 13));
            rmBtn.addEventListener('click', () => {
              grp.splice(rIdx, 1);
              if (grp.length === 0) {
                groups.splice(gIdx, 1);
                if (groups.length === 0) groups.push([{ field: '', operator: 'equals', value: '' }]);
              }
              syncGroups();
              renderFilterBuilder();
            });
            row.append(rmBtn);
          }
          card.append(row);
        });

        if (canEdit) {
          const addAnd = el('button', 'filter-link-btn', '+ Thêm điều kiện AND');
          addAnd.type = 'button';
          addAnd.addEventListener('click', () => {
            grp.push({ field: '', operator: 'equals', value: '' });
            renderFilterBuilder();
          });
          card.append(addAnd);
        }
        children.push(card);
      });

      if (canEdit) {
        const actions = el('div', 'filter-actions-bar');
        const addOr = el('button', 'btn-ghost btn-sm', '+ Thêm nhánh OR');
        addOr.type = 'button';
        addOr.addEventListener('click', () => {
          groups.push([{ field: '', operator: 'equals', value: '' }]);
          renderFilterBuilder();
        });
        actions.append(addOr);
        children.push(actions);
      }
      filterHost.replaceChildren(...children);
    };
    renderFilterBuilder();
    stack.append(filterHost);
    const rightPane = el('div', 'config-pane');
    rightPane.append(stack);
    body.replaceChildren(buildInputTreePane(g, edge.id, 'edge'), rightPane, currentOutputPane);
    return;
  }

  // Node inspector (all 24 node types)
  const node = g.nodes.find(n => n.id === state.selection.id);
  if (!node) { state.selection = null; renderInspectorDrawer(); return; }
  const app = appOfType(node.type, node);
  const cfg = node.config || (node.config = {});
  dot.style.background = app.color;
  dot.replaceChildren(makeIcon(app.icon, 16));
  titleEl.textContent = node.name || app.name;
  subEl.textContent = `${app.name} · ${node.id}`;

  stack.append(mkField('Tên hiển thị', node.name, v => { node.name = v; titleEl.textContent = v || app.name; renderEditorCanvas(); }));

  if (node.type === 'router') {
    stack.append(el('p', 'muted', 'Bấm nút + bên phải bubble Router để mở thêm nhánh. Sau đó bấm nhãn giữa từng dây nối để cấu hình Filter hoặc Fallback.'));
  } else if (node.type === 'iterator') {
    stack.append(mkField('Trường mảng cần lặp', cfg.arrayField, v => { cfg.arrayField = v; }), mkField('Ký tự tách (nếu là chuỗi)', cfg.separator, v => { cfg.separator = v; }));
  } else if (node.type === 'aggregator') {
    stack.append(mkField('Mẫu từng dòng', cfg.itemTemplate, v => { cfg.itemTemplate = v; }), mkField('Ký tự nối', cfg.separator, v => { cfg.separator = v; }));
  } else if (node.type === 'filter') {
    stack.append(mkField('Trường kiểm tra', cfg.field, v => { cfg.field = v; }));
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['equals', 'Bằng (=)'], ['not_equals', 'Khác (!=)'], ['contains', 'Chứa'], ['in', 'Thuộc danh sách'], ['gt', 'Lớn hơn'], ['lt', 'Nhỏ hơn'], ['exists', 'Có tồn tại']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operator || 'equals'))));
    opSel.addEventListener('change', () => { cfg.operator = opSel.value; setDirty(true); });
    const ol = el('label', '', 'Toán tử'); ol.append(opSel);
    stack.append(ol, mkField('Giá trị', cfg.value, v => { cfg.value = v; }));
  } else if (node.type === 'datastore') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    const ogStore = document.createElement('optgroup'); ogStore.label = 'Bảng dữ liệu (Data Store)';
    [
      ['add_replace', 'Thêm / Ghi đè dòng (Add / Replace)'],
      ['get_record', 'Lấy 1 dòng theo Key (Get Record)'],
      ['search_records', 'Tìm kiếm dòng theo cột (Search)'],
      ['update_record', 'Cập nhật dòng (Update Record)'],
      ['delete_record', 'Xóa dòng theo Key (Delete Record)'],
      ['count_records', 'Đếm số dòng (Count Records)'],
    ].forEach(([v, l]) => ogStore.append(new Option(l, v, false, v === (cfg.operation || 'get'))));
    const ogKv = document.createElement('optgroup'); ogKv.label = 'KV / TTL (Chống spam & Cache)';
    [
      ['get', 'KV · Đọc khóa (GET)'],
      ['set', 'KV · Ghi khóa (SET)'],
      ['increment', 'KV · Tăng bộ đếm (INCREMENT)'],
      ['delete', 'KV · Xóa khóa (DELETE)'],
    ].forEach(([v, l]) => ogKv.append(new Option(l, v, false, v === (cfg.operation || 'get'))));
    opSel.append(ogStore, ogKv);
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; setDirty(true); renderInspectorDrawer(); });
    const ol = el('label', '', 'Thao tác'); ol.append(opSel);
    stack.append(ol);

    const curOp = String(cfg.operation || 'get').toLowerCase();
    const isStoreOp = ['add_replace', 'get_record', 'search_records', 'update_record', 'delete_record', 'count_records'].includes(curOp);

    if (isStoreOp) {
      const storeWrap = el('label', '', 'Bảng dữ liệu');
      const storeRow = el('div', 'cred-picker-row');
      const stSel = el('select'); stSel.disabled = !canEdit;
      stSel.append(new Option('— Chọn bảng dữ liệu —', '', false, !cfg.storeId));
      state.stores.forEach(s => stSel.append(new Option(`${s.name} (${(s.columns || []).length} cột)`, s.id, false, s.id === cfg.storeId)));
      stSel.addEventListener('change', () => { cfg.storeId = stSel.value || ''; setDirty(true); renderInspectorDrawer(); });
      storeRow.append(stSel);
      if (canEdit) {
        const addStBtn = el('button', 'btn-ghost btn-sm cred-quick-add');
        addStBtn.type = 'button';
        addStBtn.title = 'Tạo bảng dữ liệu mới';
        addStBtn.append(makeIcon('plus', 14));
        addStBtn.addEventListener('click', () => {
          openStoreDialog(null, {
            onCreated: newStore => {
              cfg.storeId = newStore.id;
              setDirty(true);
              renderInspectorDrawer();
            },
          });
        });
        storeRow.append(addStBtn);
      }
      storeWrap.append(storeRow);
      stack.append(storeWrap);

      const selStore = state.stores.find(s => s.id === cfg.storeId);
      const cols = selStore?.columns || [];

      if (curOp === 'add_replace' || curOp === 'update_record') {
        stack.append(mkField(
          curOp === 'add_replace' ? 'Key (để trống = tự sinh ngẫu nhiên 16 ký tự)' : 'Key dòng cần cập nhật *',
          cfg.key,
          v => { cfg.key = v; },
        ));
        if (!cfg.record || typeof cfg.record !== 'object' || Array.isArray(cfg.record)) cfg.record = {};
        if (cols.length > 0) {
          stack.append(el('small', 'muted', 'Các cột của bảng (kéo-thả biến từ INPUT vào từng ô):'));
          cols.forEach(c => {
            stack.append(mkField(`${c.name} (${c.type})`, cfg.record[c.name] ?? '', v => {
              cfg.record[c.name] = v;
            }));
          });
        } else {
          stack.append(buildKeyValueOrJsonEditor({
            id: `ds_rec_${node.id}`,
            label: 'Dữ liệu dòng (Fields / JSON)',
            valueObj: cfg.record,
            onChange: obj => { cfg.record = obj; },
            canEdit,
          }));
        }
      } else if (curOp === 'get_record' || curOp === 'delete_record') {
        stack.append(mkField('Key dòng *', cfg.key, v => { cfg.key = v; }));
      } else {
        stack.append(mkField('Tìm nhanh toàn bảng (tùy chọn)', cfg.query, v => { cfg.query = v; }));
        const colSel = el('select'); colSel.disabled = !canEdit;
        colSel.append(new Option('— Không lọc cột —', '', false, !cfg.filterColumn));
        colSel.append(new Option('key (khóa chính)', 'key', false, cfg.filterColumn === 'key'));
        cols.forEach(c => colSel.append(new Option(`${c.name} (${c.type})`, c.name, false, cfg.filterColumn === c.name)));
        colSel.addEventListener('change', () => { cfg.filterColumn = colSel.value; setDirty(true); });
        const cl = el('label', '', 'Lọc theo cột'); cl.append(colSel);

        const fOpSel = el('select'); fOpSel.disabled = !canEdit;
        [['equals', '='], ['not_equals', '!='], ['contains', 'Chứa'], ['gt', '>'], ['gte', '>='], ['lt', '<'], ['lte', '<='], ['exists', 'Tồn tại'], ['not_exists', 'Không tồn tại']].forEach(([v, l]) => fOpSel.append(new Option(l, v, false, v === (cfg.filterOperator || 'equals'))));
        fOpSel.addEventListener('change', () => { cfg.filterOperator = fOpSel.value; setDirty(true); });
        const fol = el('label', '', 'Toán tử lọc'); fol.append(fOpSel);
        stack.append(cl, fol, mkField('Giá trị lọc', cfg.filterValue, v => { cfg.filterValue = v; }));
        if (curOp === 'search_records') {
          stack.append(mkField('Số dòng tối đa', cfg.limit ?? 50, v => { cfg.limit = Number(v || 50); }, { type: 'number' }));
        }
      }
    } else {
      stack.append(mkField('Khóa (Key)', cfg.key, v => { cfg.key = v; }), mkField('Giá trị (SET)', cfg.value, v => { cfg.value = v; }), mkField('TTL giây (0 = vĩnh viễn)', cfg.ttlSeconds ?? 0, v => { cfg.ttlSeconds = Number(v || 0); }, { type: 'number' }));
    }
  } else if (node.type === 'text_parser') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['trim_lower', 'Cắt & chữ thường'], ['trim_upper', 'Cắt & chữ HOA'], ['split', 'Tách mảng (Split)'], ['replace', 'Thay thế chuỗi'], ['substring', 'Cắt vị trí'], ['regex_extract', 'Regex Extract']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'trim_lower'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; setDirty(true); });
    const ol = el('label', '', 'Phép xử lý'); ol.append(opSel);
    stack.append(ol, mkField('Chuỗi đầu vào', cfg.input, v => { cfg.input = v; }), mkField('Pattern / Từ khóa', cfg.pattern, v => { cfg.pattern = v; }), mkField('Thay thế / Ký tự tách', cfg.replacement, v => { cfg.replacement = v; cfg.separator = v; }));
  } else if (node.type === 'date_time') {
    stack.append(mkField('Thời gian đầu vào (trống = hiện tại)', cfg.input, v => { cfg.input = v; }), mkField('Múi giờ', cfg.timezone || 'Asia/Ho_Chi_Minh', v => { cfg.timezone = v; }), mkField('Cộng/trừ ngày', cfg.offsetDays ?? 0, v => { cfg.offsetDays = Number(v || 0); }, { type: 'number' }), mkField('Cộng/trừ phút', cfg.offsetMinutes ?? 0, v => { cfg.offsetMinutes = Number(v || 0); }, { type: 'number' }));
  } else if (node.type === 'set_variable') {
    stack.append(buildKeyValueOrJsonEditor({
      id: `sv_${node.id}`, label: 'Biến tạm ({{vars.key}})', valueObj: cfg.vars || {},
      onChange: obj => { cfg.vars = obj; }, canEdit,
    }));
  } else if (node.type === 'transform') {
    stack.append(buildKeyValueOrJsonEditor({
      id: `tr_${node.id}`, label: 'Dữ liệu đầu ra (Mapping)', valueObj: cfg.output || {},
      onChange: obj => { cfg.output = obj; }, canEdit,
    }));
  } else if (node.type === 'send_email') {
    stack.append(mkField('Người nhận', cfg.to, v => { cfg.to = v; }), mkField('Tiêu đề', cfg.subject, v => { cfg.subject = v; }), mkField('Nội dung (Plain text)', cfg.text, v => { cfg.text = v; }, { textarea: true }), mkField('HTML tùy chỉnh (tùy chọn)', cfg.html, v => { cfg.html = v; }, { textarea: true, mono: true }));
  } else if (node.type === 'it_asset_ticket') {
    stack.append(mkField('Tiêu đề Ticket', cfg.title, v => { cfg.title = v; }), mkField('Mô tả', cfg.description, v => { cfg.description = v; }, { textarea: true }), mkField('Email nhân viên', cfg.email, v => { cfg.email = v; }));
  } else if (node.type === 'it_asset_lookup') {
    stack.append(mkField('Email / Tên / Mã NV', cfg.query || cfg.email, v => { cfg.query = v; }));
  } else if (node.type === 'docs_search') {
    stack.append(mkField('Từ khóa tìm', cfg.query, v => { cfg.query = v; }), mkField('Số kết quả tối đa', cfg.limit ?? 5, v => { cfg.limit = Number(v || 5); }, { type: 'number' }));
    const incChk = el('input'); incChk.type = 'checkbox'; incChk.checked = Boolean(cfg.includeInternal); incChk.disabled = !canEdit;
    incChk.addEventListener('change', () => { cfg.includeInternal = incChk.checked; setDirty(true); });
    const il = el('label', 'check-row'); il.append(incChk, el('span', '', 'Bao gồm tài liệu nội bộ IT')); stack.append(il);
  } else if (node.type === 'desk_action') {
    const actSel = el('select'); actSel.disabled = !canEdit;
    [['create_ticket', 'Tạo ticket mới'], ['add_comment', 'Thêm ghi chú / bình luận'], ['update_ticket', 'Cập nhật ticket'], ['list_tickets', 'Lấy danh sách ticket']].forEach(([v, l]) => actSel.append(new Option(l, v, false, v === (cfg.action || 'create_ticket'))));
    actSel.addEventListener('change', () => { cfg.action = actSel.value; setDirty(true); renderInspectorDrawer(); });
    const al = el('label', '', 'Thao tác Desk'); al.append(actSel); stack.append(al);
    if (cfg.action === 'create_ticket' || !cfg.action) {
      stack.append(mkField('Tiêu đề', cfg.title, v => { cfg.title = v; }), mkField('Mô tả', cfg.description, v => { cfg.description = v; }, { textarea: true }), mkField('Mức độ (low/medium/high/urgent)', cfg.priority || 'medium', v => { cfg.priority = v; }));
    } else if (cfg.action === 'add_comment') {
      stack.append(mkField('Mã Ticket Desk', cfg.ticketCode, v => { cfg.ticketCode = v; }), mkField('Nội dung ghi chú', cfg.body, v => { cfg.body = v; }, { textarea: true }));
      const intChk = el('input'); intChk.type = 'checkbox'; intChk.checked = cfg.isInternal !== false; intChk.disabled = !canEdit;
      intChk.addEventListener('change', () => { cfg.isInternal = intChk.checked; setDirty(true); });
      const il = el('label', 'check-row'); il.append(intChk, el('span', '', 'Ghi chú nội bộ IT')); stack.append(il);
    } else if (cfg.action === 'update_ticket') {
      stack.append(mkField('Mã Ticket Desk', cfg.ticketCode, v => { cfg.ticketCode = v; }), mkField('Trạng thái mới', cfg.status, v => { cfg.status = v; }), mkField('Người phụ trách', cfg.assigneeName, v => { cfg.assigneeName = v; }));
    } else {
      stack.append(mkField('Lọc trạng thái', cfg.status, v => { cfg.status = v; }), mkField('Giới hạn dòng', cfg.limit ?? 20, v => { cfg.limit = Number(v || 20); }, { type: 'number' }));
    }
  } else if (node.type === 'chat_notify') {
    const ch = String(cfg.channel || 'teams').toLowerCase();
    cfg.channel = ch;
    const chLabels = { slack: 'Slack', teams: 'Microsoft Teams', telegram: 'Telegram', discord: 'Discord' };
    const chLabel = chLabels[ch] || ch;
    const connPicker = buildConnectionPicker({
      label: `Kết nối ${chLabel}`,
      kind: ch,
      filterFn: c => c.kind === ch,
      placeholder: `— Chọn kết nối ${chLabel} —`,
      value: cfg.connectionId || '',
      canEdit,
      onChange: v => {
        cfg.connectionId = v;
        if (ch === 'slack') renderInspectorDrawer();
      },
    });
    if (ch === 'slack') {
      const selectedConn = state.connections.find(c => c.id === cfg.connectionId);
      const isBotConn = selectedConn?.meta?.authType === 'bot_token';
      const msgType = String(cfg.messageType || 'blocks').toLowerCase();
      const mtSel = el('select'); mtSel.disabled = !canEdit;
      [
        ['text', 'Tin nhắn văn bản đơn (Simple Text, giống n8n)'],
        ['blocks', 'Slack Block Kit (Tiêu đề + Mức độ + Nút)'],
      ].forEach(([v, l]) => mtSel.append(new Option(l, v, false, v === msgType)));
      mtSel.addEventListener('change', () => { cfg.messageType = mtSel.value; setDirty(true); renderInspectorDrawer(); });
      const mtl = el('label', '', 'Kiểu tin nhắn (Message Type)'); mtl.append(mtSel);

      stack.append(
        connPicker,
        mkField('Kênh Slack (Channel ID / #kênh — trống = mặc định của kết nối)', cfg.slackChannel, v => { cfg.slackChannel = v; }),
      );
      if (!isBotConn) {
        stack.append(mkField('Webhook URL (chỉ nhập nếu không dùng kết nối đã lưu)', cfg.url, v => { cfg.url = v; }));
      }
      stack.append(mtl);
      if (msgType === 'text') {
        stack.append(
          mkField('Nội dung tin nhắn (Message Text)', cfg.message, v => { cfg.message = v; }, { textarea: true }),
          mkField('Thread TS (tùy chọn — trả lời vào chuỗi)', cfg.threadTs, v => { cfg.threadTs = v; }),
        );
      } else {
        const sevSel = el('select'); sevSel.disabled = !canEdit;
        [['info', 'Thông tin (Info)'], ['warn', 'Cảnh báo (Warn)'], ['critical', 'Khẩn cấp (Critical)']].forEach(([v, l]) => sevSel.append(new Option(l, v, false, v === (cfg.severity || 'info'))));
        sevSel.addEventListener('change', () => { cfg.severity = sevSel.value; setDirty(true); });
        const sl = el('label', '', 'Mức độ'); sl.append(sevSel);
        stack.append(
          sl,
          mkField('Tiêu đề', cfg.title, v => { cfg.title = v; }),
          mkField('Nội dung', cfg.message, v => { cfg.message = v; }, { textarea: true }),
          mkField('Link URL (tùy chọn)', cfg.linkUrl, v => { cfg.linkUrl = v; }),
          mkField('Thread TS (tùy chọn — trả lời vào chuỗi)', cfg.threadTs, v => { cfg.threadTs = v; }),
        );
      }
    } else {
      const sevSel = el('select'); sevSel.disabled = !canEdit;
      [['info', 'Thông tin (Info)'], ['warn', 'Cảnh báo (Warn)'], ['critical', 'Khẩn cấp (Critical)']].forEach(([v, l]) => sevSel.append(new Option(l, v, false, v === (cfg.severity || 'info'))));
      sevSel.addEventListener('change', () => { cfg.severity = sevSel.value; setDirty(true); });
      const sl = el('label', '', 'Mức độ'); sl.append(sevSel);
      stack.append(connPicker, sl);
      if (ch === 'telegram') {
        stack.append(
          mkField('Telegram Chat ID (trống = mặc định của kết nối)', cfg.chatId, v => { cfg.chatId = v; }),
          mkField('Bot API URL (nếu chưa chọn kết nối)', cfg.url, v => { cfg.url = v; }),
        );
      } else {
        stack.append(mkField('Webhook URL (nếu chưa chọn kết nối)', cfg.url, v => { cfg.url = v; }));
      }
      stack.append(mkField('Tiêu đề', cfg.title, v => { cfg.title = v; }), mkField('Nội dung', cfg.message, v => { cfg.message = v; }, { textarea: true }), mkField('Link URL (tùy chọn)', cfg.linkUrl, v => { cfg.linkUrl = v; }));
    }
  } else if (node.type === 'webhook_response') {
    stack.append(
      mkField('HTTP Status Code', cfg.statusCode ?? 200, v => { cfg.statusCode = Number(v || 200); }, { type: 'number' }),
      buildKeyValueOrJsonEditor({
        id: `wr_${node.id}`, label: 'Body phản hồi', valueObj: (cfg.body && typeof cfg.body === 'object' && !Array.isArray(cfg.body)) ? cfg.body : { ok: true },
        onChange: obj => { cfg.body = obj; }, canEdit,
      }),
    );
  } else if (node.type === 'html_extract') {
    stack.append(
      mkField('URL HTTPS công khai', cfg.url, v => { cfg.url = v; }),
      buildKeyValueOrJsonEditor({
        id: `hx_${node.id}`, label: 'Trường → CSS Selector', valueObj: cfg.selectors || { heading: 'h1' },
        onChange: obj => { cfg.selectors = obj; }, canEdit, allowDropZone: false,
      }),
    );
  } else if (node.type === 'rss_reader') {
    stack.append(mkField('RSS / Atom URL', cfg.url, v => { cfg.url = v; }), mkField('Số bài tối đa', cfg.limit ?? 10, v => { cfg.limit = Number(v || 10); }, { type: 'number' }));
    const dChk = el('input'); dChk.type = 'checkbox'; dChk.checked = Boolean(cfg.dedup); dChk.disabled = !canEdit;
    dChk.addEventListener('change', () => { cfg.dedup = dChk.checked; setDirty(true); });
    const dl = el('label', 'check-row'); dl.append(dChk, el('span', '', 'Chống trùng bài qua Data Store')); stack.append(dl);
  } else if (node.type === 'net_probe') {
    const mSel = el('select'); mSel.disabled = !canEdit;
    [['http', 'HTTP Endpoint Probe'], ['dns', 'DNS-over-HTTPS (1.1.1.1)']].forEach(([v, l]) => mSel.append(new Option(l, v, false, v === (cfg.mode || 'http'))));
    mSel.addEventListener('change', () => { cfg.mode = mSel.value; setDirty(true); renderInspectorDrawer(); });
    const ml = el('label', '', 'Chế độ'); ml.append(mSel); stack.append(ml);
    if (cfg.mode === 'dns') stack.append(mkField('Tên miền', cfg.domain, v => { cfg.domain = v; }), mkField('Loại bản ghi (A/MX/TXT/CNAME)', cfg.recordType || 'A', v => { cfg.recordType = v; }));
    else stack.append(mkField('URL HTTPS', cfg.url, v => { cfg.url = v; }), mkField('Status mong đợi', cfg.expectedStatus ?? 200, v => { cfg.expectedStatus = Number(v || 200); }, { type: 'number' }), mkField('Phải chứa chuỗi', cfg.containsText, v => { cfg.containsText = v; }));
  } else if (node.type === 'data_format') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['html_table', 'Mảng → Bảng HTML'], ['csv_build', 'Mảng → CSV'], ['markdown_html', 'Markdown → HTML'], ['json_parse', 'Chuỗi → JSON']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'html_table'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; setDirty(true); renderInspectorDrawer(); });
    const ol = el('label', '', 'Định dạng'); ol.append(opSel); stack.append(ol);
    if (cfg.operation === 'html_table' || cfg.operation === 'csv_build' || !cfg.operation) {
      stack.append(mkField('Đường dẫn mảng', cfg.sourceField, v => { cfg.sourceField = v; }), mkField('Cột (phẩy)', Array.isArray(cfg.columns) ? cfg.columns.join(',') : (cfg.columns || ''), v => { cfg.columns = v; }));
    } else {
      stack.append(mkField('Nội dung đầu vào', cfg.input, v => { cfg.input = v; }, { textarea: true, mono: true }));
    }
  } else if (node.type === 'crypto_util') {
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['sha256', 'SHA-256 Hash'], ['hmac_sha256', 'Ký HMAC-SHA256'], ['hmac_verify', 'Xác thực HMAC'], ['base64_encode', 'Mã hóa Base64'], ['base64_decode', 'Giải mã Base64'], ['random_token', 'Sinh token'], ['uuid', 'Sinh UUID v4']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'sha256'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; setDirty(true); renderInspectorDrawer(); });
    const ol = el('label', '', 'Phép toán'); ol.append(opSel);
    stack.append(ol, mkField('Đầu vào', cfg.input, v => { cfg.input = v; }));
    if (cfg.operation === 'hmac_sha256' || cfg.operation === 'hmac_verify') {
      stack.append(
        buildConnectionPicker({
          label: 'Kết nối chứa Secret (tùy chọn, dùng Signing Secret Slack)',
          kind: 'slack',
          filterFn: () => true,
          showKind: true,
          placeholder: '— Không dùng kết nối —',
          value: cfg.connectionId || '',
          canEdit,
          onChange: v => { cfg.connectionId = v; },
        }),
        mkField('Secret Key', cfg.secret, v => { cfg.secret = v; }),
      );
    }
    if (cfg.operation === 'hmac_verify') stack.append(mkField('Chữ ký nhận được', cfg.signature, v => { cfg.signature = v; }));
  } else if (node.type === 'google_sheets') {
    const cl = buildConnectionPicker({
      label: 'Kết nối Service Account',
      kind: 'google_sheets',
      filterFn: c => c.kind === 'google_sheets',
      placeholder: '— Chọn kết nối Google Sheets —',
      value: cfg.connectionId || '',
      canEdit,
      onChange: v => { cfg.connectionId = v; },
    });
    const opSel = el('select'); opSel.disabled = !canEdit;
    [['read_rows', 'Đọc các dòng'], ['append_row', 'Thêm dòng mới'], ['lookup_row', 'Tra cứu 1 dòng']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (cfg.operation || 'append_row'))));
    opSel.addEventListener('change', () => { cfg.operation = opSel.value; setDirty(true); renderInspectorDrawer(); });
    const ol = el('label', '', 'Thao tác'); ol.append(opSel);
    stack.append(cl, ol, mkField('Spreadsheet ID', cfg.spreadsheetId, v => { cfg.spreadsheetId = v; }), mkField('Range', cfg.range || 'Sheet1!A:D', v => { cfg.range = v; }));
    if (cfg.operation === 'append_row' || !cfg.operation) stack.append(mkField('Giá trị dòng (JSON array hoặc dấu phẩy)', Array.isArray(cfg.values) ? JSON.stringify(cfg.values) : (cfg.values || ''), v => { try { cfg.values = JSON.parse(v); } catch { cfg.values = v; } }, { mono: true }));
    else if (cfg.operation === 'lookup_row') stack.append(mkField('Tên cột', cfg.matchColumn, v => { cfg.matchColumn = v; }), mkField('Giá trị khớp', cfg.matchValue, v => { cfg.matchValue = v; }));
  } else if (node.type === 'ai_node') {
    const pSel = el('select'); pSel.disabled = !canEdit;
    [['workers_ai', 'Cloudflare Workers AI (Free 50/ngày)'], ['gemini', 'Google Gemini (BYOK)'], ['openai', 'OpenAI / Tương thích (BYOK)']].forEach(([v, l]) => pSel.append(new Option(l, v, false, v === (cfg.provider || 'workers_ai'))));
    pSel.addEventListener('change', () => { cfg.provider = pSel.value; setDirty(true); renderInspectorDrawer(); });
    const pl = el('label', '', 'Nhà cung cấp AI'); pl.append(pSel);
    const tSel = el('select'); tSel.disabled = !canEdit;
    [['summarize', 'Tóm tắt tiếng Việt'], ['classify', 'Phân loại ticket (JSON)'], ['extract_json', 'Trích xuất JSON'], ['translate_vi', 'Dịch sang tiếng Việt'], ['custom', 'Prompt tùy chỉnh']].forEach(([v, l]) => tSel.append(new Option(l, v, false, v === (cfg.task || 'summarize'))));
    tSel.addEventListener('change', () => { cfg.task = tSel.value; setDirty(true); renderInspectorDrawer(); });
    const tl = el('label', '', 'Tác vụ'); tl.append(tSel);
    stack.append(pl, tl);
    if (cfg.provider === 'gemini' || cfg.provider === 'openai') {
      const wantKind = cfg.provider === 'gemini' ? 'ai_gemini' : 'ai_openai';
      const cl = buildConnectionPicker({
        label: 'Kết nối API Key',
        kind: wantKind,
        filterFn: c => c.kind === wantKind,
        placeholder: '— Chọn kết nối API Key —',
        value: cfg.connectionId || '',
        canEdit,
        onChange: v => { cfg.connectionId = v; },
      });
      stack.append(cl);
    }
    stack.append(mkField('Model (tùy chọn)', cfg.model, v => { cfg.model = v; }), mkField('Nội dung đầu vào', cfg.input, v => { cfg.input = v; }, { textarea: true }));
    if (cfg.task === 'extract_json') stack.append(mkField('Mô tả trường JSON', cfg.schemaHint, v => { cfg.schemaHint = v; }));
    if (cfg.task === 'custom') stack.append(mkField('System Prompt', cfg.systemPrompt, v => { cfg.systemPrompt = v; }, { textarea: true }));
  } else if (node.type === 'http_request') {
    const cl = buildConnectionPicker({
      label: 'Kết nối đã lưu',
      kind: 'http',
      filterFn: () => true,
      showKind: true,
      placeholder: '— Không dùng kết nối đã lưu —',
      value: cfg.connectionId || '',
      canEdit,
      onChange: v => { cfg.connectionId = v; },
    });
    stack.append(
      cl,
      mkField('URL HTTPS', cfg.url, v => { cfg.url = v; }),
      buildKeyValueOrJsonEditor({
        id: `http_${node.id}`, label: 'Body gửi đi', valueObj: (cfg.body && typeof cfg.body === 'object' && !Array.isArray(cfg.body)) ? cfg.body : {},
        onChange: obj => { cfg.body = obj; }, canEdit,
      }),
    );
  }

  const errSel = el('select'); errSel.disabled = !canEdit;
  [['stop', 'Dừng nhánh khi lỗi (mặc định)'], ['ignore', 'Bỏ qua lỗi & chạy tiếp'], ['resume', 'Ưu tiên nhánh Error Route']].forEach(([v, l]) => errSel.append(new Option(l, v, false, v === (node.onError || 'stop'))));
  errSel.addEventListener('change', () => { node.onError = errSel.value; setDirty(true); });
  const elbl = el('label', '', 'Khi module bị lỗi'); elbl.append(errSel);
  stack.append(elbl);

  if (canEdit) {
    const others = g.nodes.filter(n => n.id !== node.id);
    if (others.length) {
      const connRow = el('div', 'inline-row');
      connRow.style.flexWrap = 'nowrap';
      const targetSel = el('select');
      others.forEach(o => targetSel.append(new Option(`Nối tới: ${o.name} (${o.id})`, o.id)));
      const connBtn = el('button', 'btn-ghost btn-sm', 'Nối dây'); connBtn.type = 'button';
      connBtn.addEventListener('click', () => {
        const tgt = targetSel.value;
        if (!g.edges.some(e => e.source === node.id && e.target === tgt)) {
          g.edges.push({ id: nextEdgeId(g), source: node.id, target: tgt, label: '', isFallback: false, isErrorRoute: false, filter: null });
          setDirty(true);
          renderEdgesOnly();
          toast('Đã nối dây.');
        }
      });
      connRow.append(targetSel, connBtn);
      stack.append(connRow);
    }
  }

  const runRes = getNodeRunResult(node.id);
  const rightPane = el('div', 'config-pane');
  rightPane.append(stack);
  body.replaceChildren(buildInputTreePane(g, node.id, 'node'), rightPane, buildOutputPane(node, runRes));
}

async function saveCurrentFlow() {
  if (!state.draftFlow || !state.me?.canEdit) return false;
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
          enabled: state.draftFlow.enabled !== false,
        }),
      });
      state.selectedFlowId = res.flow.id;
      state.draftFlow = structuredClone(res.flow);
      state.lastWebhookToken = res.webhookToken || '';
      syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow }), { replace: true });
      toast('Đã tạo quy trình mới!');
    }
    setDirty(false);
    await Promise.all([loadOverview(), loadFlows()]);
    renderEditorTopBars();
    renderEditorCanvas();
    if (state.selection) renderInspectorDrawer();
    return true;
  } catch (err) {
    toast(err.message);
    return false;
  }
}

function showUnsavedDialog(flowName) {
  return new Promise(resolve => {
    const dialog = document.getElementById('unsaved-dialog');
    const msgEl = document.getElementById('unsaved-message');
    const stayBtn = document.getElementById('unsaved-stay-btn');
    const discardBtn = document.getElementById('unsaved-discard-btn');
    const saveBtn = document.getElementById('unsaved-save-btn');
    if (!dialog || !msgEl || !stayBtn || !discardBtn || !saveBtn) {
      resolve('discard');
      return;
    }
    msgEl.textContent = `Quy trình "${flowName || 'Quy trình mới'}" có thay đổi chưa được lưu. Bạn muốn lưu lại trước khi rời đi không?`;

    const cleanup = choice => {
      stayBtn.removeEventListener('click', onStay);
      discardBtn.removeEventListener('click', onDiscard);
      saveBtn.removeEventListener('click', onSave);
      dialog.removeEventListener('cancel', onStay);
      if (dialog.open) dialog.close();
      resolve(choice);
    };
    const onStay = ev => { if (ev?.preventDefault) ev.preventDefault(); cleanup('stay'); };
    const onDiscard = () => cleanup('discard');
    const onSave = () => cleanup('save');

    stayBtn.addEventListener('click', onStay);
    discardBtn.addEventListener('click', onDiscard);
    saveBtn.addEventListener('click', onSave);
    dialog.addEventListener('cancel', onStay);
    dialog.showModal();
    stayBtn.focus();
  });
}

async function confirmLeaveEditorIfDirty() {
  if (state.activeView !== 'editor' || !state.dirty || !state.me?.canEdit || !state.draftFlow) {
    return true;
  }
  const choice = await showUnsavedDialog(state.draftFlow.name);
  if (choice === 'stay') return false;
  if (choice === 'save') {
    const saved = await saveCurrentFlow();
    return Boolean(saved);
  }
  setDirty(false);
  return true;
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(node => {
    node.replaceChildren(makeIcon(node.dataset.icon, 19));
  });
  document.getElementById('editor-back-btn').replaceChildren(makeIcon('back', 18));
  document.getElementById('editor-settings-btn').replaceChildren(makeIcon('settings', 17));
  document.getElementById('editor-find-btn').replaceChildren(makeIcon('search', 17));
  document.getElementById('editor-delete-btn').replaceChildren(makeIcon('trash', 17));
  document.getElementById('dock-run-icon').replaceChildren(makeIcon('play', 14));
  document.getElementById('editor-payload-btn').replaceChildren(makeIcon('braces', 17));
  document.getElementById('dock-save-icon').replaceChildren(makeIcon('save', 14));
  document.getElementById('zoom-out-btn').replaceChildren(makeIcon('minus', 16));
  document.getElementById('zoom-in-btn').replaceChildren(makeIcon('plus', 16));
  document.getElementById('auto-layout-btn').replaceChildren(makeIcon('grid', 17));
  document.getElementById('editor-runs-btn').replaceChildren(makeIcon('runs', 17));
  document.getElementById('history-refresh-btn')?.replaceChildren(makeIcon('runs', 15));
  document.getElementById('history-close-btn')?.replaceChildren(makeIcon('close', 16));
  document.getElementById('dock-add-btn').replaceChildren(makeIcon('plus', 18));
  document.getElementById('big-start-symbol').replaceChildren(makeIcon('plus', 46));
  document.getElementById('inspector-close-btn').replaceChildren(makeIcon('close', 17));
}

function bindEvents() {
  document.querySelectorAll('#rail-nav .rail-item').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!(await confirmLeaveEditorIfDirty())) return;
      const target = btn.dataset.nav || 'overview:workflows';
      if (target.startsWith('overview:')) {
        switchView('overview', target.split(':')[1]);
      } else {
        switchView(target);
      }
    });
  });
  document.querySelectorAll('.ov-tab').forEach(tab => {
    tab.addEventListener('click', () => switchOverviewTab(tab.dataset.ovTab));
  });
  document.getElementById('rail-home-btn').addEventListener('click', async () => {
    if (!(await confirmLeaveEditorIfDirty())) return;
    switchView('overview', 'workflows');
  });
  document.getElementById('go-templates-btn').addEventListener('click', () => switchView('templates'));

  // Overview filters & pagination
  ['wf-search', 'wf-filter', 'wf-sort'].forEach(id => {
    const elNode = document.getElementById(id);
    if (elNode) elNode.addEventListener(id === 'wf-search' ? 'input' : 'change', () => { state.wfPage = 1; renderWorkflowsTab(); });
  });
  document.getElementById('cred-search')?.addEventListener('input', renderCredentialsTab);
  document.getElementById('cred-filter')?.addEventListener('change', renderCredentialsTab);
  document.getElementById('var-search')?.addEventListener('input', renderVariablesTab);
  document.getElementById('runs-status-filter')?.addEventListener('change', renderRunsView);

  document.getElementById('add-cred-btn')?.addEventListener('click', () => openCredDialog(null));
  document.getElementById('add-var-btn')?.addEventListener('click', () => openVarDialog(null));

  const createNew = () => openFlowInEditor({
    name: 'Quy trình mới',
    description: '',
    triggerType: 'webhook',
    triggerConfig: {},
    enabled: true,
    graph: { version: 2, triggerUi: { x: 140, y: 240 }, nodes: [], edges: [] },
  });
  document.getElementById('new-scenario-btn').addEventListener('click', createNew);

  // Editor top pills
  document.getElementById('editor-back-btn').addEventListener('click', async () => {
    if (!(await confirmLeaveEditorIfDirty())) return;
    await Promise.all([loadOverview(), loadFlows()]);
    switchView('overview', 'workflows');
  });
  document.getElementById('editor-name-input').addEventListener('input', ev => {
    if (!state.draftFlow) return;
    state.draftFlow.name = ev.target.value;
    setDirty(true);
  });
  document.getElementById('editor-settings-btn').addEventListener('click', () => {
    state.selection = { kind: 'trigger', id: 'trigger' };
    renderEditorCanvas();
    renderInspectorDrawer();
  });
  document.getElementById('editor-trigger-chip').addEventListener('click', () => {
    state.selection = { kind: 'trigger', id: 'trigger' };
    renderEditorCanvas();
    renderInspectorDrawer();
  });
  document.getElementById('editor-payload-btn').addEventListener('click', () => {
    state.selection = { kind: 'trigger', id: 'trigger' };
    renderEditorCanvas();
    renderInspectorDrawer();
  });
  document.getElementById('editor-active-switch').addEventListener('change', async ev => {
    if (!state.draftFlow) return;
    if (!state.draftFlow.id) {
      state.draftFlow.enabled = ev.target.checked;
      document.getElementById('editor-active-label').textContent = ev.target.checked ? 'Bật' : 'Tắt';
      setDirty(true);
      return;
    }
    try {
      const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ enabled: ev.target.checked }),
      });
      state.draftFlow.enabled = res.enabled;
      document.getElementById('editor-active-label').textContent = res.enabled ? 'Bật' : 'Tắt';
      toast(res.enabled ? 'Đã bật quy trình.' : 'Đã tạm tắt quy trình.');
      await Promise.all([loadOverview(), loadFlows()]);
    } catch (err) {
      ev.target.checked = !ev.target.checked;
      toast(err.message);
    }
  });
  document.getElementById('editor-delete-btn').addEventListener('click', async () => {
    if (!state.draftFlow?.id) return;
    const confirmed = await showConfirmDialog({
      title: 'Xóa quy trình?',
      message: `Quy trình "${state.draftFlow.name}" cùng toàn bộ lịch sử chạy sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
      confirmLabel: 'Xóa quy trình',
      cancelLabel: 'Hủy',
      danger: true,
    });
    if (!confirmed) return;
    await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}`, { method: 'DELETE' });
    state.draftFlow = null;
    state.selectedFlowId = null;
    toast('Đã xóa quy trình.');
    await Promise.all([loadOverview(), loadFlows()]);
    switchView('overview', 'workflows');
  });

  // Canvas & Find popover — clicking anywhere outside the inspector closes it
  document.getElementById('view-editor').addEventListener('click', ev => {
    const target = ev.target;
    if (!(target instanceof Element)) return;
    if (!target.isConnected) return;
    const findPop = document.getElementById('find-popover');
    if (findPop && !findPop.hidden && !target.closest('#find-popover, #editor-find-btn')) {
      findPop.hidden = true;
    }
    if (!state.selection) return;
    if (document.querySelector('dialog[open]')) return;
    if (target.closest(
      '#inspector-drawer, #editor-history-drawer, #editor-history-banner, .node-wrap, .edge-pill-group, .canvas-edge-path, ' +
      '#editor-settings-btn, #editor-trigger-chip, #editor-payload-btn, ' +
      '#editor-run-btn, #editor-save-btn, #editor-runs-btn, #find-popover, #editor-find-btn, ' +
      '#app-picker, #picker-backdrop, dialog',
    )) {
      return;
    }
    state.selection = null;
    renderEditorCanvas();
    renderInspectorDrawer();
  });
  document.getElementById('editor-find-btn').addEventListener('click', () => {
    const pop = document.getElementById('find-popover');
    pop.hidden = !pop.hidden;
    if (!pop.hidden) {
      const inp = document.getElementById('find-module-input');
      inp.value = '';
      renderFindResults('');
      inp.focus();
    }
  });
  const renderFindResults = q => {
    const host = document.getElementById('find-module-results');
    const nodes = state.draftFlow?.graph?.nodes || [];
    const hits = nodes.filter(n => !q || `${n.name} ${n.id} ${n.type}`.toLowerCase().includes(q.toLowerCase()));
    if (!hits.length) { host.replaceChildren(el('small', 'muted', 'Không có module nào khớp.')); return; }
    host.replaceChildren(...hits.map(n => {
      const app = appOfType(n.type, n);
      const b = el('button', 'find-item'); b.type = 'button';
      const dot = el('span', 'mini-app-dot'); dot.style.background = app.color; dot.append(makeIcon(app.icon, 13));
      b.append(dot, el('span', '', `${n.name} (${n.id})`));
      b.addEventListener('click', () => {
        state.selection = { kind: 'node', id: n.id };
        document.getElementById('find-popover').hidden = true;
        renderEditorCanvas();
        renderInspectorDrawer();
      });
      return b;
    }));
  };
  document.getElementById('find-module-input').addEventListener('input', ev => renderFindResults(ev.target.value));

  // Bottom dock
  document.getElementById('editor-save-btn').addEventListener('click', saveCurrentFlow);
  document.getElementById('editor-run-btn').addEventListener('click', async () => {
    if (!state.draftFlow || !state.me?.canEdit) return;
    if (ensureGraph(state.draftFlow).nodes.length === 0) {
      toast('Hãy thêm ít nhất 1 module trước khi chạy thử.');
      return;
    }
    const payload = getSamplePayloadForFlow(state.draftFlow);
    const runBtn = document.getElementById('editor-run-btn');
    runBtn.disabled = true;
    state.viewingRunId = null;
    state.isRunningFlow = true;
    state.execAnim.token += 1;
    state.execAnim.activeNodeId = null;
    state.execAnim.activeEdgeId = null;
    state.execAnim.revealedNodeIds = null;
    state.execAnim.executedEdges = new Map();
    renderHistoryBanner();
    renderEditorCanvas();
    try {
      if (!state.draftFlow.id || state.dirty) {
        const saved = await saveCurrentFlow();
        if (!saved || !state.draftFlow?.id) return;
      }
      const res = await api(`/api/flows/${encodeURIComponent(state.draftFlow.id)}/test`, {
        method: 'POST',
        body: JSON.stringify({ payload }),
      });
      state.isRunningFlow = false;
      state.latestRunPayload = structuredClone(payload);
      state.lastTestResult = res;
      toast(res.ok ? `Chạy thử: ${res.status} (${res.durationMs} ms)` : `Chạy thử lỗi: ${res.errorMessage}`);
      await replayExecutionAnimation(ensureGraph(state.draftFlow), res);
      const logs = Array.isArray(res.stepsLog) ? res.stepsLog : [];
      const focusStep = logs.find(s => s.status === 'failed') || logs[logs.length - 1];
      if (focusStep?.nodeId) state.selection = { kind: 'node', id: focusStep.nodeId };
      await Promise.all([loadOverview(), loadFlows(), state.historyOpen ? loadEditorHistory() : Promise.resolve()]);
      renderEditorTopBars();
      renderEditorCanvas();
      renderInspectorDrawer();
    } catch (err) {
      toast(err.message);
    } finally {
      state.isRunningFlow = false;
      renderEditorTopBars();
      renderEditorCanvas();
    }
  });
  document.getElementById('zoom-in-btn').addEventListener('click', () => { state.zoom = Math.min(1.65, +(state.zoom + 0.1).toFixed(2)); renderEditorCanvas(); });
  document.getElementById('zoom-out-btn').addEventListener('click', () => { state.zoom = Math.max(0.45, +(state.zoom - 0.1).toFixed(2)); renderEditorCanvas(); });

  // Ctrl + mouse wheel zoom (anchored at cursor) & right-click drag pan on canvas
  const viewport = document.getElementById('editor-viewport');
  viewport.addEventListener('wheel', ev => {
    if (!(ev.ctrlKey || ev.metaKey)) return;
    ev.preventDefault();
    const prevZoom = state.zoom;
    const delta = ev.deltaY < 0 ? 0.08 : -0.08;
    const nextZoom = Math.max(0.45, Math.min(1.65, +(prevZoom + delta).toFixed(2)));
    if (nextZoom === prevZoom) return;
    const rect = viewport.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    const stageX = (viewport.scrollLeft + cx) / prevZoom;
    const stageY = (viewport.scrollTop + cy) / prevZoom;
    state.zoom = nextZoom;
    document.getElementById('editor-stage').style.transform = `scale(${state.zoom})`;
    document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`;
    viewport.scrollLeft = Math.max(0, stageX * nextZoom - cx);
    viewport.scrollTop = Math.max(0, stageY * nextZoom - cy);
  }, { passive: false });

  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let panScrollLeft = 0;
  let panScrollTop = 0;
  viewport.addEventListener('contextmenu', ev => {
    if (ev.target instanceof Element && ev.target.closest('#inspector-drawer, #app-picker, #find-popover')) return;
    ev.preventDefault();
  });
  viewport.addEventListener('mousedown', ev => {
    if (ev.button !== 2) return;
    if (ev.target instanceof Element && ev.target.closest('#inspector-drawer, #app-picker, #find-popover')) return;
    isPanning = true;
    panStartX = ev.clientX;
    panStartY = ev.clientY;
    panScrollLeft = viewport.scrollLeft;
    panScrollTop = viewport.scrollTop;
    viewport.classList.add('is-panning');
    ev.preventDefault();
  });
  window.addEventListener('mousemove', ev => {
    if (!isPanning) return;
    viewport.scrollLeft = panScrollLeft - (ev.clientX - panStartX);
    viewport.scrollTop = panScrollTop - (ev.clientY - panStartY);
  });
  window.addEventListener('mouseup', () => {
    if (!isPanning) return;
    isPanning = false;
    viewport.classList.remove('is-panning');
  });
  document.getElementById('auto-layout-btn').addEventListener('click', autoLayoutGraph);
  document.getElementById('editor-runs-btn').addEventListener('click', () => {
    state.historyOpen = !state.historyOpen;
    if (state.draftFlow?.id) {
      syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: state.historyOpen, runId: state.historyOpen ? state.viewingRunId : null }), { replace: true });
    }
    renderHistoryDrawer();
    if (state.historyOpen) loadEditorHistory();
  });
  document.getElementById('history-close-btn')?.addEventListener('click', () => {
    state.historyOpen = false;
    if (state.draftFlow?.id) {
      syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: false, runId: null }), { replace: true });
    }
    renderHistoryDrawer();
  });
  document.getElementById('history-refresh-btn')?.addEventListener('click', loadEditorHistory);
  document.getElementById('history-status-filter')?.addEventListener('change', renderEditorHistory);
  document.getElementById('history-exit-btn')?.addEventListener('click', () => {
    state.viewingRunId = null;
    if (state.draftFlow?.id) {
      syncUrl(buildRoutePath({ view: 'editor', flow: state.draftFlow, historyOpen: state.historyOpen, runId: null }), { replace: true });
    }
    renderHistoryBanner();
    renderEditorHistory();
  });
  document.getElementById('history-replay-btn')?.addEventListener('click', () => {
    if (!state.draftFlow || !state.lastTestResult) return;
    replayExecutionAnimation(ensureGraph(state.draftFlow), state.lastTestResult);
  });
  document.getElementById('history-apply-btn')?.addEventListener('click', () => {
    const run = state.historyRuns.find(r => r.id === state.viewingRunId);
    if (run) loadRunPayloadToEditor(run);
  });
  document.getElementById('dock-add-btn').addEventListener('click', () => {
    const src = state.selection?.kind === 'node' ? state.selection.id : null;
    openAppPicker(src);
  });
  document.getElementById('big-start-plus-btn').addEventListener('click', () => openAppPicker('trigger'));

  // Picker controls
  document.getElementById('picker-backdrop').addEventListener('click', closeAppPicker);
  document.getElementById('picker-search').addEventListener('input', ev => {
    state.picker.search = ev.target.value;
    renderAppPicker();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (document.querySelector('dialog[open]')) return;
      if (state.picker.open) closeAppPicker();
      else if (state.activeView === 'editor' && state.selection) {
        state.selection = null;
        renderEditorCanvas();
        renderInspectorDrawer();
      }
    }
  });
  document.getElementById('inspector-close-btn').addEventListener('click', () => {
    state.selection = null;
    renderEditorCanvas();
    renderInspectorDrawer();
  });

  // Other views & dialogs
  document.getElementById('refresh-webhooks-btn').addEventListener('click', async () => { await loadFlows(); renderWebhooksView(); });
  document.getElementById('refresh-ds-btn').addEventListener('click', loadDatastore);
  document.getElementById('store-search')?.addEventListener('input', renderStoresView);
  document.getElementById('add-store-btn')?.addEventListener('click', () => openStoreDialog(null));
  document.getElementById('store-back-btn')?.addEventListener('click', async () => {
    state.activeStoreId = null;
    state.storeDraft = null;
    syncUrl('/datastore');
    await loadStores();
  });
  document.getElementById('store-rename-btn')?.addEventListener('click', () => {
    if (state.storeDraft?.store) openStoreDialog(state.storeDraft.store);
  });
  document.getElementById('store-export-csv-btn')?.addEventListener('click', exportStoreCsv);
  document.getElementById('store-rec-search')?.addEventListener('input', renderStoreGrid);
  document.getElementById('store-add-row-btn')?.addEventListener('click', () => {
    const draft = state.storeDraft;
    if (!draft) return;
    const data = {};
    (draft.store.columns || []).forEach(c => { data[c.name] = c.type === 'number' || c.type === 'boolean' ? null : ''; });
    draft.rows.unshift({
      uid: `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      origKey: '',
      key: '',
      data,
      createdAt: 0,
      updatedAt: 0,
      dirty: true,
      isNew: true,
      selected: false,
    });
    draft.dirty = true;
    renderStoreGrid();
  });
  document.getElementById('store-save-btn')?.addEventListener('click', async () => {
    const draft = state.storeDraft;
    if (!draft || !draft.dirty) return;
    const upserts = draft.rows.filter(r => r.dirty || r.isNew).map(r => ({ origKey: r.origKey, key: r.key, data: r.data }));
    const deletes = [...draft.deletedKeys];
    try {
      const res = await api(`/api/stores/${encodeURIComponent(draft.store.id)}/records/batch`, {
        method: 'PUT',
        body: JSON.stringify({ upserts, deletes }),
      });
      draft.store = res.store;
      draft.rows = (res.records || []).map((r, i) => ({
        uid: `r_${i}_${r.key}`, origKey: r.key, key: r.key, data: { ...(r.data || {}) },
        createdAt: r.createdAt, updatedAt: r.updatedAt, dirty: false, isNew: false, selected: false,
      }));
      draft.deletedKeys = [];
      draft.dirty = false;
      renderStoreGrid();
      toast('Đã lưu thay đổi bảng dữ liệu.');
    } catch (err) { toast(err.message); }
  });
  document.getElementById('store-discard-btn')?.addEventListener('click', () => {
    if (state.storeDraft?.store?.id) openStoreDetail(state.storeDraft.store.id, { skipUrl: true });
  });
  document.getElementById('store-delete-selected-btn')?.addEventListener('click', async () => {
    const draft = state.storeDraft;
    if (!draft) return;
    const picked = draft.rows.filter(r => r.selected);
    if (!picked.length) return;
    const ok = await showConfirmDialog({
      title: `Xóa ${picked.length} dòng đã chọn?`,
      message: 'Các dòng này sẽ bị xóa khỏi bảng (bấm Lưu thay đổi để hoàn tất, hoặc xóa ngay với dòng đã lưu).',
      confirmLabel: 'Xóa ngay',
      cancelLabel: 'Hủy',
      danger: true,
    });
    if (!ok) return;
    const savedKeys = picked.filter(r => !r.isNew && r.origKey).map(r => r.origKey);
    if (savedKeys.length) {
      await api(`/api/stores/${encodeURIComponent(draft.store.id)}/records/batch`, {
        method: 'PUT',
        body: JSON.stringify({ upserts: [], deletes: savedKeys }),
      });
    }
    draft.rows = draft.rows.filter(r => !r.selected);
    draft.dirty = draft.rows.some(r => r.dirty || r.isNew);
    renderStoreGrid();
    toast(`Đã xóa ${picked.length} dòng.`);
  });

  // Store Dialog
  const storeDialog = document.getElementById('store-dialog');
  const closeStoreDialog = () => { state.storeDialogCallback = null; storeDialog.close(); };
  document.getElementById('store-dialog-close')?.addEventListener('click', closeStoreDialog);
  document.getElementById('store-cancel-btn')?.addEventListener('click', closeStoreDialog);
  storeDialog?.addEventListener('cancel', () => { state.storeDialogCallback = null; });
  document.getElementById('store-form')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const name = document.getElementById('store-name-input').value.trim();
    const description = document.getElementById('store-desc-input').value.trim();
    const columnsRaw = document.getElementById('store-cols-input').value.trim();
    if (!name) return;
    try {
      let savedStore = null;
      if (state.editingStoreId) {
        const res = await api(`/api/stores/${encodeURIComponent(state.editingStoreId)}`, {
          method: 'PUT',
          body: JSON.stringify({ name, description }),
        });
        savedStore = res.store;
        if (state.storeDraft?.store?.id === savedStore.id) state.storeDraft.store = savedStore;
        toast('Đã cập nhật bảng dữ liệu.');
      } else {
        const res = await api('/api/stores', {
          method: 'POST',
          body: JSON.stringify({ name, description, columns: columnsRaw }),
        });
        savedStore = res.store;
        toast('Đã tạo bảng dữ liệu mới.');
      }
      const cb = state.storeDialogCallback;
      state.storeDialogCallback = null;
      storeDialog.close();
      await loadStores();
      if (state.activeStoreId && savedStore?.id === state.activeStoreId) renderStoreGrid();
      if (cb && savedStore?.id) cb(savedStore);
    } catch (err) { toast(err.message); }
  });

  // Add Column Dialog
  const storeColDialog = document.getElementById('store-col-dialog');
  document.getElementById('store-add-col-btn')?.addEventListener('click', () => {
    if (!state.storeDraft?.store) return;
    document.getElementById('store-col-name-input').value = '';
    document.getElementById('store-col-type-select').value = 'text';
    storeColDialog.showModal();
    document.getElementById('store-col-name-input').focus();
  });
  document.getElementById('store-col-close')?.addEventListener('click', () => storeColDialog.close());
  document.getElementById('store-col-cancel-btn')?.addEventListener('click', () => storeColDialog.close());
  document.getElementById('store-col-form')?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const draft = state.storeDraft;
    if (!draft?.store) return;
    const colName = document.getElementById('store-col-name-input').value.trim();
    const colType = document.getElementById('store-col-type-select').value;
    if (!colName) return;
    try {
      const nextCols = [...(draft.store.columns || []), { name: colName, type: colType }];
      const res = await api(`/api/stores/${encodeURIComponent(draft.store.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ columns: nextCols }),
      });
      draft.store = res.store;
      storeColDialog.close();
      renderStoreGrid();
      toast(`Đã thêm cột "${colName}".`);
    } catch (err) { toast(err.message); }
  });
  document.getElementById('refresh-runs-btn').addEventListener('click', loadRuns);
  document.getElementById('clear-runs-filter-btn').addEventListener('click', () => { state.runsFlowFilter = ''; loadRuns(); });

  document.getElementById('ds-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget;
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

  // Credentials Dialog
  const credDialog = document.getElementById('cred-dialog');
  document.getElementById('cred-kind-select').addEventListener('change', syncCredDialogFields);
  document.getElementById('cred-slack-auth-select').addEventListener('change', syncCredDialogFields);
  const closeCredDialog = () => { state.credDialogCallback = null; credDialog.close(); };
  document.getElementById('cred-dialog-close').addEventListener('click', closeCredDialog);
  document.getElementById('cred-cancel-btn').addEventListener('click', closeCredDialog);
  credDialog.addEventListener('cancel', () => { state.credDialogCallback = null; });
  document.getElementById('cred-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const kind = document.getElementById('cred-kind-select').value;
    const payload = {
      name: form.name.value,
      kind,
      url: form.url.value,
      authType: kind === 'slack' ? document.getElementById('cred-slack-auth-select').value : '',
      accessToken: form.accessToken.value,
      signingSecret: form.signingSecret.value,
      defaultChannel: form.defaultChannel.value,
      bearerToken: form.bearerToken.value,
      chatId: form.chatId.value,
      apiKey: form.apiKey.value,
      model: form.model.value,
      clientEmail: form.clientEmail.value,
      privateKeyPem: form.privateKeyPem.value,
      spreadsheetId: form.spreadsheetId.value,
    };
    try {
      let createdConn = null;
      if (state.editingConnId) {
        await api(`/api/connections/${encodeURIComponent(state.editingConnId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Đã cập nhật kết nối (giữ nguyên secret nếu để trống).');
      } else {
        const res = await api('/api/connections', { method: 'POST', body: JSON.stringify(payload) });
        createdConn = res?.connection || null;
        toast('Đã mã hóa và lưu kết nối mới.');
      }
      const cb = state.credDialogCallback;
      state.credDialogCallback = null;
      credDialog.close();
      await Promise.all([loadConnections(), loadOverview()]);
      if (cb && createdConn?.id) cb(createdConn);
    } catch (err) { toast(err.message); }
  });

  // Variables Dialog
  const varDialog = document.getElementById('var-dialog');
  document.getElementById('var-dialog-close').addEventListener('click', () => varDialog.close());
  document.getElementById('var-cancel-btn').addEventListener('click', () => varDialog.close());
  document.getElementById('var-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const key = document.getElementById('var-key-input').value.trim();
    const value = document.getElementById('var-value-input').value;
    const description = document.getElementById('var-desc-input').value.trim();
    if (!key) { toast('Vui lòng nhập tên biến.'); return; }
    try {
      await api(`/api/variables/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify({ value, description }),
      });
      varDialog.close();
      toast(`Đã lưu biến {{vars.${key}}}.`);
      await Promise.all([loadVariables(), loadOverview()]);
    } catch (err) { toast(err.message); }
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.href = '/';
  });

  window.addEventListener('popstate', async () => {
    if (!state.me?.authenticated) return;
    if (state.activeView === 'editor' && state.dirty && state.me?.canEdit && state.draftFlow) {
      const prevPath = buildRoutePath({ view: 'editor', flow: state.draftFlow });
      if (!(await confirmLeaveEditorIfDirty())) {
        window.history.pushState({ path: prevPath }, buildDocumentTitle({ view: 'editor', flow: state.draftFlow }), prevPath);
        return;
      }
    }
    await applyRouteFromUrl({ replace: true });
  });

  window.addEventListener('beforeunload', ev => {
    if (state.activeView === 'editor' && state.dirty && state.me?.canEdit) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });
}

(async function init() {
  hydrateStaticIcons();
  bindEvents();
  try { state.me = await api('/api/auth/me'); } catch { state.me = { authenticated: false, canEdit: false }; }
  if (!state.me?.authenticated) {
    document.getElementById('view-login').hidden = false;
    return;
  }
  document.getElementById('view-login').hidden = true;
  document.getElementById('app-shell').hidden = false;
  const displayName = state.me.name || state.me.email || 'U';
  const av = document.getElementById('rail-avatar');
  av.textContent = displayName.trim().slice(0, 1).toUpperCase();
  av.title = `${displayName} (${state.me.email || ''})`;

  if (state.me.canEdit) {
    document.getElementById('new-scenario-btn').hidden = false;
    document.getElementById('add-cred-btn').hidden = false;
    document.getElementById('add-var-btn').hidden = false;
    document.getElementById('ds-form-card').hidden = false;
    document.getElementById('add-store-btn').hidden = false;
    document.getElementById('store-rename-btn').hidden = false;
    document.getElementById('store-add-col-btn').hidden = false;
    document.getElementById('store-add-row-btn').hidden = false;
    document.getElementById('store-save-btn').hidden = false;
    document.getElementById('store-discard-btn').hidden = false;
    document.getElementById('store-delete-selected-btn').hidden = false;
  }

  try {
    const tpl = await api('/api/templates');
    state.templates = tpl.templates || [];
  } catch { state.templates = []; }

  await Promise.all([loadOverview(), loadFlows(), loadConnections(), loadVariables(), loadStores()]);
  await applyRouteFromUrl({ replace: true });
})();
