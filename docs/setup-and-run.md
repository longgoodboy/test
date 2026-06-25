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
BACKEND_PUBLIC_URL=http://localhost:8000

BUDDY_VOICE_ENABLED=false
BUDDY_VOICE_BASE_URL=http://127.0.0.1:9880
BUDDY_VOICE_TIMEOUT_SECONDS=180
BUDDY_VOICE_CACHE_DIR=.cache/buddy_voice
BUDDY_VOICE_OUTPUT_FORMAT=wav
BUDDY_VOICE_TEXT_LANG=vi
BUDDY_VOICE_PROMPT_LANG=vi
BUDDY_VOICE_SPEED_FACTOR=1.0
BUDDY_VOICE_FEMALE_REF_AUDIO_PATH=
BUDDY_VOICE_FEMALE_PROMPT_TEXT=
BUDDY_VOICE_MALE_REF_AUDIO_PATH=
BUDDY_VOICE_MALE_PROMPT_TEXT=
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
Voice status: http://localhost:8000/buddy-voice/status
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

Backend compose also starts MinIO for uploaded avatars and future asset files.

- S3 endpoint inside Docker: `minio:9000`
- Local public URL: `http://localhost:9000`
- MinIO console: `http://localhost:9001`
- Default local bucket: `buddy-study-assets`

Production backend compose:

```powershell
docker compose -f docker-compose.backend.prod.yml up --build
```

## GPT-SoVITS Buddy Voice

BuddyRoom uses GPT-SoVITS as a separate TTS service. The backend calls `/tts`, caches the generated audio, then returns an `audioUrl` for the frontend to play.

Local setup:

1. Start GPT-SoVITS and expose its API at `http://127.0.0.1:9880`.
2. Prepare two Vietnamese reference clips and prompt texts:
   - `buddy_female`
   - `buddy_male`
3. Fill the `BUDDY_VOICE_*` variables in the root `.env`.

Runtime flow:

- `POST /buddy-voice/synthesize` sends text to GPT-SoVITS
- audio files are cached in `.cache/buddy_voice`
- BuddyRoom receives `audioUrl`
- frontend stops current audio before playing the next line

Deploy note:

The deployed backend still needs access to a running GPT-SoVITS service and valid reference audio paths inside that environment.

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
