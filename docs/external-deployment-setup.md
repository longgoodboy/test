# External Deployment Setup

Muc tieu: hoan thien nhung buoc ngoai codebase de dua Study Learn len mo hinh Vercel + VPS + Cloudflare Tunnel + Supabase.

Khong commit secret that vao repo. Tat ca secret production/staging phai nam trong GitHub Environments, Vercel Environment Variables, Supabase, Cloudflare, hoac secret manager tuong duong.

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

- Tao GitHub Environments va dien secrets/variables.
- Bat protection cho GitHub Environment `production`.
- Chuan bi VPS co Docker va Docker Compose.
- Dang nhap Cloudflare, tao Tunnel, map DNS/domain.
- Ket noi Vercel voi repo va cau hinh frontend env.
- Tao Supabase project/database va lay pooler connection string.
- Tao Cloudflare R2/S3 bucket neu muon backup ngoai GitHub artifact.
- Chay deploy staging/production that tu GitHub Actions.
- Test restore backup tren database staging/tam.

## 3. Thu tu trien khai an toan

1. Commit/push code.
2. Tao GitHub Environments: `development`, `production`, `backup-production`.
3. Dien GitHub Secrets/Variables cho tung environment.
4. Chuan bi VPS bang `scripts/prepare_vps_backend.sh`.
5. Tao Cloudflare Tunnel tro `api-staging.yourdomain.com` vao `http://127.0.0.1:8081`.
6. Deploy frontend len Vercel, dat `VITE_API_BASE_URL`.
7. Cap nhat `CORS_ORIGINS` trong GitHub Environment backend.
8. Chay backend deploy cho `development`.
9. Verify `/health`, mot API chinh, va container logs.
10. Chay backup manual va test restore tren database staging/tam.
11. Khi staging on dinh, cau hinh domain/API production.
12. Chay production deploy qua GitHub Environment co protection.
13. Bat uptime alert webhook.

## 4. GitHub Environments

| Environment | Muc dich | Protection |
|---|---|---|
| `development` | Staging backend deploy va test | Optional |
| `production` | Production backend deploy | Nen bat required reviewers |
| `backup-production` | Scheduled backup production | Khong nen bat approval neu muon backup tu dong |

Ghi chu: scheduled backup khong nen bi ket required reviewer cua `production`. Dung `backup-production` rieng hoac repo-level secrets cho backup neu team muon backup chay hoan toan tu dong.

## 5. GitHub Secrets

| Name | Environment | Required | Placeholder an toan | Workflow |
|---|---|---:|---|---|
| `VPS_HOST` | `development`, `production` | yes | `203.0.113.10` | backend deploy |
| `VPS_USER` | `development`, `production` | yes | `deploy` | backend deploy |
| `VPS_SSH_PRIVATE_KEY` | `development`, `production` | yes | `-----BEGIN OPENSSH PRIVATE KEY-----...` | backend deploy |
| `SUPABASE_DB_URL` | `development`, `production`, `backup-production` | yes | `postgresql://user:password@host:6543/postgres` | backend deploy, backup |
| `JWT_SECRET` | `development`, `production` | yes | `replace-with-strong-random-secret` | backend deploy |
| `VPS_PORT` | `development`, `production` | optional | `22` | backend deploy |
| `SUPABASE_SERVICE_ROLE_KEY` | `development`, `production` | optional | `supabase-service-role-placeholder` | backend deploy |
| `BACKUP_S3_ENDPOINT_URL` | `backup-production` | optional | `https://account-id.r2.cloudflarestorage.com` | backup |
| `BACKUP_S3_BUCKET` | `backup-production` | optional | `study-learn-backups` | backup |
| `BACKUP_S3_ACCESS_KEY_ID` | `backup-production` | optional | `r2-access-key-id` | backup |
| `BACKUP_S3_SECRET_ACCESS_KEY` | `backup-production` | optional | `r2-secret-access-key` | backup |

## 6. GitHub Variables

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
| `BACKUP_S3_REGION` | `backup-production` | optional | `auto` | backup |
| `BACKUP_PREFIX` | `backup-production` | optional | `study-learn/postgres` | backup |

## 7. VPS preparation

Copy script len VPS va chay:

```bash
scp scripts/prepare_vps_backend.sh deploy@your-vps:/tmp/prepare_vps_backend.sh
ssh deploy@your-vps "chmod +x /tmp/prepare_vps_backend.sh && sudo /tmp/prepare_vps_backend.sh /opt/study-learn-backend deploy"
```

Firewall:

- Khong mo public port `8000`.
- `8081` chi nen bind loopback `127.0.0.1` nhu compose hien tai.
- Cloudflare Tunnel se ket noi toi `http://127.0.0.1:8081`.

## 8. Cloudflare Tunnel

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

## 9. Vercel frontend

Cau hinh Vercel:

```text
Project root: frontend
Build command: npm run build
Output directory: dist
```

Repo da co `frontend/vercel.json` de rewrite SPA routes ve `index.html`.

Environment variable:

```text
VITE_API_BASE_URL=https://api.yourdomain.com/api/v1
```

Sau khi co Vercel URL, cap nhat backend:

```text
CORS_ORIGINS=https://your-vercel-domain.vercel.app,https://yourdomain.com
```

## 10. Verification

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

## 11. Rollback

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
