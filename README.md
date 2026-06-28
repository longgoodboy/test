# Buddy Study 

Buddy Study is a full-stack learning companion app. It helps learners build a daily study habit through Buddy 2D/3D, quizzes, missions, progress tracking, rewards, a Buddy Room and a lightweight newsfeed learning layer.

## Current Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS
- Backend: FastAPI, Uvicorn, JWT auth
- Data: PostgreSQL/Supabase through `SUPABASE_DB_URL`
- Optional fallback: Supabase REST or in-memory demo state
- 2D/3D: Live2D assets, Three.js, React Three Fiber, VRM, VRMA/FBX animations
- Notifications: Web Push/VAPID, embedded worker, optional SMTP email reminders
- DevOps: Docker, Docker Compose, GitHub Actions, Vercel/VPS deployment docs

## Current Features

- Email/password register and login with backend JWT
- Email verification with 6-digit OTP before issuing JWT tokens
- Protected app routes and local auth session handling
- Dashboard with stats, quests, active Buddy and suggestions
- Buddy selection and Buddy Room
- Buddy 3D model/background selection
- Legacy quiz and generated dictionary quiz
- Missions, achievements, rewards and progress tracking
- RSS/newsfeed endpoint with host allowlist, timeout and cache
- Study reminders stored in PostgreSQL
- Browser Web Push reminders through service worker notifications
- Optional reminder emails through SMTP
- In-web reminder popup from backend-delivered notification events
- Multi-language support (i18n) for English and Vietnamese with dynamic settings toggling
- Voice Buddy speech features: text-to-speech integration in quizzes and voice controls
- Adaptive learning with Elo-based user proficiency tracking (vocabulary, grammar, reading skills)
- Placement test with randomized question selection to establish initial CEFR level
- Interactive Buddy 3D touch reactions (head, arms, legs clicks triggering animations/feedback)
- Enhanced streak system with goal setting, streak freezes controls, and daily login rewards

## Project Structure

```text
backend/                         FastAPI backend
  main.py                        app entrypoint and router registration
  core/                          config, JWT/security, response/error helpers
  database/                      connection, store, migrations, seed/import scripts
  auth/, users/, dashboard/
  missions/, newsfeed/, quizzes/
  progress/, buddies/, buddy_voice/, proficiency/
  achievements/, rewards/
  notifications/                  study reminders, Web Push, email, worker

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
docker-compose.backend.yml       backend API + nginx compose
docker-compose.backend.prod.yml  backend production compose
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

Create `.env` at repo root for backend and Vite frontend settings.

Important backend variables:

- `SUPABASE_DB_URL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET`
- `CORS_ORIGINS`
- `NEWSFEED_ALLOWED_HOSTS`
- `WEB_PUSH_ENABLED`
- `WEB_PUSH_VAPID_PUBLIC_KEY`
- `WEB_PUSH_VAPID_PRIVATE_KEY`
- `WEB_PUSH_VAPID_SUBJECT`
- `NOTIFICATION_WORKER_EMBEDDED_ENABLED`
- `EMAIL_NOTIFICATIONS_ENABLED`
- `SMTP_HOST`
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_FROM_EMAIL`

By default, do not create `frontend/.env`; Vite reads from the repo-root `.env` through `frontend/vite.config.ts`. Only create `frontend/.env` for an intentional local override.

Important frontend variables:

- `VITE_API_BASE_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_ENABLE_WEB_PUSH`
- `VITE_WEB_PUSH_PUBLIC_KEY`

Do not commit real secrets.

## Database

Apply migrations in filename order. Current migration files:

```text
backend/database/migrations/000_reset_app_schema.sql
backend/database/migrations/001_initial_schema.sql
backend/database/migrations/002_dictionary_generated_quizzes.sql
backend/database/migrations/003_buddy_gamification.sql
backend/database/migrations/003_web_push_study_reminders.sql
backend/database/migrations/004_notification_email_deliveries.sql
backend/database/migrations/004_shop_unlocks_reset.sql
backend/database/migrations/005_email_verification_otps.sql
backend/database/migrations/005_study_reminders_language.sql
backend/database/migrations/006_reset_buddy_progress_and_streaks.sql
backend/database/migrations/007_streak_daily_login_rewards.sql
backend/database/migrations/007_user_notifications.sql
backend/database/migrations/008_proficiency_tracking.sql
backend/database/migrations/008_streak_controls.sql
backend/database/migrations/009_streak_freeze_pricing.sql
```

Do not run `000_reset_app_schema.sql` against data you want to keep.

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

Frontend compose builds and serves the frontend:

```powershell
docker compose up --build
```

Docker frontend URL:

```text
http://localhost:8080
```

Backend compose runs FastAPI behind nginx:

```powershell
docker compose -f docker-compose.backend.yml up --build
```

For local development, the simplest workflow is still two terminals: one backend Uvicorn process and one Vite frontend process. The notification worker starts with FastAPI when `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`.

## Docs

There is only one README in the project root. Detailed docs live in `docs/`:

- [Architecture](./docs/architecture.md)
- [Database](./docs/database.md)
- [Setup and Run](./docs/setup-and-run.md)
- [Notifications](./docs/notifications.md)

## Virtual Tutor Avatar Notice

This project uses a demo Live2D avatar asset from Open-LLM-VTuber for MVP/lab purposes.

Open-LLM-VTuber source code is licensed separately from the Live2D sample models. The Live2D sample models/assets are licensed under Live2D Inc.'s Free Material License Agreement and Terms of Use for Live2D Cubism Sample Data.

If this project is used publicly or commercially, please verify the license terms for the specific model and keep the required copyright notices.

## Current Gaps

- Focus/Pomodoro sessions are not persisted yet.
- Teacher/admin workflows are not implemented yet.
- Some seed/UI strings still need encoding cleanup.
- Production deployment still needs environment-specific secrets and verification.
