# Study Learn

Study Learn is a full-stack learning companion app. It helps learners build a daily study habit through Buddy 2D/3D, quizzes, missions, progress tracking, rewards, a Buddy Room and a lightweight newsfeed learning layer.

## Current Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS
- Backend: FastAPI, Uvicorn, JWT auth
- Data: PostgreSQL/Supabase through `SUPABASE_DB_URL`
- Optional fallback: Supabase REST or in-memory demo state
- 2D/3D: Live2D assets, Three.js, React Three Fiber, VRM, VRMA/FBX animations
- DevOps: Docker, Docker Compose, GitHub Actions

## Current Features

- Email/password register and login with backend JWT
- Protected app routes and local auth session handling
- Dashboard with stats, quests, active Buddy and suggestions
- Buddy selection and Buddy Room
- Buddy 3D model/background selection
- Legacy quiz and generated dictionary quiz
- Missions, achievements, rewards and progress tracking
- RSS/newsfeed endpoint with host allowlist, timeout and cache

## Project Structure

```text
backend/                         FastAPI backend
  main.py                        app entrypoint and router registration
  core/                          config, JWT/security, response/error helpers
  database/                      connection, store, migrations, seed/import scripts
  auth/, users/, dashboard/
  missions/, newsfeed/, quizzes/
  progress/, buddies/
  achievements/, rewards/

frontend/                        React + Vite frontend
  src/app/App.tsx                route tree
  src/services/                  API wrappers
  src/components/buddy/          Buddy 2D/3D room components
  public/                        buddies, Live2D, VRM, animations, backgrounds

docs/                            current project docs
main.py                          Uvicorn entrypoint importing backend.main:app
requirements.txt                 Python dependencies
package.json                     root frontend helper scripts
docker-compose.yml               frontend-only Docker build
```

## Run Locally

Install dependencies:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
npm install --prefix frontend
```

Run backend:

```powershell
.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Run frontend:

```powershell
npm run dev
```

Local URLs:

```text
Frontend: http://localhost:5173
Backend:  http://localhost:8000
Swagger:  http://localhost:8000/docs
Health:   http://localhost:8000/health
```

## Environment

Create `.env` at repo root for backend settings.

Important backend variables:

- `SUPABASE_DB_URL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET`
- `CORS_ORIGINS`
- `NEWSFEED_ALLOWED_HOSTS`

Create `frontend/.env` if the frontend needs overrides.

Important frontend variables:

- `VITE_API_BASE_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Do not commit real secrets.

## Database

Apply migrations in order:

```text
backend/database/migrations/001_initial_schema.sql
backend/database/migrations/002_dictionary_generated_quizzes.sql
```

Seed catalog data:

```powershell
python -m backend.database.seed
```

Import dictionary data for generated quiz:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

Verify schema:

```powershell
python -m backend.database.verify_schema
```

## Docker

Current Compose setup builds and serves frontend only:

```powershell
docker compose up --build
```

Docker frontend URL:

```text
http://localhost:8080
```

Run the backend separately with Uvicorn.

## Docs

Start here:

- [Architecture](./docs/architecture.md)
- [Product Brief](./docs/product-brief.md)
- [Setup and Run](./docs/SETUP_AND_RUN.md)
- [Database Schema](./docs/DATABASE_SCHEMA.md)
- [Roadmap](./docs/roadmap.md)
- [Development and Staging](./docs/development-staging.md)
- [Feature Ownership Plan](./docs/phan-cong-feature-24-weeks.md)

## Current Gaps

- Focus/Pomodoro sessions are not persisted yet.
- Teacher/admin workflows are not implemented yet.
- Some seed/UI strings still need encoding cleanup.
- Docker Compose does not start the backend yet.
