# Notifications

Study Learn supports study reminders through:

- In-app UI reminder popup.
- Browser Web Push via `frontend/public/sw.js`.
- Optional SMTP email reminder.

The backend stores reminder schedules and uses a notification outbox so delivery can be retried and audited.

## Components

| Layer | Files |
| --- | --- |
| Reminder UI | `frontend/src/features/notifications/StudyReminderSettings.tsx` |
| Permission UI | `frontend/src/features/notifications/NotificationPermissionCard.tsx` |
| In-app popup | `frontend/src/features/notifications/InAppNotification.tsx` |
| Push helper | `frontend/src/features/notifications/webPushService.ts` |
| Service worker | `frontend/public/sw.js` |
| API router | `backend/notifications/router.py` |
| Service logic | `backend/notifications/service.py` |
| Repository | `backend/notifications/repository.py` |
| Scheduler | `backend/notifications/scheduler.py` |
| Worker | `backend/notifications/worker.py` |
| Web Push client | `backend/notifications/web_push_client.py` |
| Email client | `backend/notifications/email_client.py` |

## API Endpoints

Registered at both `/notifications/*` and `/api/v1/notifications/*`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/notifications/subscriptions` | Register current browser push subscription. |
| `GET` | `/notifications/subscriptions` | List user subscriptions. |
| `DELETE` | `/notifications/subscriptions/current` | Deactivate current installation subscription. |
| `GET` | `/notifications/reminders` | List study reminders. |
| `POST` | `/notifications/reminders` | Create study reminder. |
| `PATCH` | `/notifications/reminders/{id}` | Update study reminder. |
| `DELETE` | `/notifications/reminders/{id}` | Delete study reminder. |
| `GET` | `/notifications/recent` | List recent user-visible notifications. |
| `POST` | `/notifications/test` | Enqueue test notification when enabled. |

## Data Flow

```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant API as Notifications API
  participant DB as PostgreSQL
  participant W as Worker
  participant P as Web Push
  participant M as SMTP

  U->>F: Saves reminder time and days
  F->>API: POST /notifications/reminders
  API->>DB: Insert/update study_reminders
  W->>DB: Poll due reminders
  W->>DB: Enqueue and claim notification_outbox
  W->>P: Send Web Push if subscriptions exist
  W->>M: Send email if enabled
  W->>DB: Record delivery status
  P-->>F: Service worker shows browser notification
  M-->>U: Email arrives in inbox
```

## Worker Behavior

The embedded worker starts during FastAPI lifespan when:

```text
NOTIFICATION_WORKER_EMBEDDED_ENABLED=true
```

The worker:

1. Polls every `NOTIFICATION_WORKER_POLL_SECONDS`.
2. Finds due `study_reminders`.
3. Enqueues jobs in `notification_outbox`.
4. Claims due outbox jobs.
5. Sends Web Push and/or email.
6. Records status in `notification_deliveries` and `notification_email_deliveries`.
7. Retries transient failures using backoff.

Worker status is exposed in:

```text
GET /health
```

Important fields:

```json
{
  "embeddedNotificationWorkerEnabled": true,
  "embeddedNotificationWorkerAlive": true,
  "notificationWorker": {
    "worker_id": "embedded-notification-worker",
    "last_poll_at": "...",
    "last_success_at": "...",
    "last_error_at": null,
    "last_error_type": null,
    "last_counts": {}
  }
}
```

## Web Push Configuration

Required variables:

```text
WEB_PUSH_ENABLED=true
WEB_PUSH_VAPID_PUBLIC_KEY=
WEB_PUSH_VAPID_PRIVATE_KEY=
WEB_PUSH_VAPID_SUBJECT=mailto:team@example.com
VITE_ENABLE_WEB_PUSH=true
VITE_WEB_PUSH_PUBLIC_KEY=
```

The frontend public key must match the backend VAPID key pair.

## Email Configuration

Required variables:

```text
EMAIL_NOTIFICATIONS_ENABLED=true
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=Study Buddy
SMTP_USE_TLS=true
SMTP_USE_SSL=false
```

If email is disabled, the worker can still deliver Web Push.

## Troubleshooting

If the web popup appears but email does not:

1. Check `/health` and confirm `embeddedNotificationWorkerAlive` is true.
2. Confirm `EMAIL_NOTIFICATIONS_ENABLED=true`.
3. Confirm SMTP credentials are valid.
4. Check `notification_outbox` for due jobs and final status.
5. Check `notification_email_deliveries` for `sent`, `skipped`, `transient_failure`, or `permanent_failure`.
6. Restart backend after changing `.env` because settings are loaded at process start.

If browser notification does not appear:

1. Confirm browser notification permission is granted.
2. Confirm service worker registration works.
3. Confirm a row exists in `web_push_subscriptions`.
4. Confirm VAPID public/private keys are configured and matching.
5. Check `notification_deliveries` for Web Push errors.
