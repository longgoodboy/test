# PRD - Next Phase

Last reviewed from source: 2026-06-15.

## Product direction

Study Learn should become a focus-first learning companion:

> Start a study action, learn something small, earn real progress, see Buddy respond, return tomorrow.

## Current baseline

Already implemented:

- email/password auth with JWT
- protected React app shell
- dashboard
- Buddy selection
- Buddy Room
- Buddy 3D model/background settings
- legacy quiz flow
- generated dictionary quiz flow
- missions
- progress
- achievements/rewards
- public RSS/newsfeed endpoint
- PostgreSQL/Supabase persistence path

Not fully implemented yet:

- persisted Pomodoro/focus sessions
- teacher/classroom/admin workflows
- deep AI mentor behavior
- persisted Buddy emotion/state beyond current settings/progress
- analytics and retention reporting

## North star

Increase daily return and completed study actions through a loop that connects focus, learning, Buddy progression and rewards.

## Core loop target

1. User enters Buddy Room.
2. Buddy suggests a small study action.
3. User completes focus, quiz or review.
4. Backend records the event.
5. User receives XP, coins, mission progress or achievement progress.
6. Buddy/room visibly reacts.
7. User has a clear reason to return tomorrow.

## P0 scope

- focus session persistence
- valid reward/streak logic
- robust generated quiz with dictionary data
- wrong-word review state
- Buddy state persistence
- mission and reward rules tied to real events
- docs and setup kept current

## P1 scope

- room item/background progression
- RSS item to vocabulary/quiz path
- AI-assisted summary, quiz draft or Buddy dialogue with fallback
- teacher-lite progress view
- beta analytics events

## P2 scope

- advanced 3D polish
- social leaderboard
- voice/audio
- deep economy
- open-ended AI chat

## AI guardrails

AI may assist:

- short summaries
- vocabulary suggestions
- quiz drafts
- Buddy motivational dialogue
- explanations/examples

AI must not be required for:

- login
- focus session
- quiz submit
- reward claim
- progress tracking
- Buddy state update

If AI fails, the product should fall back to deterministic templates or existing content.

## Success metrics

- successful register/login rate
- daily active learners
- focus session completion
- quiz completion
- generated quiz completion
- mission claim rate
- achievement/reward claim rate
- D1/D3/D7 return
- average study actions per active user

## Cut scope order

If time is short, cut in this order:

1. advanced 3D animation polish
2. social/leaderboard
3. deep economy
4. voice/audio
5. open-ended AI chat
6. large-scale RSS/source management

Do not cut:

- auth
- focus/learning event persistence
- progress/reward correctness
- core Buddy response loop
