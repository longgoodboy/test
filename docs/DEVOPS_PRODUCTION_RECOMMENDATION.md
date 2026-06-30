# Đề xuất DevOps và deploy production cho Buddy Study

Ngày phân tích: 2026-06-30

Phạm vi:

- Repo hiện tại tại `D:\Ai team 10\C2-App-010`.
- Slide `D:\AI Thuc Chien\slide_devops.pdf` gồm 6 trang, xuất từ Canva, nội dung chính về GitHub Actions, Docker image, SSH deploy, Docker Compose, Cloudflare Tunnel, và một phương án K3s.
- Không đọc file `.env` thật để tránh lộ secret. Chỉ dùng `.env.example`, docs, workflow và source code.

## 1. Kết luận ngắn

Hướng phù hợp nhất cho repo hiện tại là:

**Frontend static CDN + Backend Docker Compose trên VPS + Supabase/PostgreSQL + object storage + Cloudflare Tunnel.**

Lý do:

- Repo đã có sẵn gần đủ nền tảng cho backend production: `Dockerfile.backend`, `docker-compose.backend.prod.yml`, `deploy/nginx/backend.conf`, `backend-deploy.yml`, migration runner, health check, database backup workflow.
- Backend là FastAPI có notification worker, media upload, migration, SMTP/Web Push. Vì vậy backend không nên chạy kiểu serverless Vercel production.
- Slide nhấn mạnh Cloudflare Tunnel để ẩn origin và giảm rủi ro mở port public. Repo đã có `deploy/cloudflare/tunnel.example.yml`, rất hợp để áp dụng.
- K3s trong slide là hướng tốt cho giai đoạn sau, nhưng chưa nên là bước production đầu tiên vì repo hiện chưa có manifest Kubernetes/Helm, trong khi Docker Compose production đã có.

Đề xuất theo 2 pha:

1. **Pha 1 - Production MVP an toàn:** Docker Compose backend trên VPS, Cloudflare Tunnel cho hostname API, frontend deploy tĩnh qua Vercel/Cloudflare Pages hoặc container Nginx, database Supabase/PostgreSQL, storage S3/R2/MinIO, CI/CD GitHub Actions.
2. **Pha 2 - Nâng cấp khi cần:** K3s với namespace staging/prod, cloudflared trong cluster, registry image theo SHA, logging Promtail/Loki/Grafana, rollout/rollback chuẩn Kubernetes.

## 2. Repo hiện tại đang có gì

### 2.1 Kiến trúc ứng dụng

- Frontend: React 19, TypeScript, Vite, Tailwind, Three.js, Live2D, VRM.
- Backend: FastAPI, Uvicorn, JWT auth, routers mount ở cả root path và `/api/v1`.
- Database: ưu tiên PostgreSQL qua `SUPABASE_DB_URL`; fallback Supabase REST; fallback cuối là in-memory demo.
- Storage: MinIO/S3-compatible hoặc fallback local `backend/media`.
- Notification: Web Push/VAPID, SMTP email, embedded worker trong FastAPI lifespan.
- Deploy hiện có: Docker, Docker Compose, GitHub Actions, Vercel config, Cloudflare Tunnel example, nginx backend proxy.

### 2.2 File DevOps quan trọng

| File | Vai trò |
| --- | --- |
| `Dockerfile.backend` | Build backend FastAPI image, có healthcheck `/health`. |
| `docker-compose.backend.prod.yml` | Chạy backend image đã build, MinIO, nginx nội bộ. |
| `deploy/nginx/backend.conf` | Reverse proxy vào backend, trả JSON 503 khi maintenance. |
| `.github/workflows/backend-deploy.yml` | Test, build/push image GHCR, SSH VPS, dry-run migration, migrate, compose up, health check. |
| `.github/workflows/ci.yml` | Lint workflow, backend tests, frontend build, validate compose, build backend image. |
| `.github/workflows/database-backup.yml` | Backup PostgreSQL theo lịch và upload artifact/S3-compatible storage. |
| `vercel.json` | Deploy frontend Vite và route `/api/*` về Vercel function `api/index.py`. |
| `deploy/cloudflare/tunnel.example.yml` | Mẫu tunnel `api.yourdomain.com -> http://127.0.0.1:8081`. |

### 2.3 Kết quả kiểm tra hiện tại

Đã chạy:

```text
pytest -q
73 passed, 1 warning
```

```text
npm run build --prefix frontend
Build thành công
```

Lưu ý frontend build:

- Vite cảnh báo một số chunk lớn hơn 500 kB.
- Các chunk lớn gồm `vendor-live2d`, `vendor-three`, `index`.
- `frontend/public` có khoảng 606 MB asset; nhiều VRM lớn bị nhân đôi ở `frontend/public/models` và `frontend/public/vrm-models`.

Docker Compose production:

- `docker compose -f docker-compose.backend.prod.yml config --quiet` không chạy được trong workspace hiện tại vì `.env.production` là file bắt buộc và không được commit. Đây là hành vi đúng cho secrets thật, nhưng khi CI validate cần tạo env tạm như workflow đã làm.

## 3. Phân tích slide DevOps

### 3.1 Slide 1 - Luồng CI/CD đầy đủ

Slide đề xuất:

- Developer push vào branch `dev` để deploy staging.
- Developer push vào branch `main` để deploy production.
- GitHub Actions chạy backend test, frontend test/build.
- Build và push Docker image lên Docker Hub.
- SSH vào server, `docker compose pull`, `docker compose up -d`.
- Restart/check nginx, post-deploy health check.
- Truy cập qua Cloudflare Tunnel.

Repo hiện tại tương ứng:

- Repo dùng branch `development` và `main`, không phải `dev`.
- Backend workflow đã làm đúng nhiều phần: test, build image, push GHCR, SSH deploy, dry-run migration, migration thật, compose up, health check.
- Repo dùng **GHCR**, không phải Docker Hub. Nên giữ GHCR vì tích hợp trực tiếp với GitHub Actions và ít secret hơn.
- Thiếu rõ nhất là frontend production deploy hoàn chỉnh. Workflow `staging-development.yml` mới build frontend image và dừng ở trạng thái "prepared", chưa deploy.

### 3.2 Slide 2-5 - Cloudflare và Cloudflare Tunnel

Thông điệp chính:

- Cloudflare đứng giữa user và origin để làm DNS, SSL/TLS, CDN/cache, WAF, DDoS protection, bot protection, rate limiting, analytics.
- Nếu DNS trỏ thẳng về IP thật của VPS, server phải mở inbound port web và dễ bị scan.
- Cloudflare Tunnel giúp server chỉ tạo kết nối outbound đến Cloudflare, origin IP được ẩn, không cần public ingress vào app.
- User truy cập hostname Cloudflare; Cloudflare đưa request qua tunnel đến nginx/app nội bộ.

Mức phù hợp với repo:

- Rất phù hợp cho backend FastAPI trên VPS.
- Repo đã có backend nginx bind `127.0.0.1:${BACKEND_NGINX_PORT:-8081}` trong compose prod, đúng với mô hình tunnel vào localhost.
- Cần nhớ: web port có thể ẩn bằng tunnel, nhưng deploy hiện tại vẫn dùng SSH. Nếu SSH port public thì origin vẫn còn bề mặt tấn công. Nên dùng một trong các hướng:
  - Chạy GitHub self-hosted runner trên VPS và deploy local, không cần SSH từ ngoài vào.
  - SSH qua Tailscale hoặc Cloudflare Access.
  - Nếu vẫn dùng SSH public, firewall chỉ cho phép IP quản trị/tunnel/VPN và bật hardening mạnh.

### 3.3 Slide 6 - Kiến trúc K3s

Slide mô tả:

- GitHub repo với branch Dev/Staging và Main/Production.
- Docker Hub lưu image backend/frontend tag `:staging` và `:latest`.
- Cloudflare DNS + Tunnel.
- K3s cluster trong Proxmox host.
- Namespace riêng cho staging và production.
- PostgreSQL instance riêng cho từng môi trường.
- Shared cloudflared pod.
- Logging stack: Promtail, Grafana Loki, Grafana.

Đánh giá cho repo hiện tại:

- Đây là hướng tốt khi hệ thống cần nhiều service, rollout/rollback chuẩn, namespace tách biệt, logging tập trung.
- Chưa phải hướng tối ưu ngay lập tức vì repo chưa có manifest K8s, Helm chart, ingress, secret management cho K8s, migration job K8s.
- Với một backend FastAPI, một frontend static, một object storage và Supabase/PostgreSQL, Docker Compose dễ vận hành hơn và đã có sẵn trong repo.

## 4. Hướng deploy production khuyến nghị

### 4.1 Kiến trúc mục tiêu pha 1

```mermaid
flowchart LR
  User[User Browser] --> CF[Cloudflare DNS/WAF/CDN]
  CF --> FE[Frontend Static Hosting]
  FE --> APIHost[api.yourdomain.com]
  APIHost --> Tunnel[Cloudflare Tunnel]
  Tunnel --> Nginx[Nginx on VPS 127.0.0.1:8081]
  Nginx --> FastAPI[FastAPI Backend Container]
  FastAPI --> DB[(Supabase/PostgreSQL)]
  FastAPI --> Storage[(S3/R2/MinIO)]
  FastAPI --> SMTP[SMTP Provider]
  FastAPI --> Push[Web Push]
```

Triển khai cụ thể:

- Frontend:
  - Ưu tiên static hosting qua Vercel hoặc Cloudflare Pages nếu giới hạn dung lượng cho phép.
  - Set `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1`.
  - Chuyển asset VRM/Live2D/background lớn sang R2/S3/CDN càng sớm càng tốt.
- Backend:
  - Deploy image backend lên GHCR theo SHA.
  - VPS chạy `docker-compose.backend.prod.yml`.
  - Cloudflare Tunnel route `api.yourdomain.com -> http://127.0.0.1:8081`.
  - Không public trực tiếp port backend/nginx ra Internet.
- Database:
  - Production chỉ dùng `SUPABASE_DB_URL`.
  - Không dùng in-memory fallback trong production.
- Storage:
  - Production nên dùng Cloudflare R2/S3-compatible managed storage.
  - Nếu dùng MinIO trên VPS thì phải backup volume `minio-data`.

### 4.2 Biến thể nếu muốn đúng mô hình slide hơn

Có thể chạy cả frontend và backend trong cùng VPS/Compose:

```mermaid
flowchart LR
  User[User] --> CF[Cloudflare]
  CF --> Tunnel[Cloudflare Tunnel]
  Tunnel --> Gateway[Nginx Gateway]
  Gateway --> Static[Frontend Nginx Container]
  Gateway -->|/api/v1| Backend[FastAPI Backend]
  Backend --> DB[(Supabase/PostgreSQL)]
  Backend --> Storage[(S3/R2/MinIO)]
```

Cần bổ sung:

- Một `docker-compose.prod.yml` full-stack gồm frontend, backend, nginx gateway, cloudflared hoặc host-level cloudflared.
- Nginx gateway route `/` tới frontend static và `/api/v1`, `/health`, `/media` tới backend.
- Frontend `VITE_API_BASE_URL=/api/v1`.

Nhược điểm:

- Frontend image sẽ rất lớn nếu vẫn đóng gói toàn bộ `frontend/public` 606 MB.
- Deploy chậm hơn static CDN.

## 5. Không nên chọn gì ngay bây giờ

### 5.1 Không nên deploy backend production bằng Vercel Function

Repo có `api/index.py` và `vercel.json`, nhưng production backend có các đặc điểm không hợp serverless:

- Embedded notification worker cần chạy nền.
- Media fallback vào `/tmp` trên Vercel không bền vững.
- Long-running worker/polling không hợp model request-response của serverless.
- Kết nối DB pool và migration cần kiểm soát chặt.

Vercel vẫn có thể dùng cho frontend static.

### 5.2 Chưa nên nhảy thẳng lên K3s

K3s hợp với slide và là hướng scale tốt, nhưng với repo hiện tại sẽ phát sinh thêm việc:

- Viết deployment/service/ingress/secret/configmap.
- Viết migration job.
- Quản lý rollout, volume, backup, cloudflared pod.
- Tách staging/prod namespace.
- Thiết kế logging/monitoring.

Nên lên K3s sau khi pha 1 chạy ổn và có nhu cầu thật.

## 6. CI/CD đề xuất

### 6.1 Pull request

Chạy bắt buộc:

- `actionlint`
- `pytest`
- `npm ci && npm run build`
- Docker build backend
- Kiểm tra compose config với env giả trong CI

### 6.2 Staging

Trigger: push vào `development`.

Pipeline:

1. Checkout.
2. Run backend tests.
3. Run frontend build.
4. Build backend image tag `development` và SHA.
5. Deploy backend staging vào VPS hoặc staging service.
6. Run migration dry-run, sau đó migrate staging.
7. Health check `GET /health`.
8. Optional smoke test login/register/quiz/notification.

### 6.3 Production

Trigger: push/merge vào `main`, nên có GitHub Environment protection/manual approval.

Pipeline:

1. Checkout.
2. Run full CI.
3. Build immutable backend image tag SHA.
4. Backup DB hoặc xác nhận backup gần nhất trước migration.
5. Run migration dry-run.
6. Apply migrations.
7. Pull image trên VPS.
8. `docker compose up -d`.
9. Health check retry.
10. Smoke test API quan trọng.
11. Nếu fail, rollback về image SHA trước.

Ghi chú:

- Workflow hiện tại đã làm nhiều bước này.
- Nên bổ sung production approval, rollback command rõ ràng và smoke test sau deploy.

## 7. Secrets và environment production

Production bắt buộc cấu hình thật:

- `ENVIRONMENT=production`
- `SUPABASE_DB_URL`
- `JWT_SECRET` mạnh, tối thiểu 32 ký tự random.
- `OTP_PEPPER` mạnh. Hiện deploy workflow chưa thấy ghi biến này vào `.env.production.generated`.
- `CORS_ORIGINS` đúng domain frontend.
- `FRONTEND_BASE_URL`, `BACKEND_PUBLIC_URL`.
- `WEB_PUSH_ENABLED`, VAPID public/private key nếu bật Web Push.
- `EMAIL_NOTIFICATIONS_ENABLED`, SMTP settings nếu dùng email/OTP qua email.
- Storage credentials: `STORAGE_ENDPOINT`, `STORAGE_PUBLIC_URL`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_BUCKET`.
- `MISTRAL_API_KEY` nếu bật AI quest.
- `BUDDY_VOICE_*` nếu bật GPT-SoVITS.

Khuyến nghị hardening:

- App nên fail fast khi `ENVIRONMENT=production` mà `JWT_SECRET=change-me` hoặc `OTP_PEPPER=change-me-otp-pepper`.
- Không để production rơi về in-memory fallback nếu thiếu `SUPABASE_DB_URL`.
- Không để upload fallback sang local media trong production mà không alert, vì container replacement sẽ mất file.

## 8. Database, migration và backup

Điểm tốt hiện có:

- `backend/database/run_migrations.py` có bảng `schema_migrations` và checksum.
- Workflow deploy chạy dry-run trước khi migrate.
- Có workflow `database-backup.yml` dùng `pg_dump`.
- Có script `scripts/test_restore_postgres.sh`.

Việc nên bổ sung:

- Chạy restore drill định kỳ sang staging database.
- Backup cả object storage nếu vẫn dùng MinIO local.
- Trước migration production, ghi lại image SHA hiện tại và backup ID gần nhất.
- Đổi quy ước migration sang số thứ tự duy nhất tăng dần. Repo hiện có các prefix trùng như `003`, `004`, `005`, `007`, `008`; runner vẫn sort theo tên file, nhưng dễ gây nhầm khi review.
- Không bao giờ chạy `000_reset_app_schema.sql` trên production.

## 9. Rủi ro production cần xử lý trước launch thật

### 9.1 State in-memory

Các phần đang dùng memory process:

- OTP IP rate limit trong `backend/auth/email_otp.py`.
- Placement test session trong `backend/proficiency/service.py` có comment "in production this should be in Redis".
- Một số docs nội bộ ghi nhận mission/achievement/game reward còn đường fallback/in-memory hoặc endpoint có thể bypass.

Khuyến nghị:

- Dùng Redis hoặc DB table cho OTP rate limit và placement sessions.
- Với launch nhỏ một instance có thể tạm chấp nhận, nhưng phải biết rằng restart backend sẽ mất state này.
- Với nhiều replica thì bắt buộc đưa state ra ngoài process.

### 9.2 Mission/reward/achievement

Docs `GAME_SYSTEM_IMPLEMENTATION_PLAN.md` ghi rõ:

- `/missions/{id}/complete` có thể không phù hợp production nếu client gọi trực tiếp để bypass gameplay.
- Achievement unlock/claim từng có phần in-memory.
- Reward ledger/idempotency chưa hoàn chỉnh.

Trước public production nên:

- Đảm bảo mọi XP/coin/reward do backend tự tính.
- Thêm reward ledger/idempotency key theo quiz attempt/session.
- Tắt hoặc giới hạn endpoint complete trực tiếp nếu không phải flow hợp lệ.
- Test lại mission/achievement trên PostgreSQL thật, không chỉ memory.

### 9.3 Asset và Docker build context

Hiện trạng:

- `frontend/public` khoảng 606 MB.
- `backend/database/backups` khoảng 120 MB.
- `.dockerignore` chưa loại rõ `backend/database/backups` và các frontend asset lớn khỏi backend build context.
- `Dockerfile.backend` build với context `.`, nên Docker daemon vẫn nhận context lớn dù không copy frontend vào image.

Khuyến nghị:

- Di chuyển backup JSON ra artifact/object storage, không để trong image build context.
- Thêm ignore cho `backend/database/backups/**` trong Docker build context.
- Tách backend build context hoặc dùng Dockerfile-specific ignore nếu cần.
- Chuyển VRM/Live2D/background lớn sang object storage/CDN.
- Loại file VRM trùng lặp giữa `models` và `vrm-models` nếu không cần cả hai.

### 9.4 Observability

Hiện có `/health`, nhưng production cần thêm:

- Structured JSON logs.
- Error tracking như Sentry hoặc tương đương.
- Metrics cơ bản: request latency, error rate, DB latency, worker lag, notification delivery failures.
- Log aggregation: nếu theo slide K3s thì Promtail/Loki/Grafana; nếu Compose thì có thể dùng Grafana Alloy/Promtail + Loki hoặc dịch vụ managed.
- Alert khi `/health` fail, worker chết, backup fail, DB migration fail.

### 9.5 SSH và network

Cloudflare Tunnel chỉ ẩn web origin. Deploy hiện tại dùng SSH.

Khuyến nghị:

- Tốt nhất: self-hosted GitHub runner chạy trong VPS hoặc private network, deploy local.
- Hoặc dùng Tailscale/Cloudflare Access cho SSH.
- Nếu vẫn mở SSH public: disable password auth, chỉ key, đổi port không phải bảo mật chính, bật firewall allowlist, fail2ban, cập nhật OS định kỳ.

## 10. Checklist duyệt production pha 1

### Bắt buộc trước khi public

- [ ] Có domain frontend và domain API rõ ràng.
- [ ] Cloudflare DNS proxy bật cho domain public.
- [ ] Cloudflare Tunnel route API vào `127.0.0.1:8081`.
- [ ] Không public backend/nginx port ra Internet.
- [ ] `SUPABASE_DB_URL` production cấu hình đúng.
- [ ] `JWT_SECRET` và `OTP_PEPPER` không còn default.
- [ ] `CORS_ORIGINS` chỉ chứa frontend domain thật.
- [ ] Migration dry-run sạch trên production.
- [ ] Backup PostgreSQL chạy thành công và có restore test.
- [ ] Storage production là R2/S3/MinIO có backup.
- [ ] Frontend set đúng `VITE_API_BASE_URL`.
- [ ] Health check production có URL thật trong GitHub vars.
- [ ] Notification worker status trong `/health` đúng nếu bật reminders.
- [ ] Endpoint test notification tắt ở production trừ khi có chủ đích.
- [ ] Smoke test sau deploy: register/login, verify email, dashboard, quiz submit, profile/avatar, reminder.

### Nên làm sớm sau launch

- [ ] Đưa OTP rate limit và placement session sang Redis/DB.
- [ ] Chuyển asset lớn sang CDN/object storage.
- [ ] Thêm rollback workflow bằng image SHA.
- [ ] Thêm Sentry/logging/metrics/alerts.
- [ ] Thêm rate limiting ở Cloudflare cho auth/OTP endpoints.
- [ ] Review license của Live2D/VRM assets trước public/commercial.
- [ ] Tách staging và production database/storage hoàn toàn.

## 11. Lộ trình triển khai đề xuất

### Tuần 1 - Chốt production MVP

- Chọn domain:
  - `app.yourdomain.com` cho frontend.
  - `api.yourdomain.com` cho backend.
- Dùng GHCR làm registry backend.
- Chuẩn hóa GitHub environments: `development`, `production`.
- Bổ sung missing env vào deploy workflow, đặc biệt `OTP_PEPPER`, Web Push, SMTP, storage, `ENVIRONMENT=production`.
- Cấu hình Cloudflare Tunnel cho API.
- Chạy staging deploy trước.

### Tuần 2 - Hardening dữ liệu và vận hành

- Backup/restore drill PostgreSQL.
- Chọn R2/S3 hoặc harden MinIO backup.
- Fail fast khi production thiếu secret/database.
- Tắt fallback local upload trong production hoặc alert mạnh.
- Thêm smoke test sau deploy.

### Tuần 3 - Tối ưu frontend và quan sát hệ thống

- Tách asset lớn khỏi repo/build hoặc đưa sang CDN.
- Giảm bundle warning bằng dynamic import/manual chunk rõ hơn.
- Thêm Sentry hoặc logging structured.
- Cấu hình alert cho health check và backup.

### Pha sau - K3s nếu cần

Chỉ nên lên K3s khi có ít nhất một trong các nhu cầu:

- Cần staging/prod cùng cluster với rollout/rollback chuẩn.
- Cần scale nhiều replica backend/worker.
- Cần logging/metrics nội bộ kiểu Promtail/Loki/Grafana.
- Cần quản lý nhiều service phụ như Redis, worker riêng, queue, voice service.

## 12. Quyết định đề xuất để duyệt

Đề xuất duyệt hướng này:

1. **Không dùng Vercel serverless cho backend production.**
2. **Dùng VPS + Docker Compose + Cloudflare Tunnel cho backend production.**
3. **Giữ GHCR thay vì chuyển sang Docker Hub, trừ khi yêu cầu lớp học bắt buộc Docker Hub.**
4. **Frontend deploy static qua Vercel/Cloudflare Pages trước, nhưng phải xử lý asset lớn.**
5. **K3s là phase 2, không phải production đầu tiên.**
6. **Trước launch phải xử lý secret default, DB fallback, backup/restore, storage, CORS và health/smoke test.**

