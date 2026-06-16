# Setup and Run

Tai lieu nay mo ta cach setup va chay project Buddy Study hien tai theo source trong repo.

Last reviewed from source: 2026-06-16.

## A. Project structure

```txt
C2-App-010/
+-- backend/                         # FastAPI backend
|   +-- main.py                       # create_app(), include routers
|   +-- core/                         # config, security, error handler
|   +-- database/                     # connection, store, seed/import, migrations
|   +-- auth/, users/, dashboard/
|   +-- missions/, quizzes/, progress/
|   +-- buddies/, achievements/, rewards/
|   +-- notifications/                # Web Push reminders and worker
|   +-- dev/perf_api_smoke.py         # benchmark API smoke test
+-- frontend/                        # React + Vite frontend
|   +-- package.json
|   +-- src/
|   +-- public/
+-- docs/
+-- main.py                          # uvicorn entrypoint: imports backend.main:app
+-- requirements.txt                 # Python dependencies
+-- Dockerfile                       # Frontend production Docker build
+-- Dockerfile.backend               # Backend FastAPI Docker build
+-- docker-compose.yml               # Frontend nginx container
+-- docker-compose.development.yml   # Frontend staging Docker build
+-- docker-compose.backend.yml       # Backend + Nginx cho VPS/Cloudflare Tunnel
```

DevOps checklist cho huong Vercel + VPS + Cloudflare + Nginx nam tai:

```txt
docs/devops-hybrid-checklist.md
```

## B. Prerequisites

| Tool | Version / note |
|---|---|
| Git | Can de clone/pull source |
| Python | Can Python 3.10+ vi code dung type hint `str | None`; venv hien tai trong may dang chay duoc voi Python moi hon |
| pip + venv | Dung de cai `requirements.txt` |
| Node.js | Node 22 recommended theo `Dockerfile`; frontend dung Vite 6/React 19 |
| npm | Repo co `package-lock.json`, nen uu tien `npm install` hoac `npm ci` |
| Supabase/PostgreSQL | Backend dung PostgreSQL tren Supabase qua `SUPABASE_DB_URL` |
| Browser | Chrome/Edge de chay frontend local |

## C. Environment variables

### Root `.env`

Tao file `.env` o root project. Khong commit file `.env`.

| Variable | Required | Example | Description |
|---|---|---|---|
| `SUPABASE_PROJECT_REF` | optional | `your-project-ref` | Project ref Supabase, dung de tham chieu/manual |
| `SUPABASE_URL` | optional khi dung DB URL | `https://your-project-ref.supabase.co` | Supabase project URL, can neu dung Supabase REST fallback |
| `SUPABASE_DB_URL` | yes | `postgresql://postgres.your-project-ref:your-url-encoded-password@aws-1-your-region.pooler.supabase.com:6543/postgres` | PostgreSQL connection string. Backend uu tien bien nay |
| `SUPABASE_SERVICE_ROLE_KEY` | optional | `your-service-role-key-here` | Chi can cho Supabase REST fallback/seed theo REST; day la secret |
| `JWT_SECRET` | yes | `replace-with-at-least-32-random-characters` | Secret ky JWT backend |
| `JWT_ALGORITHM` | optional | `HS256` | JWT algorithm, mac dinh `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | optional | `10080` | Han token, mac dinh 7 ngay |
| `CORS_ORIGINS` | optional | `http://localhost:5173,http://localhost:3000` | Frontend origins duoc phep goi API |
| `AI_LOG_SERVER` | no | empty | Optional logging hook |
| `AI_LOG_API_KEY` | no | empty | Optional logging secret |
| `AI_LOG_DIR` | no | `.ai-log` | Thu muc log local |
| `VITE_API_BASE_URL` | yes | `http://localhost:8000` | Frontend API base URL. Backend expose ca root routes va `/api/v1` |
| `VITE_SUPABASE_URL` | optional | `https://your-project-ref.supabase.co` | Chi can neu frontend dung Supabase client truc tiep |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | optional | `your-publishable-key` | Publishable/anon key, khong dung service role key |
| `VITE_ENABLE_WEB_PUSH` | optional | `true` | Bat/tat UI Web Push o frontend |
| `VITE_ENABLE_NOTIFICATION_TEST` | optional | `true` local, `false` prod | Cho phep frontend goi test endpoint khi UI/dev flow can dung |
| `VITE_WEB_PUSH_PUBLIC_KEY` | yes khi bat push | `public-vapid-key` | Public VAPID key cho Push API |
| `WEB_PUSH_ENABLED` | optional | `true` | Cho phep worker gui Web Push |
| `WEB_PUSH_VAPID_PUBLIC_KEY` | yes khi bat push | `public-vapid-key` | Public VAPID key server-side |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | yes khi bat push | `private-vapid-key` | Private VAPID key, la secret |
| `WEB_PUSH_VAPID_SUBJECT` | yes khi bat push | `mailto:team@example.com` | VAPID subject claim |
| `NOTIFICATION_WORKER_POLL_SECONDS` | optional | `10` | Chu ky poll worker |
| `NOTIFICATION_WORKER_BATCH_SIZE` | optional | `50` | So event worker claim moi batch |
| `NOTIFICATION_WORKER_EMBEDDED_ENABLED` | optional | `true` | Tu dong chay notification worker khi FastAPI startup |
| `NOTIFICATION_MAX_ATTEMPTS` | optional | `5` | So lan retry toi da |
| `NOTIFICATION_MAX_LATENESS_SECONDS` | optional | `1800` | Bo qua notification qua tre |
| `ENABLE_NOTIFICATION_TEST_ENDPOINT` | optional | `false` | Bat endpoint `/notifications/test`; mac dinh tat |
| `EMAIL_NOTIFICATIONS_ENABLED` | optional | `false` | Bat gui email reminder qua SMTP |
| `FRONTEND_BASE_URL` | optional | `http://localhost:5173` | Base URL dung trong link email |
| `SMTP_HOST` | yes khi bat email | `smtp.gmail.com` | SMTP host |
| `SMTP_PORT` | optional | `587` | SMTP port |
| `SMTP_USERNAME` | yes khi SMTP can login | `studybuddy@example.com` | SMTP username |
| `SMTP_PASSWORD` | yes khi SMTP can login | `app-password` | SMTP password/app password |
| `SMTP_FROM_EMAIL` | yes khi bat email | `studybuddy@example.com` | Email nguoi gui |
| `SMTP_FROM_NAME` | optional | `Study Buddy` | Ten nguoi gui |
| `SMTP_USE_TLS` | optional | `true` | Dung STARTTLS |
| `SMTP_USE_SSL` | optional | `false` | Dung SMTP SSL |
| `SMTP_TIMEOUT_SECONDS` | optional | `10` | Timeout ket noi SMTP |
| `OTP_EXPIRES_MINUTES` | optional | `5` | Thoi gian hieu luc cua ma xac thuc email |
| `OTP_RESEND_COOLDOWN_SECONDS` | optional | `60` | Thoi gian toi thieu truoc khi gui lai OTP |
| `OTP_MAX_ATTEMPTS` | optional | `5` | So lan nhap sai toi da cho mot OTP |
| `OTP_MAX_SENDS_PER_15_MINUTES` | optional | `5` | Gioi han gui OTP theo email/IP trong 15 phut |
| `OTP_PEPPER` | yes | `replace_with_a_long_random_secret` | Secret pepper de HMAC hash OTP, khong commit secret that |

Bao mat:

- Khong commit `.env`.
- Khong dua password DB, service role key, access token vao markdown.
- Neu password trong `SUPABASE_DB_URL` co ky tu dac biet nhu `@`, `#`, `%`, `/`, can URL-encode truoc.
- Supabase pooler thuong dung username format `postgres.<project-ref>`.
- Khong commit `WEB_PUSH_VAPID_PRIVATE_KEY`.
- Khong commit SMTP password/app password.
- Khong commit `OTP_PEPPER`.

Generate VAPID keys:

```powershell
python -m backend.notifications.generate_vapid_keys
```

### Frontend env

Khong tao `frontend/.env` cho local development. Vite doc env tu root `.env` thong qua `frontend/vite.config.ts` `envDir`. `frontend/.env.example` chi la ghi chu.

Repo hien co:

- `.env.example`
- `frontend/.env.example`

Ca hai chi nen chua placeholder.

## D. Backend setup

Chay tu root project:

```powershell
cd "C:\path\to\C2-App-010"
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

macOS/Linux:

```bash
cd /path/to/C2-App-010
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Chay backend:

```powershell
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Lenh nay cung tu dong chay notification worker neu `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`.

Backend URL:

```txt
http://localhost:8000
```

Swagger/OpenAPI:

```txt
http://localhost:8000/docs
```

Health check:

```txt
GET http://localhost:8000/health
```

## E. Database setup

### 1. Tao Supabase/PostgreSQL

Tao Supabase project, lay connection string PostgreSQL. Neu may local gap loi IPv6 voi direct host `db.<project-ref>.supabase.co`, dung Supabase pooler.

Vi du placeholder:

```env
SUPABASE_DB_URL=postgresql://postgres.your-project-ref:your-url-encoded-password@aws-1-your-region.pooler.supabase.com:6543/postgres
```

### 2. Chay migration

Migration that nam trong:

```txt
backend/database/migrations/001_initial_schema.sql
backend/database/migrations/002_dictionary_generated_quizzes.sql
backend/database/migrations/003_web_push_study_reminders.sql
backend/database/migrations/004_notification_email_deliveries.sql
backend/database/migrations/005_email_verification_otps.sql
```

Co the copy noi dung SQL vao Supabase SQL Editor va chay theo thu tu:

1. `001_initial_schema.sql`
2. `002_dictionary_generated_quizzes.sql`
3. `003_web_push_study_reminders.sql`
4. `004_notification_email_deliveries.sql`
5. `005_email_verification_otps.sql`

Neu can reset sach cac bang app trong schema `public`, co file:

```txt
backend/database/migrations/000_reset_app_schema.sql
```

Can than: file reset se drop cac bang app va mat du lieu lien quan.

### 3. Seed catalog data

Seed buddies, missions, companion models, room backgrounds:

```powershell
python -m backend.database.seed
```

Nguon seed:

```txt
backend/database/seed_data.py
```

### 4. Import dictionary

Script import dictionary co that:

```txt
backend/database/import_dictionary.py
```

Command:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

Vi du voi file nam ngoai project:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

Script se doc JSON array, trim field, bo qua dong thieu `word`/`meaning`, tinh `difficulty_level`, insert/update vao `dictionary_words`.

### 5. Verify schema

Co script verify:

```powershell
python -m backend.database.verify_schema
```

Script nay kiem tra cac bang backend mong doi va cot cua `profiles`.

## F. Frontend setup

Chay tu root project:

```powershell
cd frontend
npm install
npm run dev
```

Neu muon cai dung lockfile trong CI/build:

```powershell
npm ci
```

Frontend dev URL mac dinh cua Vite:

```txt
http://localhost:5173
```

Build production:

```powershell
npm run build
```

Preview build:

```powershell
npm run preview
```

Web Push frontend files:

```txt
frontend/public/sw.js
frontend/public/manifest.webmanifest
frontend/src/features/notifications/
```

Browser notifications require HTTPS in production, or localhost in local development.

## F2. Notification worker and reminders

Default local workflow only needs backend and frontend terminals:

```powershell
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
npm run dev
```

By default, the backend starts the notification worker inside the FastAPI process when `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`, so local development only needs the backend and frontend terminals. The worker scans due `study_reminders`, writes idempotent `DAILY_STUDY_REMINDER` rows to `notification_outbox`, sends via `pywebpush`, sends SMTP email when `EMAIL_NOTIFICATIONS_ENABLED=true`, records `notification_deliveries` and `notification_email_deliveries`, retries transient failures and disables subscriptions on permanent 404/410 push responses.

If you want to run the worker in a separate terminal or service, set `NOTIFICATION_WORKER_EMBEDDED_ENABLED=false` and run:

```powershell
python -m backend.notifications.worker
```

## G. Docker

Repo co Dockerfile build frontend production va serve bang nginx:

```powershell
docker compose up --build
```

Port container:

```txt
http://localhost:8080
```

Luu y: `docker-compose.yml` hien chi build frontend, khong start backend container.

Backend compose files run API + Nginx. The notification worker runs inside the FastAPI process by default when `NOTIFICATION_WORKER_EMBEDDED_ENABLED=true`:

```powershell
docker compose -f docker-compose.backend.yml up --build
```

## H. Full local run checklist

- [ ] Backend `.env` da co `SUPABASE_DB_URL`
- [ ] `JWT_SECRET` da doi thanh secret du manh
- [ ] Database da chay migration `001`, `002`, `003`
- [ ] Database da chay migration `004` neu dung email reminders
- [ ] Da chay `python -m backend.database.seed`
- [ ] Da import dictionary neu can dung Quiz generated
- [ ] Backend chay duoc tai `http://localhost:8000`
- [ ] Swagger mo duoc tai `http://localhost:8000/docs`
- [ ] Root `.env` co `VITE_API_BASE_URL`
- [ ] Neu test Web Push: root `.env` co VAPID keys, `WEB_PUSH_ENABLED=true`
- [ ] Neu test email reminders: root `.env` co SMTP config va `EMAIL_NOTIFICATIONS_ENABLED=true`
- [ ] Frontend chay duoc tai `http://localhost:5173`
- [ ] Login/Register hoat dong
- [ ] Dashboard goi API that
- [ ] Quiz generate/submit/result hoat dong
- [ ] Buddy/Buddy3D load duoc du lieu mong muon

## I. Common errors

| Error | Nguyen nhan thuong gap | Cach xu ly |
|---|---|---|
| CORS error | `CORS_ORIGINS` khong co frontend origin | Them `http://localhost:5173` vao `CORS_ORIGINS`, restart backend |
| 401 Unauthorized | Thieu/het han token trong localStorage | Login lai, kiem tra `Authorization: Bearer <token>` |
| 409 khi register | Email da ton tai trong `profiles` | Dung email moi hoac login bang email cu |
| Timeout frontend 10s | Backend query DB cham hoac Supabase pooler ket noi cham | Restart backend, kiem tra `SUPABASE_DB_URL`, chay `backend.dev.perf_api_smoke` |
| Khong ket noi Supabase/PostgreSQL | Sai host/user/password, password chua URL-encode, IPv6 issue | Dung pooler, username `postgres.<project-ref>`, encode password |
| `column/relation does not exist` | DB chua chay migration moi | Chay migrations `001` den `004` bang `python -m backend.database.run_migrations` |
| Web Push khong hien prompt | Trinh duyet khong ho tro, frontend flag tat, hoac thieu public VAPID key | Kiem tra `VITE_ENABLE_WEB_PUSH`, `VITE_WEB_PUSH_PUBLIC_KEY`, HTTPS/localhost |
| Notification khong gui | Worker chua chay, `WEB_PUSH_ENABLED=false`, thieu private VAPID key | Kiem tra backend dang chay, `NOTIFICATION_WORKER_EMBEDDED_ENABLED`, `WEB_PUSH_VAPID_PRIVATE_KEY`, `notification_outbox` |
| Email reminder khong gui | Chua chay migration `004`, SMTP sai, hoac `EMAIL_NOTIFICATIONS_ENABLED=false` | Kiem tra `notification_email_deliveries`, SMTP env, va Gmail app password neu dung Gmail |
| `Dictionary is empty` | Chua import dictionary | Chay `python -m backend.database.import_dictionary --file "dictionary.json"` |
| Python module import error | Dang chay sai thu muc hoac chua activate venv | Chay tu root repo, activate venv, install requirements |
| Port 8000 bi chiem | Uvicorn port dang duoc process khac dung | Doi port: `uvicorn main:app --reload --port 8001` |
| Port 5173 bi chiem | Vite port dang bi dung | Vite se goi y port khac, hoac tat process cu |
| npm install loi | Node/npm version khong hop hoac cache loi | Dung Node 22 recommended, xoa `node_modules` roi `npm install` |
| Frontend van goi mock | Mot so hook Buddy con import `mockData` | Kiem tra `frontend/src/components/buddy/useActiveBuddy.ts` va `useCompanionModelStore.ts` |
| `.env` bi commit nham | Secret local nam trong git changes | Remove khoi git, rotate secret neu da leak |

## J. API quick reference

Backend include moi router o ca root path va `/api/v1`. Bang duoi liet ke root path; co the them prefix `/api/v1` neu frontend cau hinh nhu vay.

| Method | Endpoint | Auth required | Description |
|---|---|---|---|
| GET | `/health` | no | Health check |
| POST | `/auth/register` | no | Dang ky user backend auth |
| POST | `/auth/verify-email` | no | Xac thuc email bang OTP va nhan JWT |
| POST | `/auth/resend-verification-otp` | no | Gui lai OTP theo cooldown/rate limit |
| POST | `/auth/login` | no | Dang nhap, tra JWT |
| GET | `/auth/me` | yes | Lay profile user hien tai |
| POST | `/auth/logout` | no | Logout response logical |
| GET | `/users/me/stats` | yes | Lay stats user |
| PATCH | `/users/me/profile` | yes | Cap nhat display name/avatar |
| GET | `/dashboard` | yes | Du lieu dashboard tong hop |
| GET | `/missions` | yes | List missions, optional query `type` |
| POST | `/missions/{mission_id}/complete` | yes | Mark mission complete |
| POST | `/missions/{mission_id}/claim` | yes | Claim reward mission |
| GET | `/quizzes` | yes | Legacy/list quiz summary |
| GET | `/quizzes/generate` | yes | Generate quiz tu `dictionary_words` |
| POST | `/quizzes/generated/attempts` | yes | Submit generated quiz attempt |
| GET | `/quizzes/attempts/{attempt_id}` | yes | Lay ket qua attempt |
| GET | `/quizzes/{quiz_id}` | yes | Legacy get quiz |
| POST | `/quizzes/{quiz_id}/attempts` | yes | Legacy submit quiz attempt |
| GET | `/progress/summary` | yes | Tong quan progress |
| GET | `/progress/activity` | yes | Activity/progress charts |
| GET | `/buddies` | yes | List buddies enriched for user |
| GET | `/buddies/active` | yes | Active buddy |
| PUT | `/buddies/active` | yes | Set active buddy |
| GET | `/buddy-3d/models` | yes | List companion models |
| GET | `/buddy-3d/backgrounds` | yes | List room backgrounds |
| GET | `/buddy-3d/settings` | yes | Buddy 3D settings |
| PUT | `/buddy-3d/equipped-model` | yes | Equip model |
| PUT | `/buddy-3d/room-background` | yes | Select room background |
| GET | `/achievements` | yes | List achievements |
| POST | `/achievements/{achievement_id}/claim` | yes | Claim achievement |
| GET | `/rewards` | yes | Rewards list |
| POST | `/notifications/subscriptions` | yes | Dang ky Web Push subscription hien tai |
| GET | `/notifications/subscriptions` | yes | List subscription cua user |
| DELETE | `/notifications/subscriptions/current` | yes | Tat subscription cua browser hien tai |
| GET | `/notifications/reminders` | yes | List study reminders |
| POST | `/notifications/reminders` | yes | Tao study reminder |
| PATCH | `/notifications/reminders/{reminder_id}` | yes | Sua reminder |
| DELETE | `/notifications/reminders/{reminder_id}` | yes | Tat reminder |
| GET | `/notifications/recent` | yes | Lay notification da gui gan day de hien popup trong web |
| POST | `/notifications/test` | yes | Enqueue notification test khi flag backend bat |

## K. Performance smoke test

Backend co script test nhanh toan bo API:

```powershell
python -m backend.dev.perf_api_smoke --threshold 2.0
```

Script se tao user test `perf_*@example.com`, login, goi cac API chinh va in thoi gian. Nen chay voi database dev/test vi no tao session/attempt test.
