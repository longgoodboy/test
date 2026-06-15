# Feature Ownership Plan

Last reviewed from source: 2026-06-15.

This file replaces older broad 24-week assignments with ownership based on the current codebase.

## Owner 1 - Backend, data and core loop

Owns:

- FastAPI routers and services
- database migrations
- `AppStore`
- auth and JWT behavior
- focus session persistence
- quiz scoring and generated quiz
- mission/reward correctness
- progress aggregation
- backend smoke tests

Current source areas:

- `backend/main.py`
- `backend/core`
- `backend/database`
- `backend/auth`
- `backend/users`
- `backend/dashboard`
- `backend/missions`
- `backend/quizzes`
- `backend/progress`
- `backend/buddies`
- `backend/achievements`
- `backend/rewards`

Next high-priority tasks:

- add focus session schema/API
- clean seed text encoding
- ensure generated quiz works after dictionary import
- make reward/stats updates idempotent
- add backend tests for core flows

## Owner 2 - Buddy 2D and frontend experience

Owns:

- Buddy Room UI
- 2D/Live2D Buddy integration
- newsfeed panel UI
- dialogue cards and visual states
- reward/room frontend presentation
- responsive polish

Current source areas:

- `frontend/src/pages/BuddyRoomPage.tsx`
- `frontend/src/components/buddy/*`
- `frontend/public/buddies`
- `frontend/public/2d_backgrounds`

Next high-priority tasks:

- stabilize Buddy Room states
- clean visible mojibake copy
- connect Buddy visual state to real events
- make newsfeed-to-learning flow concrete
- document asset contracts

## Owner 3 - Buddy 3D and advanced visuals

Owns:

- VRM loading and fitting
- VRMA/FBX animation behavior
- 3D props/actions
- Buddy 3D page
- model/background catalog presentation
- performance and fallback behavior for 3D

Current source areas:

- `frontend/src/pages/Buddy3DPage.tsx`
- `frontend/src/components/buddy/Buddy3DStage.tsx`
- `frontend/src/components/buddy/BuddyVRM.jsx`
- `frontend/src/components/buddy/NarutoVRM.jsx`
- `frontend/src/components/buddy/RasenganProp.jsx`
- `frontend/src/components/buddy/config`
- `frontend/src/components/buddy/utils`
- `frontend/public/vrm-models`
- `frontend/public/animations`
- `frontend/public/props`

Next high-priority tasks:

- verify every catalog model path exists
- ensure actions fail gracefully
- test desktop/mobile performance
- coordinate selected model persistence with Owner 1

## Shared rules

- A feature is not done until it works after reload with a real account, unless it is explicitly marked fallback/mock.
- Product-critical state belongs in backend/database, not only localStorage.
- UI can have fallback data, but docs should say so.
- Any new API must get a frontend service wrapper.
- Any new DB table must update `DATABASE_SCHEMA.md`.
- Any new public asset path must update the relevant asset contract doc.
