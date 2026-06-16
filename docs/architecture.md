# Study Learn Architecture

Last reviewed from source: 2026-06-16.

## Current shape

Study Learn is now a full-stack learning companion app, not only a frontend prototype. The current app combines:

- React 19 + Vite frontend in `frontend/`
- FastAPI backend in `backend/`
- PostgreSQL/Supabase persistence through `SUPABASE_DB_URL`
- Web Push study reminders through VAPID + `pywebpush`
- Email study reminders through SMTP when enabled
- Embedded notification worker started by FastAPI during local development
- Optional Supabase REST fallback through `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- Local in-memory fallback when no database provider is configured
- 2D Buddy assets, Live2D assets, VRM/VRMA 3D models, room backgrounds, quiz, missions, progress, rewards and newsfeed

## Runtime flow

```mermaid
flowchart LR
  Browser[React Vite app] --> Axios[apiClient.ts]
  Axios --> API[FastAPI backend]
  API --> Store[backend.database.store.AppStore]
  API --> Notifications[notifications API]
  Worker[embedded notification worker] --> Notifications
  Worker --> Push[Browser Push Service]
  Worker --> SMTP[SMTP email provider]
  Push --> Browser
  SMTP --> LearnerEmail[Learner email inbox]
  Store --> PG[(PostgreSQL/Supabase DB)]
  Notifications --> PG
  Store --> REST[Supabase REST fallback]
  Store --> Memory[In-memory fallback]
  Browser --> Assets[public assets: buddies, backgrounds, VRM, VRMA, Live2D]
```

## Frontend

Source root: `frontend/src`.

Main route tree is defined in `frontend/src/app/App.tsx`.

Current protected routes:

| Route | Page |
| --- | --- |
| `/dashboard` | `DashboardPage` |
| `/buddies` | `BuddySelectionPage` |
| `/buddy-room` | `BuddyRoomPage` |
| `/quiz` | `QuizPage` |
| `/quiz-result` | `QuizResultPage` |
| `/missions` | `MissionsPage` |
| `/progress` | `ProgressPage` |
| `/profile` | `ProfilePage` |
| `/achievements` | `RewardsPage` |
| `/buddy-3d` | `Buddy3DPage` |

Authentication UI is at `/auth`. `ProtectedApp` redirects signed-out users to `/auth` and preserves the requested target path, including notification deep links such as `/buddy-room?mode=focus&source=study_reminder&reminderId=<id>`.

API calls go through `frontend/src/services/apiClient.ts`. The client:

- reads `VITE_API_BASE_URL`, defaulting to `http://localhost:8000`
- attaches `Authorization: Bearer <token>` from localStorage
- unwraps backend responses shaped as `{ success, data }`
- dispatches a browser event on HTTP 401 so auth state can sign out

Feature API wrappers live in `frontend/src/services/*Api.ts`.
Notification-specific browser helpers live in `frontend/src/features/notifications/`. The service worker is `frontend/public/sw.js`, and the PWA manifest is `frontend/public/manifest.webmanifest`.

## Backend

Source root: `backend/`.

`backend/main.py` creates the FastAPI app, installs CORS and error handlers, and includes every router twice:

- root path, for example `/dashboard`
- versioned path, for example `/api/v1/dashboard`

Current router modules:

| Module | Responsibility |
| --- | --- |
| `auth` | register, login, current user, logout response |
| `users` | user stats and profile update |
| `dashboard` | dashboard aggregate payload |
| `missions` | list, complete and claim missions |
| `newsfeed` | RSS/newsfeed proxy with host allowlist and cache |
| `quizzes` | legacy quiz list/detail/submit and generated dictionary quiz |
| `progress` | progress summary and activity |
| `buddies` | buddy list/active buddy and Buddy 3D settings |
| `achievements` | list and claim achievements |
| `rewards` | reward list |
| `notifications` | Web Push subscriptions, study reminders, recent delivered notifications, test enqueue |

All normal successful responses use `backend/core/errors.py::ok`, which returns:

```json
{
  "success": true,
  "data": {}
}
```

## Data layer

The central data facade is `backend/database/store.py::AppStore`.

Data provider priority:

1. PostgreSQL through `SUPABASE_DB_URL`
2. Supabase REST if `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set
3. In-memory demo state

This means the app can boot without DB env vars, but real persistence requires PostgreSQL/Supabase.

Migrations live in `backend/database/migrations/`.

Current core tables include:

- `profiles`
- `user_stats`
- `buddies`
- `user_buddies`
- `companion_models`
- `room_backgrounds`
- `user_companion_settings`
- `missions`
- `user_missions`
- `quizzes`
- `quiz_questions`
- `quiz_options`
- `quiz_attempts`
- `quiz_attempt_answers`
- `dictionary_words`
- `quiz_sessions`
- `quiz_session_questions`
- `quiz_session_options`
- `achievements`
- `user_achievements`
- `web_push_subscriptions`
- `study_reminders`
- `notification_outbox`
- `notification_deliveries`
- `notification_email_deliveries`

Notification implementation and operations are documented in `docs/web-push-study-reminders.md`.

## Assets

Important frontend asset folders:

| Folder | Usage |
| --- | --- |
| `frontend/public/buddies/` | 2D buddy portraits and Live2D model folders |
| `frontend/public/2d_backgrounds/` | 2D room backgrounds |
| `frontend/public/backgrounds/` | Buddy 3D room backgrounds |
| `frontend/public/vrm-models/` | VRM character models |
| `frontend/public/animations/` | VRMA/FBX animation files |
| `frontend/public/props/` | 3D props such as rasenshuriken |

## Current risks

- Several seed strings are mojibake in source, so UI copy may render incorrectly until seed data is cleaned.
- Some Buddy hooks still use localStorage and mock data as fallback. This is useful for resilience but should be tracked when moving to fully persistent Buddy state.
- Docker Compose frontend files build the frontend. Backend starts an embedded notification worker by default; backend compose files may still run a separate worker when configured for that deployment shape.
- Generated quiz depends on `dictionary_words`; if dictionary is empty, generated quiz cannot work as intended.
