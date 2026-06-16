# External Deployment Setup

Muc tieu: hoan thien nhung buoc ngoai codebase de dua Study Learn len mo hinh Vercel + VPS + Cloudflare Tunnel + Supabase.

Khong commit secret that vao repo. Tat ca secret production/staging phai nam trong GitHub Environments, Vercel Environment Variables, Supabase, Cloudflare, hoac secret manager tuong duong.

Neu repo nam trong GitHub Organization, xem GitHub Environments la cau hinh theo tung repository trong Organization, khong phai cau hinh global cho toan Org. Org admin/repo admin can cap quyen truoc khi team deploy that.

## 1. Codex/codebase da co the chuan bi

- CI backend/frontend.
- Dockerfile backend va Docker Compose backend/Nginx.
- Backend deploy workflow build image theo commit SHA.
- Migration runner `python -m backend.database.run_migrations`.
- Backup workflow PostgreSQL bang `pg_dump`.
- Nginx proxy bind noi bo `127.0.0.1:8081`.
- Runbook deploy/backup/static assets.
- Template Cloudflare Tunnel.
- Script prepare VPS.
- Script verify backend health.
- Script restore test template.

## 2. User bat buoc tu lam ngoai repo

- Xac nhan repo nam dung GitHub Organization va team nao co quyen admin/maintain/write.
- Cau hinh GitHub Organization/Repository Actions policy cho phep cac workflow/action dang dung.
- Cau hinh GHCR package access de repo workflow co the push image va VPS co the pull image.
- Tao GitHub Teams lam reviewer cho deploy production, vi du `release-approvers` hoac `devops-admins`.
- Tao GitHub Environments va dien secrets/variables.
- Bat protection cho GitHub Environment `production`.
- Bat branch protection/rulesets cho `main` va neu can cho `development`.
- Chuan bi VPS co Docker va Docker Compose.
- Dang nhap Cloudflare, tao Tunnel, map DNS/domain.
- Ket noi Vercel Team/Project voi GitHub Organization repo va cau hinh frontend env.
- Tao Supabase project/database va lay pooler connection string.
- Tao Cloudflare R2/S3 bucket neu muon backup ngoai GitHub artifact.
- Chay deploy staging/production that tu GitHub Actions.
- Test restore backup tren database staging/tam.

## 3. Thu tu trien khai an toan

1. Commit/push code.
2. Org admin/repo admin kiem tra Actions policy, GHCR package access, va branch protection.
3. Tao GitHub Environments: `development`, `production`.
4. Gan required reviewers cho `production` bang GitHub Team thay vi ca nhan neu co the.
5. Dien GitHub Secrets/Variables cho tung environment.
6. Chuan bi VPS bang `scripts/prepare_vps_backend.sh`.
7. Tao Cloudflare Tunnel tro `api-staging.yourdomain.com` vao `http://127.0.0.1:8081`.
8. Deploy frontend len Vercel, dat `VITE_API_BASE_URL`.
9. Cap nhat `CORS_ORIGINS` trong GitHub Environment backend.
10. Chay backend deploy cho `development`.
11. Verify `/health`, mot API chinh, va container logs.
12. Chay backup manual va test restore tren database staging/tam.
13. Khi staging on dinh, cau hinh domain/API production.
14. Chay production deploy qua GitHub Environment co protection.
15. Bat uptime alert webhook.

## 4. GitHub Organization prerequisites

| Hang muc | Can cau hinh | Ly do |
|---|---|---|
| Repository access | Team dev co `write`, maintainer co `maintain/admin` | Tranh cap quyen ca nhan roi mat owner khi doi nguoi |
| Branch protection/rulesets | `main` can PR, status checks pass, han che push truc tiep | Bao ve production branch |
| Staging branch | `development` dung cho staging, co the yeu cau CI pass truoc merge | Giu luong staging ro rang |
| Environment reviewers | `production` dung GitHub Team reviewer | Approval khong phu thuoc mot ca nhan |
| Actions policy | Cho phep actions dang dung trong `.github/workflows` | CI/CD khong fail vi Org chan third-party actions |
| Workflow permissions | Cho phep `contents: read`, `packages: write` theo workflow | Build/push image GHCR thanh cong |
| GHCR package access | Package backend cho repo nay push/pull, VPS pull duoc image | Tranh loi dang nhap/pull image luc deploy |
| Runner policy | Self-hosted runner neu dung phai co label va toolchain dung | CI on dinh voi Node/Python/Docker |

Actions dang can allowlist neu Org dang restrict:

```text
actions/checkout@v4
actions/setup-python@v5
actions/setup-node@v4
actions/upload-artifact@v4
docker/login-action@v3
docker/build-push-action@v6
```

Ghi chu GHCR:

- Mac dinh workflow dung `GITHUB_TOKEN` de push image len GitHub Container Registry.
- Neu Organization chan package access, can grant package access cho repository nay trong package settings.
- Neu VPS khong pull duoc image rieng tu GHCR, tao secret/token rieng sau, vi du `GHCR_READ_TOKEN`, roi cap nhat workflow deploy.

## 5. GitHub Environments

| Environment | Muc dich | Protection |
|---|---|---|
| `development` | Staging backend deploy va test | Optional |
| `production` | Production backend deploy | Nen bat required reviewers bang GitHub Team |
Ghi chu: de tiet kiem thoi gian, workflow backup dung `production`. Neu `production` co required reviewers, scheduled backup co the can approval. Co the chuyen sang repo-level secrets hoac environment rieng sau.

## 6. GitHub Secrets

Uu tien dat deploy secret trong repository Environment secrets cua repo nay. Chi dung Organization secrets khi team da chu dong muon share secret cho nhieu repo va da gioi han selected repositories.

| Name | Environment | Required | Placeholder an toan | Workflow |
|---|---|---:|---|---|
| `VPS_HOST` | `development`, `production` | yes | `203.0.113.10` | backend deploy |
| `VPS_USER` | `development`, `production` | yes | `deploy` | backend deploy |
| `VPS_SSH_PRIVATE_KEY` | `development`, `production` | yes | `-----BEGIN OPENSSH PRIVATE KEY-----...` | backend deploy |
| `SUPABASE_DB_URL` | `development`, `production` | yes | `postgresql://user:password@host:6543/postgres` | backend deploy, backup |
| `JWT_SECRET` | `development`, `production` | yes | `replace-with-strong-random-secret` | backend deploy |
| `VPS_PORT` | `development`, `production` | optional | `22` | backend deploy |
| `SUPABASE_SERVICE_ROLE_KEY` | `development`, `production` | optional | `supabase-service-role-placeholder` | backend deploy |
| `BACKUP_S3_ENDPOINT_URL` | `production` | optional | `https://account-id.r2.cloudflarestorage.com` | backup |
| `BACKUP_S3_BUCKET` | `production` | optional | `study-learn-backups` | backup |
| `BACKUP_S3_ACCESS_KEY_ID` | `production` | optional | `r2-access-key-id` | backup |
| `BACKUP_S3_SECRET_ACCESS_KEY` | `production` | optional | `r2-secret-access-key` | backup |

## 7. GitHub Variables

| Name | Environment | Required | Placeholder an toan | Workflow |
|---|---|---:|---|---|
| `VPS_APP_DIR` | `development`, `production` | recommended | `/opt/study-learn-backend` | backend deploy |
| `BACKEND_NGINX_PORT` | `development`, `production` | recommended | `8081` | backend deploy |
| `BACKEND_HEALTHCHECK_URL` | `development`, `production` | recommended | `https://api.yourdomain.com/health` | backend deploy |
| `SUPABASE_PROJECT_REF` | `development`, `production` | optional | `your-project-ref` | backend deploy |
| `SUPABASE_URL` | `development`, `production` | optional | `https://your-project-ref.supabase.co` | backend deploy |
| `JWT_ALGORITHM` | `development`, `production` | optional | `HS256` | backend deploy |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `development`, `production` | optional | `10080` | backend deploy |
| `CORS_ORIGINS` | `development`, `production` | yes | `https://your-vercel-domain.vercel.app,https://yourdomain.com` | backend deploy |
| `POSTGRES_POOL_MAX_SIZE` | `development`, `production` | recommended | `8` | backend deploy |
| `BACKUP_S3_REGION` | `production` | optional | `auto` | backup |
| `BACKUP_PREFIX` | `production` | optional | `study-learn/postgres` | backup |

## 8. VPS preparation

Copy script len VPS va chay:

```bash
scp scripts/prepare_vps_backend.sh deploy@your-vps:/tmp/prepare_vps_backend.sh
ssh deploy@your-vps "chmod +x /tmp/prepare_vps_backend.sh && sudo /tmp/prepare_vps_backend.sh /opt/study-learn-backend deploy"
```

Firewall:

- Khong mo public port `8000`.
- `8081` chi nen bind loopback `127.0.0.1` nhu compose hien tai.
- Cloudflare Tunnel se ket noi toi `http://127.0.0.1:8081`.

## 9. Cloudflare Tunnel

Template nam tai:

```text
deploy/cloudflare/tunnel.example.yml
```

User can tu:

- Dang nhap Cloudflare.
- Tao tunnel.
- Tao DNS/hostname `api.yourdomain.com`.
- Cau hinh service origin `http://127.0.0.1:8081`.
- Khong commit tunnel token/credentials JSON.

## 10. Vercel frontend

Cau hinh Vercel:

```text
Project root: frontend
Build command: npm run build
Output directory: dist
```

Repo da co `frontend/vercel.json` de rewrite SPA routes ve `index.html`.

Neu dung Vercel Team ket noi voi GitHub Organization:

- Import dung repository trong Organization.
- Cap quyen Vercel cho nhom frontend/release phu hop.
- Dat production branch la `main`.
- Dung `development` hoac PR Preview cho staging/preview.

Environment variable:

```text
VITE_API_BASE_URL=https://api.yourdomain.com/api/v1
```

Sau khi co Vercel URL, cap nhat backend:

```text
CORS_ORIGINS=https://your-vercel-domain.vercel.app,https://yourdomain.com
```

## 11. Verification

Sau deploy:

```powershell
.\scripts\verify_backend_health.ps1 -BaseUrl "https://api.yourdomain.com"
```

Hoac:

```bash
scripts/verify_backend_health.sh "https://api.yourdomain.com"
```

Kiem tra them:

```bash
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml ps
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml logs --tail=100 backend
```

## 12. Rollback

Rollback image va rollback database la hai viec khac nhau.

- Image rollback: doi `BACKEND_IMAGE_TAG` ve SHA cu trong `.deploy.env`, sau do `docker compose up -d`.
- Database rollback: khong tu dong. Can ke hoach restore backup/migration revert rieng.

Lenh image rollback:

```bash
cd /opt/study-learn-backend
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml pull backend
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml up -d
curl -f https://api.yourdomain.com/health
```
