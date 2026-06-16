# Study Reminder Notifications

Last reviewed from source: 2026-06-16.

## Goal

Study reminders currently support three user-visible notification surfaces:

- Browser system notifications through Web Push, VAPID and `pywebpush`
- Reminder emails through SMTP
- In-web popup hints from recent delivered notification events

All scheduled reminders are stored in PostgreSQL. The notification worker is started automatically inside FastAPI when `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`, so local development only needs backend and frontend terminals. No Firebase Cloud Messaging, OneSignal, Redis, or Celery is required.

## Runtime flow

```mermaid
sequenceDiagram
  participant Browser
  participant SW as Service Worker
  participant API as FastAPI
  participant DB as PostgreSQL
  participant Worker as notification worker
  participant Push as Browser Push Service
  participant SMTP as SMTP provider

  Browser->>Browser: User clicks enable notifications
  Browser->>SW: Register /sw.js
  Browser->>Browser: Request Notification permission
  Browser->>API: POST /notifications/subscriptions
  API->>DB: Upsert web_push_subscriptions
  Browser->>API: POST /notifications/reminders
  API->>DB: Store study_reminders.next_run_at
  Worker->>DB: Claim due reminders
  Worker->>DB: Insert notification_outbox
  Worker->>DB: Claim pending outbox
  Worker->>Push: pywebpush send with VAPID
  Worker->>SMTP: send reminder email when enabled
  Worker->>DB: record notification_deliveries and notification_email_deliveries
  Push->>SW: push event
  SW->>Browser: showNotification()
  Browser->>API: GET /notifications/recent
  API->>DB: read recent sent/partial outbox events
  Browser->>Browser: show in-web popup hint
  Browser->>SW: notificationclick
  SW->>Browser: /buddy-room?mode=focus&source=study_reminder&reminderId=<id>
```

## Environment

Use one root `.env` file. Backend settings load it through an absolute repo-root path, and Vite reads it through `frontend/vite.config.ts` `envDir`.

Required public frontend keys:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_ENABLE_WEB_PUSH=true
VITE_ENABLE_NOTIFICATION_TEST=true
VITE_WEB_PUSH_PUBLIC_KEY=
```

Required backend keys:

```env
WEB_PUSH_ENABLED=true
WEB_PUSH_VAPID_PUBLIC_KEY=
WEB_PUSH_VAPID_PRIVATE_KEY=
WEB_PUSH_VAPID_SUBJECT=mailto:team@example.com
NOTIFICATION_WORKER_POLL_SECONDS=10
NOTIFICATION_WORKER_BATCH_SIZE=50
NOTIFICATION_WORKER_EMBEDDED_ENABLED=true
NOTIFICATION_MAX_ATTEMPTS=5
NOTIFICATION_MAX_LATENESS_SECONDS=1800
ENABLE_NOTIFICATION_TEST_ENDPOINT=false
```

`VITE_WEB_PUSH_PUBLIC_KEY` and `WEB_PUSH_VAPID_PUBLIC_KEY` should contain the same public VAPID key. Never expose or commit `WEB_PUSH_VAPID_PRIVATE_KEY`.

Optional email reminder keys:

```env
EMAIL_NOTIFICATIONS_ENABLED=false
FRONTEND_BASE_URL=http://localhost:5173
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=Study Buddy
SMTP_USE_TLS=true
SMTP_USE_SSL=false
SMTP_TIMEOUT_SECONDS=10
```

When `EMAIL_NOTIFICATIONS_ENABLED=true`, the notification worker sends a reminder email to the learner email stored in `profiles.email`. SMTP failures are recorded in `notification_email_deliveries`; transient failures retry through the same outbox row.

Generate VAPID keys:

```powershell
python -m backend.notifications.generate_vapid_keys
```

## Database

Migrations:

```text
backend/database/migrations/003_web_push_study_reminders.sql
backend/database/migrations/004_notification_email_deliveries.sql
```

Tables:

| Table | Purpose |
| --- | --- |
| `web_push_subscriptions` | one browser installation subscription per user |
| `study_reminders` | user-selected reminder time, days, timezone, next run |
| `notification_outbox` | idempotent scheduled notification events |
| `notification_deliveries` | per-subscription delivery status and error history |
| `notification_email_deliveries` | per-user email delivery status and error history |

Outbox `event_type` is constrained to `DAILY_STUDY_REMINDER`.

## API

All endpoints require auth and are exposed at both root and `/api/v1`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/notifications/subscriptions` | Register or refresh current browser subscription |
| `GET` | `/notifications/subscriptions` | List current user's subscriptions with masked endpoints |
| `DELETE` | `/notifications/subscriptions/current` | Disable the current browser installation subscription |
| `GET` | `/notifications/reminders` | List study reminders |
| `POST` | `/notifications/reminders` | Create a study reminder |
| `PATCH` | `/notifications/reminders/{reminder_id}` | Update time, days, timezone, or enabled state |
| `DELETE` | `/notifications/reminders/{reminder_id}` | Disable a reminder and cancel pending events |
| `GET` | `/notifications/recent` | Return recent delivered reminder payloads for in-web popup hints |
| `POST` | `/notifications/test` | Enqueue a test notification when enabled |

`/notifications/test` returns 404 unless `ENABLE_NOTIFICATION_TEST_ENDPOINT=true`. Keep it false in production unless doing a controlled smoke test.

## Worker

Run locally with the backend process:

```powershell
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

`NOTIFICATION_WORKER_EMBEDDED_ENABLED=true` starts the worker inside the FastAPI process. This is the default local workflow:

```powershell
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
npm run dev
```

To run the worker separately, set `NOTIFICATION_WORKER_EMBEDDED_ENABLED=false` and start:

```powershell
python -m backend.notifications.worker
```

The worker:

- polls every `NOTIFICATION_WORKER_POLL_SECONDS`
- calculates due reminders from user timezone and local reminder time
- inserts idempotent `DAILY_STUDY_REMINDER` outbox events
- claims pending outbox rows in batches
- sends with `pywebpush`
- sends reminder email through SMTP when enabled
- exposes recent sent/partial events to the frontend through `/notifications/recent`
- marks expired reminders as skipped after `NOTIFICATION_MAX_LATENESS_SECONDS`
- retries transient push/email failures with bounded backoff
- disables subscriptions on permanent 404/410 push responses

For local development, the worker runs embedded in the FastAPI backend process. For production, a separate worker service can still use the same backend image if `NOTIFICATION_WORKER_EMBEDDED_ENABLED=false` on the API container.

## Frontend behavior

Notification UI lives in Buddy Room:

```text
frontend/src/features/notifications/
frontend/src/pages/BuddyRoomPage.tsx
```

The app only calls `Notification.requestPermission()` after a user click. If permission is already granted, it refreshes the subscription on mount for authenticated users. Guest sessions do not call notification APIs.

The reminder time picker in `StudyReminderSettings` stores time as `HH:MM`. The UI uses a custom wheel picker with temporary draft state, keyboard support, cancel/confirm actions, and responsive desktop/mobile presentation. It does not change the backend API or stored data shape.

The notification click target is:

```text
/buddy-room?mode=focus&source=study_reminder&reminderId=<id>
```

Buddy Room reads that query and shows the Focus Mode entry state. This is intentionally a bridge until a persisted Focus/Pomodoro module exists.

When the app is open, `StudyReminderSettings` also schedules a short foreground fallback for reminders whose next run is within the next hour. In addition, `InAppNotification` polls `/notifications/recent` and shows an in-web popup when the backend worker has delivered a recent reminder.

## Why not Firebase

This app only needs direct browser Web Push for authenticated users and a simple scheduled reminder outbox. Standard Web Push keeps the dependency surface small, avoids vendor lock-in, and lets the backend own subscription cleanup, retries, and delivery audit records. Firebase/FCM would add extra SDKs, service worker coupling, and token handling that are not needed for the current Study Buddy reminder scope.

## Manual test checklist

- [ ] Put matching public/private VAPID keys in root `.env`.
- [ ] Set `WEB_PUSH_ENABLED=true`.
- [ ] For local API smoke testing only, set `ENABLE_NOTIFICATION_TEST_ENDPOINT=true` and `VITE_ENABLE_NOTIFICATION_TEST=true`.
- [ ] Run migrations through `004_notification_email_deliveries.sql`.
- [ ] Start backend. The embedded worker starts with FastAPI when `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`.
- [ ] Start frontend.
- [ ] Log in with a real account, not guest mode.
- [ ] Open `/buddy-room`.
- [ ] Click enable study reminders and accept browser permission.
- [ ] Create a reminder for the current weekday.
- [ ] Wait for the scheduled time.
- [ ] Click the notification and confirm the app opens `/buddy-room?mode=focus&source=study_reminder&reminderId=<id>`.
- [ ] If email is enabled, confirm a row appears in `notification_email_deliveries` and the learner receives an email.
- [ ] If the app is open, confirm the in-web popup appears from `/notifications/recent`.

## Security notes

- Store only masked endpoints in API responses.
- Store raw push endpoints and keys only server-side.
- Validate notification click URLs to the current origin in the service worker.
- Keep the test endpoint disabled by default.
- Do not commit `.env`, VAPID private keys, DB URLs, service role keys, or JWT secrets.

## Limitations

- Browser push requires a secure context: HTTPS in production, or localhost during local development.
- iOS support depends on browser/PWA behavior and may require installing the app.
- There is no persisted Focus session table yet.
- The worker is a simple process loop; run one or more instances under Docker/systemd depending on deployment needs.
