# Product Brief

Last reviewed from source: 2026-06-15.

## Product

Study Learn, also called Study Buddy in parts of the repo, is a web app that helps learners build a daily learning habit through a companion, short quizzes, missions, progress tracking, rewards and a visual Buddy room.

The current product direction is:

> Focus, learn, earn progress, grow with Buddy, and come back tomorrow.

## Target users

Primary users:

- students and self-learners who need motivation to study regularly
- learners practicing English vocabulary and grammar in short sessions
- users who enjoy visual companions, reward loops and clear progress

Future users:

- teachers or mentors who may assign learning tasks and review progress
- admins who may manage content, catalog data and learning sources

## Current implemented product areas

| Area | Current status |
| --- | --- |
| Auth | Backend email/password auth with JWT |
| Dashboard | Aggregate stats, daily quests, active Buddy and suggestion copy |
| Buddy selection | List/select active Buddy |
| Buddy Room | 2D/3D room experience with Buddy state, newsfeed panel and visual background |
| Buddy 3D | VRM models, VRMA/FBX actions, room background selection |
| Quiz | Legacy quiz and generated dictionary quiz flow |
| Missions | Daily/weekly/achievement-style missions, complete and claim |
| Progress | XP, level, streak, accuracy, weekly activity and topic progress |
| Achievements/Rewards | Achievement list, claim rewards, reward-style UI |
| Newsfeed | RSS-backed feed with server-side fetch/cache and allowlist |

## Current product loop

1. User registers or logs in.
2. User lands on dashboard and sees stats, daily quests and active Buddy.
3. User chooses or reviews Buddy in `/buddies` or `/buddy-room`.
4. User does a quiz or generated quiz.
5. Backend records attempt, updates XP/coins/stats and progresses missions.
6. User reviews results, progress and rewards.
7. Buddy Room and Buddy 3D provide the visual retention layer.

## Design principles

- Learning actions should create visible progress.
- Buddy should support the learning loop, not distract from it.
- Rewards should be tied to real study behavior.
- AI or RSS features must have fallback behavior and should not block the core loop.
- The app should stay usable when external services are slow, empty or unavailable.

## Not yet fully implemented

- real Pomodoro/focus session persistence
- full teacher/admin workflows
- deep AI mentor personalization
- full room item economy
- analytics events and retention dashboard
- complete review system for wrong words

These are roadmap items, not current production behavior.
