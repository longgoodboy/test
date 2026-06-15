# Brainstorm - Study Buddy

Last reviewed from source: 2026-06-15.

This file is idea space. It should not be treated as current implementation unless another doc or source file confirms it.

## Current strong base

The codebase already has enough structure to build a retention loop:

- auth and profile
- dashboard stats
- daily missions
- quiz attempts
- generated dictionary quiz
- achievements and rewards
- active Buddy
- Buddy Room
- Buddy 3D
- newsfeed

## Best next ideas

### Persist focus sessions

Add a backend table/API for focus session events. This is the most important missing piece because the product promise depends on focus-first learning.

Suggested data:

- `id`
- `user_id`
- `mode`
- `planned_minutes`
- `completed_minutes`
- `status`
- `started_at`
- `ended_at`
- `created_at`

### Turn wrong answers into review

Quiz attempts already record selected answers. Add review state so wrong words/questions can come back in future sessions.

Suggested data:

- `user_word_reviews`
- `dictionary_word_id`
- `wrong_count`
- `last_seen_at`
- `next_review_at`
- `mastery_level`

### Buddy state as retention engine

Persist Buddy state and update it from real actions.

State examples:

- energy
- focus
- joy
- friendship
- last_interaction_at

### Newsfeed to learning action

The backend already fetches public RSS/newsfeed data. Next useful step is to let a feed item produce:

- 3 vocabulary terms
- one short quiz
- one Buddy comment

Use templates first. Add AI later with fallback.

### Room progression

User should see proof of progress:

- unlock backgrounds from streak or quiz count
- unlock small room items from focus sessions
- unlock Buddy dialogue/story snippets from milestones

## Ideas to avoid early

- open-ended AI chat
- heavy game economy
- unrelated mini games
- large social network
- complex 3D customization before focus loop is stable

## Product rule

Every new feature should answer at least one question:

- Does it help the user start studying?
- Does it help the user learn something real?
- Does it help the user return tomorrow?
