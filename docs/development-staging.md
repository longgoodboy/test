# Development Environment For Staging Deploy

Muc tieu cua bo cau hinh nay la tao san mot moi truong `development` tren Git/GitHub de sau nay co the dung cho staging deploy cho frontend, nhung chua push code va chua deploy.

## Thanh phan da tao

- `development` branch local
- `.github/workflows/staging-development.yml`
- `docker-compose.development.yml`
- `frontend/Dockerfile.staging`
- `frontend/.env.example`

## Cach dung local

Chay frontend stack giong staging:

```powershell
docker compose -f docker-compose.development.yml up --build
```

Truy cap:

- Frontend: `http://localhost:8080`

## GitHub environment

Workflow `staging-development.yml` duoc thiet ke cho branch `development` va GitHub Environment `development`.

Can cau hinh them truoc khi deploy that:

- Repository/Environment variable: `VITE_API_BASE_URL`
- Repository/Environment variable: `VITE_SUPABASE_URL`
- Repository/Environment secret: `VITE_SUPABASE_PUBLISHABLE_KEY`

Workflow hien tai chi build frontend artifact/image, khong tu dong deploy.
