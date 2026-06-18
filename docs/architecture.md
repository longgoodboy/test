# Architecture

Study Learn is a full-stack learning companion app. The product combines a React/Vite frontend, a FastAPI backend, PostgreSQL/Supabase persistence, Buddy 2D/3D experiences, quizzes, missions, rewards, progress tracking, newsfeed, and study reminders.

## High-Level Components

```mermaid
flowchart LR
  User[User Browser] --> React[React + Vite Frontend]
  React --> Router[React Router Protected Routes]
  React --> ApiClient[apiClient.ts]
  React --> Assets[Static Buddy Assets]

  ApiClient --> FastAPI[FastAPI Backend]
  FastAPI --> Auth[Auth / Users]
  FastAPI --> Learning[Dashboard / Quizzes / Missions / Progress]
  FastAPI --> Buddy[Buddy / Rewards / Achievements]
  FastAPI --> Notifications[Notifications API]

  Auth --> Store[AppStore Data Facade]
  Learning --> Store
  Buddy --> Store
  Notifications --> NotificationRepo[Notification Repository]

  Store --> Postgres[(PostgreSQL / Supabase DB)]
  Store --> SupabaseRest[Supabase REST Fallback]
  Store --> Memory[In-Memory Demo Fallback]
  NotificationRepo --> Postgres

  Worker[Embedded Notification Worker] --> NotificationRepo
  Worker --> WebPush[Browser Push Service]
  Worker --> SMTP[SMTP Email Provider]
  WebPush --> ServiceWorker[frontend/public/sw.js]
  ServiceWorker --> User
  SMTP --> EmailInbox[User Email Inbox]
```

## Frontend

Root: `frontend/`

Main entry points:

- `frontend/src/main.tsx`
- `frontend/src/app/App.tsx`
- `frontend/src/layouts/AppLayout.tsx`
- `frontend/src/services/apiClient.ts`

Main route map:

| Route | Page |
| --- | --- |
| `/auth` | `AuthPage` |
| `/verify-email` | `VerifyEmailPage` |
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

Protected routes are wrapped by `ProtectedApp`. Signed-out users are redirected to `/auth`, and the original target path is preserved.

`apiClient.ts`:

- Uses `VITE_API_BASE_URL`, defaulting to `http://localhost:8000`.
- Adds `Authorization: Bearer <token>` from localStorage.
- Unwraps backend responses shaped as `{ success, data }`.
- Dispatches `study-learn:unauthorized` on HTTP 401.

Important frontend areas:

| Area | Files |
| --- | --- |
| Auth | `frontend/src/auth/`, `frontend/src/pages/AuthPage.tsx` |
| Buddy room | `frontend/src/pages/BuddyRoomPage.tsx`, `frontend/src/components/buddy/` |
| Buddy 3D | `frontend/src/pages/Buddy3DPage.tsx`, VRM utilities |
| Notifications | `frontend/src/features/notifications/`, `frontend/public/sw.js` |
| API wrappers | `frontend/src/services/*Api.ts` |
| Static assets | `frontend/public/buddies/`, `frontend/public/models/`, `frontend/public/vrm-models/`, `frontend/public/animations/`, `frontend/public/backgrounds/` |

## Backend

Root: `backend/`

Main entry points:

- `main.py`
- `backend/main.py`
- `backend/core/config.py`
- `backend/core/security.py`
- `backend/core/errors.py`

`backend/main.py` creates the FastAPI app, installs CORS and error handlers, starts the embedded notification worker during lifespan, and registers routers both at root paths and `/api/v1`.

Backend routers:

| Router | Responsibility |
| --- | --- |
| `auth` | register, login, current user, logout response, email verification flow |
| `users` | user profile and stats |
| `dashboard` | dashboard aggregate payload |
| `missions` | mission list, complete, claim |
| `newsfeed` | allowlisted RSS/newsfeed proxy with cache |
| `quizzes` | legacy quiz and generated dictionary quiz |
| `progress` | progress summary and activity |
| `buddies` | Buddy list, active Buddy, 3D model/background settings |
| `achievements` | achievement list and claim |
| `rewards` | reward catalog |
| `notifications` | push subscriptions, reminders, recent notifications, test enqueue |

Successful responses use `backend/core/errors.py::ok`:

```json
{
  "success": true,
  "data": {}
}
```

## Data Layer

The central data facade is `backend/database/store.py::AppStore`.

Provider priority:

1. PostgreSQL through `SUPABASE_DB_URL`.
2. Supabase REST if `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
3. In-memory demo state when neither provider is configured.

Production-like persistence should use PostgreSQL/Supabase DB.

## Runtime Request Flow

```mermaid
sequenceDiagram
  participant U as User
  participant F as React Frontend
  participant C as apiClient.ts
  participant A as FastAPI Router
  participant S as Domain Service
  participant D as AppStore / Repository
  participant P as PostgreSQL

  U->>F: Clicks page action
  F->>C: Calls feature API wrapper
  C->>A: HTTP request with JWT
  A->>S: Validates schema and user
  S->>D: Reads or writes domain data
  D->>P: SQL query / transaction
  P-->>D: Rows
  D-->>S: Domain payload
  S-->>A: Response data
  A-->>C: { success, data }
  C-->>F: Unwrapped data
  F-->>U: Updated UI
```

## Deployment Shape

Common local development uses two processes:

- FastAPI backend on `http://localhost:8000`
- Vite frontend on `http://localhost:5173`

Docker files exist for frontend and backend deployment:

- `Dockerfile`
- `Dockerfile.backend`
- `docker-compose.yml`
- `docker-compose.backend.yml`
- `docker-compose.backend.prod.yml`
- `deploy/nginx/backend.conf`

## Known Gaps

- Focus/Pomodoro sessions are not fully persisted yet.
- Teacher/admin workflows are not implemented.
- Some older seed/UI strings may still need encoding cleanup.
- Production deployment still requires environment-specific secrets and verification.
