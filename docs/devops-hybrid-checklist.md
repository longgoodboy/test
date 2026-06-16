# DevOps Hybrid Checklist

Muc tieu: dua du an Study Learn sang mo hinh toi uu hon theo huong Vercel + VPS + Cloudflare + Nginx.

Kien truc muc tieu:

```text
User
  -> Cloudflare DNS / SSL / WAF
  -> Frontend tren Vercel
  -> api.yourdomain.com
  -> Cloudflare Tunnel
  -> VPS
  -> Nginx
  -> FastAPI backend container
  -> Supabase PostgreSQL
```

## Lo trinh uu tien

- [x] Dat nen tang: CI backend/frontend, env mau, Dockerfile backend, Nginx backend, migration runner.
- [x] Chuan bi backend CD: prod compose, GHCR image tag theo SHA, workflow deploy qua SSH, migration truoc restart.
- [x] Them CI lint workflow va validate Docker/Compose.
- [x] Tao external deployment setup runbook.
- [x] Tao VPS prepare script, Cloudflare Tunnel template, health verify script, restore test script.
- [ ] Cau hinh GitHub Organization/Repository permissions, branch protection, Actions policy, va GHCR access.
- [ ] Cau hinh GitHub Environments `development` va `production` voi secrets/variables that.
- [ ] Chuan bi VPS: Docker Compose, thu muc app, user SSH rieng, Cloudflare Tunnel tro vao `127.0.0.1:8081`.
- [ ] Deploy frontend len Vercel va cap nhat `CORS_ORIGINS`/`VITE_API_BASE_URL`.
- [ ] Chay backend deploy staging lan dau, verify `/health`, test API chinh.
- [x] Tao workflow backup database dinh ky.
- [x] Tao policy static assets/user uploads.
- [ ] Cau hinh backup secrets va storage ngoai nhu Cloudflare R2/S3.
- [ ] Test restore backup tren database staging.
- [ ] Tach production sau khi staging on dinh.
- [ ] Them alerting, log rotation, va security scan.

## Phase 0.5 - GitHub Organization governance

- [ ] Xac nhan repo nam dung GitHub Organization va team nao la owner/admin/maintainer.
- [ ] Tao hoac chon GitHub Teams: `release-approvers`, `devops-admins`, `backend-reviewers`, `frontend-reviewers`.
- [ ] Dat branch protection/rulesets cho `main`: require PR, require status checks, restrict direct push.
- [ ] Dat rule phu hop cho `development`: CI pass truoc merge neu team da san sang.
- [ ] Tao GitHub Environments trong repo: `development`, `production`.
- [ ] Dat required reviewers cho `production` bang GitHub Team thay vi ca nhan.
- [ ] Kiem tra Organization Actions policy co cho phep actions dang dung trong workflows.
- [ ] Kiem tra workflow permissions cho phep `contents: read` va `packages: write`.
- [ ] Kiem tra GHCR package access de workflow push duoc image va VPS pull duoc image.
- [ ] Neu dung self-hosted runner, xac nhan runner co Node 22, Python 3.12, Docker neu workflow can.
- [ ] Ket noi Vercel Team voi GitHub Organization repo dung quyen cua team, khong phu thuoc tai khoan ca nhan.

Gia tri mang lai:

- Quyen deploy/approve khong phu thuoc vao mot nguoi.
- Production branch va production environment duoc bao ve dung cach.
- Giam loi CI/CD do policy Organization chan action, package, hoac runner.
- De ban giao cho team khac ma khong mat kha nang van hanh.

## Phase 0 - Bao mat va env

- [x] Dam bao `.env` local nam trong `.gitignore`.
- [x] Tao root `.env.example` khong co secret that.
- [ ] Rotate key neu `.env` tung bi commit, chup man hinh, hoac chia se.
- [ ] Tao env rieng cho local, staging, production.
- [ ] Luu secret production trong repository Environment secrets, khong xem `.env.production` tren VPS la ban luu chinh.
- [ ] Chi dung Organization secrets khi da gioi han selected repositories va co ly do share giua nhieu repo.
- [ ] Khi deploy, GitHub Actions tao `.env.production` dong tren VPS tu secrets hoac truyen env truc tiep vao container.
- [ ] Dat `JWT_SECRET` manh cho staging/production.
- [ ] Cap nhat `CORS_ORIGINS` dung domain Vercel va domain local.

Gia tri mang lai:

- Giam nguy co lo secret.
- Moi thanh vien co file mau de cau hinh nhanh.
- Moi truong local/staging/prod ro rang hon.
- Co the khoi phuc server moi ma khong mat cau hinh production.

## Phase 1 - CI co test that

- [x] Frontend CI dung `npm ci` de cai dependency theo lockfile.
- [x] Backend CI cai Python dependencies tu `requirements.txt`.
- [x] Backend CI chay `pytest`.
- [x] Frontend CI build bang `npm run build`.
- [x] CI lint GitHub Actions workflows bang `actionlint`.
- [x] CI validate Docker Compose local/prod va build backend image.
- [ ] Them lint/typecheck rieng neu team muon chat hon.
- [ ] Them branch `development` vao CI neu can bao ve staging branch.
- [ ] Neu Organization restrict actions, allowlist cac action dang dung trong `.github/workflows`.
- [ ] Neu workflow dung self-hosted runner, document label va toolchain cua runner trong repo/Org.

Gia tri mang lai:

- Loi bi chan truoc khi deploy.
- Giam tinh trang code chay tren may dev nhung hong tren server.
- Team merge code tu tin hon.

## Phase 2 - Frontend tren Vercel

- [ ] Ket noi repo GitHub Organization voi Vercel Team.
- [ ] Cap quyen Vercel project cho team phu hop, khong phu thuoc tai khoan ca nhan.
- [ ] Cau hinh root/build cho frontend.
- [ ] Build command: `npm run build`.
- [ ] Output directory: `dist` neu Vercel project root la `frontend`.
- [ ] Dat `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1`.
- [ ] Gan production branch la `main`.
- [ ] Gan staging/preview theo branch `development` hoac PR preview.

Gia tri mang lai:

- Frontend deploy nhanh, co CDN va preview link.
- Khong can tu van hanh Nginx cho static frontend.
- Team demo nhanh tung ban thay doi.

## Phase 3 - Backend container tren VPS

- [x] Tao `Dockerfile.backend` cho FastAPI.
- [x] Tao `docker-compose.backend.yml` gom backend va Nginx noi bo.
- [x] Tao `docker-compose.backend.prod.yml` dung image tag theo commit SHA.
- [x] Tao Nginx reverse proxy config cho backend API.
- [x] Dua `POSTGRES_POOL_MAX_SIZE` vao cau hinh backend.
- [x] Tao migration runner `python -m backend.database.run_migrations`.
- [ ] Chay thu backend container local.
- [ ] Cau hinh GitHub Actions Secrets cho cac bien production.
- [ ] Tao `.env.production` tren VPS bang deploy workflow, khong tao thu cong lam nguon su that.
- [ ] Xac nhan `SUPABASE_DB_URL` dang dung Supabase pooler/PgBouncer neu traffic tang.
- [ ] Dat `POSTGRES_POOL_MAX_SIZE` phu hop voi gioi han connection cua Supabase.
- [ ] Chay `python -m backend.database.run_migrations --dry-run` truoc deploy.
- [ ] Chay `python -m backend.database.run_migrations` trong CD truoc khi restart backend.
- [ ] Chay `python -m backend.database.verify_schema` sau migration neu co DB access.
- [ ] Dam bao `/health` tra ve 200 trong container.

Gia tri mang lai:

- Backend chay nhat quan giua local va VPS.
- De restart, rollback, va deploy bang CI/CD.
- Nginx giu vai tro cong vao noi bo cho backend.
- Tranh app mo qua nhieu ket noi den Supabase khi co nhieu request.
- Giam rui ro deploy code moi nhung database thieu cot/bang.

## Phase 4 - Cloudflare + Nginx

- [ ] Dua domain ve Cloudflare DNS.
- [ ] Tao Cloudflare Tunnel cho backend API.
- [x] Tao Cloudflare Tunnel config template.
- [ ] Tro `api.yourdomain.com` vao Nginx noi bo tren VPS.
- [ ] Chi bind Nginx vao loopback hoac network noi bo khi co tunnel.
- [ ] Khong mo public port `8000` cho FastAPI.
- [ ] Bat WAF/rate limiting co ban cho API.

Gia tri mang lai:

- An IP that cua VPS.
- Giam bi scan port va tan cong truc tiep.
- Van giu duoc Nginx de quan ly proxy headers, timeout, va routing.

## Phase 5 - CD backend

- [ ] Tao registry: Docker Hub hoac GitHub Container Registry.
- [x] Tao workflow backend deploy dung GitHub Container Registry.
- [ ] Xac nhan GHCR package access trong Organization cho repo nay.
- [x] Build backend image trong GitHub Actions.
- [x] Tag image theo branch/environment va commit SHA.
- [x] Push image len registry.
- [ ] Luu image tag dang chay hien tai de rollback nhanh.
- [x] Dat `BACKEND_IMAGE_TAG=<git_sha>` trong deploy env/compose thay vi phu thuoc `latest`.
- [x] SSH vao VPS de tao `.env.production` tu GitHub Secrets.
- [x] SSH vao VPS de `docker compose pull` va `docker compose up -d`.
- [x] Nginx co fallback JSON 503 khi backend tam thoi khong san sang.
- [ ] Sau deploy goi `https://api.yourdomain.com/health`.
- [ ] Neu health check fail thi fail workflow.
- [x] Tai lieu lenh rollback ve SHA cu va health check sau rollback.
- [ ] Nghien cuu blue-green deployment khi API co nguoi dung that hoac can zero-downtime.
- [ ] Neu can zero-downtime som, can nhac Docker Swarm/K3s thay cho Docker Compose don gian.

Gia tri mang lai:

- Push code co the tu deploy backend.
- Biet ngay deploy co that su thanh cong hay khong.
- De rollback theo image tag.
- Giam trai nghiem loi tho trong luc backend dang restart.

## Phase 5.5 - Backup va static assets

- [ ] Xac nhan goi Supabase dang dung co PITR/backup o muc nao.
- [x] Tao lich backup PostgreSQL dinh ky bang `pg_dump` hoac Supabase backup.
- [x] Scheduled backup tam thoi dung `production` de giam so environment can tao.
- [ ] Day backup ra noi tach biet nhu S3, Cloudflare R2, Google Drive, hoac storage noi bo cua team.
- [ ] Dinh nghia retention: vi du giu 7 ban ngay gan nhat va 4 ban tuan gan nhat.
- [ ] Test restore tren database staging it nhat mot lan.
- [x] Tao restore test script template.
- [ ] Neu co upload avatar/tai lieu/audio, dung Supabase Storage hoac Cloudflare R2.
- [x] Khong luu user-uploaded files trong container hoac filesystem VPS tam thoi.

Gia tri mang lai:

- Giam rui ro mat du lieu khi Supabase/project/VPS gap su co.
- Biet chac backup co restore duoc, khong chi "co file backup".
- Upload file khong bi mat khi deploy lai container.

## Phase 6 - Tach staging va production

- [ ] `development` deploy staging.
- [ ] `main` deploy production.
- [ ] Tao `api-staging.yourdomain.com`.
- [ ] Tao `api.yourdomain.com`.
- [ ] Tach env staging va production.
- [ ] Tach container name, compose project, hoac VPS folder cho staging/prod.

Gia tri mang lai:

- Co noi thu nghiem truoc khi dua len ban that.
- Giam rui ro lam hong production.
- Demo va QA ro rang hon.

## Phase 7 - Observability

- [ ] Ghi backend log ra stdout/stderr.
- [ ] Cau hinh Docker log rotation tren VPS.
- [ ] Them uptime monitor cho `/health`.
- [ ] Gan alert webhook vao uptime monitor de bao qua Telegram, Discord, Slack, hoac Email.
- [ ] Dinh nghia nguong canh bao: API down, health check cham, loi 5xx tang cao.
- [ ] Sau nay can thi them Promtail + Loki + Grafana.
- [ ] Chua can K3s neu he thong van nho va chi co mot VPS.

Gia tri mang lai:

- Khi loi xay ra co du log de dieu tra.
- Biet he thong chet som hon nguoi dung bao loi.
- Co nen tang de mo rong khi app lon hon.
- Nhan duoc canh bao chu dong thay vi cho nguoi dung bao loi.

## Thu tu uu tien hien tai

1. Hoan tat Phase 0 va Phase 1.
2. Deploy frontend len Vercel.
3. Chay backend container local, sau do dua len VPS.
4. Gan Cloudflare Tunnel cho API domain.
5. Them CD backend qua GitHub Actions.
6. Them migration runner vao CD va chien luoc rollback theo image SHA.
7. Thiet lap backup dinh ky va storage cho file upload neu can.
8. Tach staging/production.
9. Bo sung monitoring/logging.
