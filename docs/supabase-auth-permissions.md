# Supabase, Auth and Permissions

Last reviewed from source: 2026-06-15.

## Current auth model

The backend currently uses its own email/password auth, stored in `profiles`.

Important point:

- login/register do not currently use Supabase Auth as the source of truth
- password hashes are stored in `profiles.password_hash`
- JWTs are created by `backend/core/security.py`
- protected routes read `Authorization: Bearer <token>`

This document replaces older notes that described `auth.users` as the primary auth source.

## Current roles

`profiles.role` exists and defaults to `student`.

Current backend behavior:

- most feature APIs require a valid JWT
- role-based permission checks are not yet implemented for teacher/admin flows
- future teacher/admin features should build on `profiles.role`

## Current protected API behavior

Routes that require auth use `get_current_user_id`.

Protected groups:

- `/auth/me`
- `/users/*`
- `/dashboard`
- `/missions/*`
- `/quizzes/*`
- `/progress/*`
- `/buddies`
- `/buddies/active`
- `/buddy-3d/*`
- `/achievements/*`
- `/rewards`

Public groups:

- `/health`
- `/auth/register`
- `/auth/login`
- `/auth/logout`
- `/newsfeed`

`/newsfeed` is public in code, but is protected through URL validation, host allowlist, timeout and cache rules.

## Supabase/PostgreSQL permissions

When using `SUPABASE_DB_URL`, the backend connects directly to PostgreSQL. Application-level permission is enforced in FastAPI and store methods.

Recommended database setup:

- use a database user with access only to the app schema/tables for backend runtime if possible
- keep service role keys off the frontend
- store secrets only in local `.env`, staging secrets or deployment secret manager
- do not expose `SUPABASE_SERVICE_ROLE_KEY` through `VITE_*`

## Frontend Supabase variables

`frontend/.env` can contain:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

These are optional in the current app. The current primary API path is frontend -> FastAPI -> database.

## Future permission model

Suggested role behavior:

| Role | Future scope |
| --- | --- |
| `student` | own profile, own progress, own Buddy, own quiz attempts |
| `teacher` | class/student progress views, assigned missions |
| `admin` | catalog, content, source and system configuration |

Before adding teacher/admin features, implement explicit role guards in backend dependencies.
