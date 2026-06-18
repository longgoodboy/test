# Setup and Run

## Requirements

- Python 3.11+
- Node.js 20+
- PostgreSQL/Supabase database for persistent data
- SMTP credentials if email reminders are enabled
- VAPID keys if Web Push reminders are enabled

## Install Dependencies

From repository root:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
npm install --prefix frontend
```

## Environment

Create `.env` in the repository root. The backend reads this file through `backend/core/config.py`. The frontend Vite config also reads the root `.env`.

Important backend variables:

```text
SUPABASE_DB_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
NEWSFEED_ALLOWED_HOSTS=feeds.bbci.co.uk,feeds.npr.org

WEB_PUSH_ENABLED=false
WEB_PUSH_VAPID_PUBLIC_KEY=
WEB_PUSH_VAPID_PRIVATE_KEY=
WEB_PUSH_VAPID_SUBJECT=mailto:team@example.com
NOTIFICATION_WORKER_EMBEDDED_ENABLED=true

EMAIL_NOTIFICATIONS_ENABLED=false
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=Study Buddy

FRONTEND_BASE_URL=http://localhost:5173
```

Important frontend variables:

```text
VITE_API_BASE_URL=http://localhost:8000
VITE_ENABLE_WEB_PUSH=true
VITE_WEB_PUSH_PUBLIC_KEY=
```

Do not commit real secrets.

## Run Backend

```powershell
.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

URLs:

```text
Backend: http://localhost:8000
Swagger: http://localhost:8000/docs
Health:  http://localhost:8000/health
```

## Run Frontend

```powershell
npm run dev --prefix frontend
```

URL:

```text
Frontend: http://localhost:5173
```

## Build Frontend

```powershell
npm run build --prefix frontend
```

The build script runs TypeScript first, then Vite:

```text
tsc --noEmit && vite build
```

## Test Backend

Run all tests:

```powershell
.\venv\Scripts\python.exe -m pytest
```

Run notification tests only:

```powershell
.\venv\Scripts\python.exe -m pytest tests\test_notifications_web_push.py
```

## Docker

Frontend-only compose:

```powershell
docker compose up --build
```

Backend compose:

```powershell
docker compose -f docker-compose.backend.yml up --build
```

Production backend compose:

```powershell
docker compose -f docker-compose.backend.prod.yml up --build
```

## Health Check

`GET /health` returns backend status, Web Push configuration, notification test endpoint flag, and embedded notification worker status.

Expected shape:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "webPushEnabled": true,
    "webPushConfigured": true,
    "embeddedNotificationWorkerEnabled": true,
    "embeddedNotificationWorkerAlive": true,
    "notificationWorker": {}
  }
}
```
