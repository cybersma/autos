// 5 built-in 1-click Vietnamese workflow templates for CyberSMA Autos.

export const AUTOS_TEMPLATES = [
  {
    id: 'webhook-slack-discord',
    name: 'Webhook → Thông báo Slack / Discord',
    description: 'Nhận dữ liệu từ hệ thống ngoài qua Webhook và gửi ngay thông báo định dạng đẹp tới Slack hoặc Discord.',
    triggerType: 'webhook',
    steps: [
      {
        type: 'transform',
        name: 'Chuẩn hóa nội dung tin nhắn',
        output: {
          text: '🔔 [{{flow.name}}] {{trigger.title}} — {{trigger.message}}',
        },
      },
      {
        type: 'http_request',
        name: 'Gửi tới Slack / Discord Webhook',
        method: 'POST',
        url: 'https://hooks.slack.com/services/THAY_URL_CUA_BAN',
        body: { text: '{{steps.0.data.text}}' },
      },
    ],
  },
  {
    id: 'webhook-m365-email',
    name: 'Webhook → Gửi Email qua Microsoft 365',
    description: 'Tự động gửi email thông báo sử dụng hệ thống Microsoft Graph API dùng chung của CyberSMA.',
    triggerType: 'webhook',
    steps: [
      {
        type: 'send_email',
        name: 'Gửi email cảnh báo',
        to: 'admin@company.com',
        subject: '[Autos] {{trigger.title}}',
        text: 'Sự kiện từ {{flow.name}}:\n\n{{trigger.message}}',
      },
    ],
  },
  {
    id: 'webhook-it-asset-ticket',
    name: 'Webhook → Tạo Ticket sang IT Asset',
    description: 'Chuyển tiếp tự động cảnh báo hoặc yêu cầu bên ngoài thành Ticket xử lý kèm checklist trên IT Asset.',
    triggerType: 'webhook',
    steps: [
      {
        type: 'it_asset_ticket',
        name: 'Tạo ticket IT Asset',
        title: '[Autos] {{trigger.title}}',
        description: '{{trigger.message}}',
        template: 'STANDARD',
        category: 'OTHER',
        priority: 'HIGH',
        fullName: '{{trigger.fullName}}',
        email: '{{trigger.email}}',
      },
    ],
  },
  {
    id: 'filter-urgent-email-webhook',
    name: 'Lọc cảnh báo khẩn cấp → Gửi Email & Webhook',
    description: 'Chỉ kích hoạt gửi thông báo khi mức độ ưu tiên là urgent / critical để tránh spam hộp thư.',
    triggerType: 'webhook',
    steps: [
      {
        type: 'filter',
        name: 'Chỉ xử lý mức khẩn cấp',
        field: 'trigger.severity',
        operator: 'in',
        value: 'urgent,critical,high',
      },
      {
        type: 'send_email',
        name: 'Gửi email cho quản trị viên',
        to: 'admin@company.com',
        subject: '[KHẨN CẤP] {{trigger.title}}',
        text: 'Mức độ: {{trigger.severity}}\nNội dung: {{trigger.message}}',
      },
      {
        type: 'http_request',
        name: 'Đẩy cảnh báo sang webhook',
        method: 'POST',
        url: 'https://hooks.slack.com/services/THAY_URL_CUA_BAN',
        body: { text: '🚨 [{{trigger.severity}}] {{trigger.title}} — {{trigger.message}}' },
      },
    ],
  },
  {
    id: 'forward-n8n',
    name: 'Chuyển tiếp sự kiện sang n8n / API ngoài',
    description: 'Nhận sự kiện nội bộ hoặc webhook rồi chuyển tiếp an toàn (HTTPS, có chữ ký chống lặp) sang n8n hoặc REST API.',
    triggerType: 'webhook',
    steps: [
      {
        type: 'transform',
        name: 'Đóng gói payload chuyển tiếp',
        output: {
          source: 'cybersma-autos',
          flowName: '{{flow.name}}',
          event: '{{trigger.event}}',
          message: '{{trigger.message}}',
        },
      },
      {
        type: 'http_request',
        name: 'Gọi webhook n8n',
        method: 'POST',
        url: 'https://n8n.example.com/webhook/cybersma',
        body: {
          source: '{{steps.0.data.source}}',
          flowName: '{{steps.0.data.flowName}}',
          event: '{{steps.0.data.event}}',
          message: '{{steps.0.data.message}}',
        },
      },
    ],
  },
];
