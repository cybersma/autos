# CyberSMA Autos

Hệ thống tự động hóa quy trình nhẹ, 100% tiếng Việt, chạy trên **Cloudflare Workers + Shared D1 (`cybersma-saas-shared`, prefix `autos_`)**.

## Thông số mặc định
- **Số flow đang bật:** tối đa `20` flow / workspace (`MAX_ACTIVE_FLOWS`)
- **Số bước mỗi flow:** không giới hạn (`0` = unlimited)
- **Lượt chạy mỗi ngày:** tối đa `1.000` lượt / workspace (`MAX_RUNS_PER_DAY`)
- **Lưu nhật ký chạy:** `7` ngày (`LOG_RETENTION_DAYS`)
- **Xác thực:** CyberSMA SSO (`autos-<slug>.cybersma.org`)
- **Dịch vụ dùng chung qua `PLATFORM_SERVICE`:** Email M365 Graph (`/api/internal/mail/send`) & tạo Ticket IT Asset (`/api/internal/it-asset/tickets`).

## Kiểm thử & Triển khai
```bash
npm run check:shared-d1
npm test
npm run migrate:remote
npm run deploy
```

## Secrets bắt buộc
- `AUTOS_SESSION_SECRET`
- `AUTOS_ENCRYPTION_KEY` (khóa mã hóa AES-256-GCM cho `autos_connections`)
- `PORTAL_SERVICE_TOKEN`
- `PLATFORM_SSO_SERVICE_TOKEN`
