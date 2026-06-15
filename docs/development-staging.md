# Development and Staging

Last reviewed from source: 2026-06-15.

## Branches

Current active branches seen in local repo:

- `development`
- `backend`
- `main`
- several personal/experiment branches

Team convention should be:

- feature branches merge into `development`
- backend integration branch can merge selected development changes when needed
- `main` should be reserved for stable releases or mentor demo if the team chooses that flow

## CI and staging workflow

Current workflows:

- `.github/workflows/ci.yml`
- `.github/workflows/staging-development.yml`

The staging workflow was recently changed to use a self-hosted runner.

## Docker staging reality

`docker-compose.yml` and `docker-compose.development.yml` currently build frontend only. They do not start the FastAPI backend container.

Frontend Docker build receives:

- `VITE_API_BASE_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

If staging needs a complete app environment, backend deployment must be handled separately or Docker Compose must be extended.

## Local development flow

Run backend:

```powershell
python -m uvicorn main:app --reload --port 8000
```

Run frontend:

```powershell
npm run dev
```

Use these URLs:

- frontend: `http://localhost:5173`
- backend: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`

## Staging checklist

- `VITE_API_BASE_URL` points to staging backend
- backend has `.env` with `SUPABASE_DB_URL`, `JWT_SECRET`, CORS and newsfeed settings
- database migrations `001` and `002` are applied
- `python -m backend.database.seed` has been run
- dictionary has been imported if generated quiz is part of the demo
- frontend build passes with `npm --prefix frontend run build`
- backend health check returns success
- auth, dashboard, quiz, missions, Buddy and Buddy 3D are manually smoke-tested

## Known gaps

- no backend container is defined in Compose yet
- no migration runner is wired into deployment
- no documented secret management flow for staging
- generated quiz depends on imported dictionary data
