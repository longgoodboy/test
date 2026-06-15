# Roadmap

Last reviewed from source: 2026-06-15.

This roadmap starts from the current codebase, where auth, FastAPI APIs, dashboard, quizzes, missions, Buddy selection, Buddy Room, Buddy 3D, progress, achievements and RSS/newsfeed already exist.

## Phase 0 - Stabilize current MVP

Goal: make the current full-stack app reliable enough for team development and demo.

Priority:

- clean mojibake text in seed data and UI copy
- make docs, env examples and run commands match the real code
- keep backend routes and frontend API wrappers aligned
- verify DB migrations on a clean Supabase/PostgreSQL project
- verify `python -m backend.database.seed`
- verify generated quiz after dictionary import
- add smoke checks for auth, dashboard, quiz, missions and Buddy APIs

Done when:

- a fresh teammate can setup backend + frontend using docs only
- register/login works against dev DB
- dashboard, quiz, missions, progress, Buddy and rewards render without mock-only assumptions

## Phase 1 - Real focus loop

Goal: connect the product promise to real focus/study session data.

Priority:

- add focus session table and API
- persist start, pause, complete and cancel events
- define valid focus session rule
- connect completed focus session to XP, streak, missions and Buddy state
- show focus history in dashboard/progress

Done when:

- user can complete a focus session and see it affect progress after reload
- reward/streak logic does not double count

## Phase 2 - Learning depth

Goal: make quiz and vocabulary progress more meaningful.

Priority:

- improve dictionary import and validation
- track wrong words and review state
- generate short break quizzes from weak words
- show vocabulary progress and weak topics
- keep legacy quiz and generated quiz payloads stable

Done when:

- generated quiz works from real dictionary data
- wrong answers feed a review path

## Phase 3 - Buddy state and room progression

Goal: make Buddy reflect real learning activity.

Priority:

- persist Buddy state such as energy, joy, focus and friendship
- update Buddy state from focus, quiz, mission and streak events
- unlock room backgrounds/items from achievements or progress
- reduce localStorage-only Buddy state where persistence matters

Done when:

- user can see Buddy/room progress change from real study actions
- selected Buddy, 3D model and room background survive reload and login

## Phase 4 - Fresh content and guarded AI

Goal: use RSS and AI to support learning, not replace the app.

Priority:

- allow safe RSS source management
- turn feed items into vocabulary suggestions and short quizzes
- add AI-assisted summary/quiz/dialogue only with deterministic fallback
- keep newsfeed allowlist, timeout and cache protections

Done when:

- Buddy Room can show fresh content and convert it into a learning action
- core app still works if AI or a feed source fails

## Phase 5 - Beta readiness

Goal: prepare for real users.

Priority:

- analytics events for register, login, focus complete, quiz submit, mission claim, reward claim
- lightweight admin/content operations
- accessibility and responsive polish
- beta test checklist and issue template
- CI check for frontend build and backend smoke tests

Done when:

- app can be tested by a small class/team for at least 7 days
- team can measure whether users return and complete learning loops
