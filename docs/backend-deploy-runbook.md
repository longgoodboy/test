# Backend Deploy Runbook

Muc tieu: deploy FastAPI backend len VPS bang GitHub Actions, Docker image tag theo commit SHA, Nginx noi bo, va Cloudflare Tunnel.

## 1. GitHub Environments

Tao hai GitHub Environments:

- `development`
- `production`

Moi environment nen co secrets va variables rieng.

## 2. Required Secrets

Dat cac secret sau trong tung GitHub Environment:

```text
VPS_HOST
VPS_USER
VPS_PORT
VPS_SSH_PRIVATE_KEY
SUPABASE_DB_URL
SUPABASE_SERVICE_ROLE_KEY
JWT_SECRET
```

Ghi chu:

- `VPS_PORT` co the bo qua neu dung SSH port `22`.
- `SUPABASE_SERVICE_ROLE_KEY` co the de rong neu backend khong dung Supabase REST fallback, nhung nen cau hinh ro theo tung environment.
- Nen dung Supabase pooler/PgBouncer URL cho `SUPABASE_DB_URL`.

## 3. Recommended Variables

Dat cac variables sau trong tung GitHub Environment:

```text
VPS_APP_DIR=/opt/study-learn-backend
BACKEND_NGINX_PORT=8081
BACKEND_HEALTHCHECK_URL=https://api.yourdomain.com/health
SUPABASE_PROJECT_REF=your-project-ref
SUPABASE_URL=https://your-project-ref.supabase.co
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=10080
CORS_ORIGINS=https://your-vercel-domain.vercel.app,https://yourdomain.com
NEWSFEED_ALLOWED_HOSTS=feeds.bbci.co.uk,feeds.npr.org
NEWSFEED_CACHE_MAX_ITEMS=24
NEWSFEED_CACHE_TTL_MINUTES=20
NEWSFEED_REQUEST_TIMEOUT_SECONDS=8
POSTGRES_POOL_MAX_SIZE=8
```

## 4. VPS Prerequisites

Tren VPS can co:

```bash
docker --version
docker compose version
```

Tao thu muc deploy neu chua co:

```bash
sudo mkdir -p /opt/study-learn-backend
sudo chown "$USER:$USER" /opt/study-learn-backend
```

Hoac dung script chuan bi VPS:

```bash
sudo scripts/prepare_vps_backend.sh /opt/study-learn-backend deploy
```

Cloudflare Tunnel nen tro `api.yourdomain.com` vao Nginx noi bo:

```text
http://127.0.0.1:8081
```

Template tunnel nam tai:

```text
deploy/cloudflare/tunnel.example.yml
```

## 5. Deploy Flow

Workflow `.github/workflows/backend-deploy.yml` lam cac viec sau:

- Chay backend tests.
- Build Docker image tu `Dockerfile.backend`.
- Push image len GHCR voi tag commit SHA va tag environment.
- SSH vao VPS.
- Tao `.env.production` tu GitHub Secrets/Variables.
- Tao `.deploy.env` gom `BACKEND_IMAGE` va `BACKEND_IMAGE_TAG`.
- Chay migration dry-run.
- Chay migration that.
- Pull image va `docker compose up -d`.
- Chay health check neu co `BACKEND_HEALTHCHECK_URL`.

Sau deploy co the verify tu may local:

```powershell
.\scripts\verify_backend_health.ps1 -BaseUrl "https://api.yourdomain.com"
```

Hoac:

```bash
scripts/verify_backend_health.sh "https://api.yourdomain.com"
```

## 6. Rollback

Tren VPS, mo file `.deploy.env` va doi `BACKEND_IMAGE_TAG` ve SHA cu da tung deploy thanh cong.

Sau do chay:

```bash
cd /opt/study-learn-backend
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml up -d
curl -f https://api.yourdomain.com/health
```

Neu image cu chua co tren VPS:

```bash
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml pull backend
docker compose --env-file .deploy.env -f docker-compose.backend.prod.yml up -d
```

## 7. Migration Rule

Khong sua migration SQL da apply tren production. Hay tao file migration moi voi so thu tu tang dan.

Vi du:

```text
backend/database/migrations/003_add_user_uploads.sql
```

Runner se bao loi neu checksum cua migration da apply bi thay doi.
