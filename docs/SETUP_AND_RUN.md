# Setup and Run

Last reviewed from source: 2026-06-15.

## Project structure

```text
C2-App-010/
  backend/                         FastAPI backend
    main.py                        creates app and includes routers
    core/                          config, JWT/security, response/error helpers
    database/                      connection, store, seed/import scripts, migrations
    auth/, users/, dashboard/
    missions/, newsfeed/, quizzes/
    progress/, buddies/
    achievements/, rewards/
  frontend/                        React 19 + Vite app
    src/app/App.tsx                route tree
    src/services/                  API wrappers
    src/components/buddy/          2D/3D Buddy room components
    public/                        images, Live2D, VRM, VRMA, backgrounds
  docs/                            project docs
  main.py                          Uvicorn entrypoint importing backend.main:app
  requirements.txt                 Python dependencies
  package.json                     root frontend helper scripts
  docker-compose.yml               frontend-only Docker build
```

## Prerequisites

| Tool | Note |
| --- | --- |
| Python | 3.10+ |
| Node.js | Node 22 recommended |
| npm | use `npm install` or `npm ci` in `frontend/` |
| PostgreSQL/Supabase | required for real persistence |
| Browser | Chrome/Edge recommended for 3D testing |

## Backend env

Create `.env` at repo root.

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_DB_URL` | yes for real DB | PostgreSQL connection string |
| `SUPABASE_URL` | optional | Supabase project URL for REST fallback |
| `SUPABASE_SERVICE_ROLE_KEY` | optional | Supabase service role key for REST fallback |
| `JWT_SECRET` | yes | JWT signing secret |
| `JWT_ALGORITHM` | optional | defaults to `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | optional | defaults to `10080` |
| `CORS_ORIGINS` | optional | defaults to localhost frontend origins |
| `NEWSFEED_ALLOWED_HOSTS` | optional | comma-separated RSS host allowlist |
| `NEWSFEED_CACHE_MAX_ITEMS` | optional | defaults to `24` |
| `NEWSFEED_CACHE_TTL_MINUTES` | optional | defaults to `20` |
| `NEWSFEED_REQUEST_TIMEOUT_SECONDS` | optional | defaults to `8` |

Never commit real secrets.

## Frontend env

Create `frontend/.env` if needed.

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | recommended | backend URL, usually `http://localhost:8000` or `http://localhost:8000/api/v1` |
| `VITE_SUPABASE_URL` | optional | only needed for direct frontend Supabase usage |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | optional | publishable/anon key only |

## Install

From repo root:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
npm install --prefix frontend
```

## Run backend

```powershell
.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Backend URLs:

```text
http://localhost:8000
http://localhost:8000/docs
http://localhost:8000/health
```

## Run frontend

From repo root:

```powershell
npm run dev
```

Or from `frontend/`:

```powershell
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## Database setup

Run migrations in Supabase SQL Editor or against PostgreSQL in order:

```text
backend/database/migrations/001_initial_schema.sql
backend/database/migrations/002_dictionary_generated_quizzes.sql
```

Optional reset file:

```text
backend/database/migrations/000_reset_app_schema.sql
```

The reset file drops app tables. Use only on disposable dev databases.

Seed catalog data:

```powershell
python -m backend.database.seed
```

Import dictionary data:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

Verify schema:

```powershell
python -m backend.database.verify_schema
```

## Docker

Current Docker Compose files build and serve the frontend only.

```powershell
docker compose up --build
```

Frontend container URL:

```text
http://localhost:8080
```

Run backend separately with Uvicorn.

## Smoke test

With backend running and a dev database configured:

```powershell
python -m backend.dev.perf_api_smoke --threshold 2.0
```

This script creates test users and quiz attempts. Use it only on a dev/test database.
