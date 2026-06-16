# Database Schema

Last reviewed from source: 2026-06-16.

This document follows the current backend source and migrations.

## Provider model

The data facade is `backend/database/store.py::AppStore`.

Provider priority:

1. PostgreSQL through `SUPABASE_DB_URL`
2. Supabase REST through `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
3. In-memory fallback

Real persistence should use PostgreSQL/Supabase with `SUPABASE_DB_URL`.

## Migration files

| File | Purpose |
| --- | --- |
| `000_reset_app_schema.sql` | drops app tables for a clean dev reset |
| `001_initial_schema.sql` | creates current core schema |
| `002_dictionary_generated_quizzes.sql` | adds dictionary/generated quiz support and relaxes legacy attempt FKs |
| `003_web_push_study_reminders.sql` | adds Web Push subscriptions, study reminders, notification outbox and delivery audit tables |
| `004_notification_email_deliveries.sql` | adds email delivery audit rows for study reminders |
| `005_email_verification_otps.sql` | adds email verification fields and OTP sessions for custom auth |

Apply `001`, `002`, `003`, then `004` on a new database.

## Tables

| Table | Purpose |
| --- | --- |
| `profiles` | backend auth profile, email, role, password hash |
| `user_stats` | level, XP, coins, streak, quiz totals, study minutes |
| `buddies` | Buddy catalog |
| `user_buddies` | user-owned/selected Buddy progress |
| `companion_models` | VRM model catalog |
| `room_backgrounds` | Buddy 3D background catalog |
| `user_companion_settings` | selected Buddy, equipped model, selected room background, 3D toggle |
| `missions` | mission definitions |
| `user_missions` | per-user mission progress and claims |
| `quizzes` | legacy quiz catalog |
| `quiz_questions` | legacy quiz questions |
| `quiz_options` | legacy quiz options |
| `quiz_attempts` | quiz attempt summary |
| `quiz_attempt_answers` | selected answer records |
| `dictionary_words` | imported vocabulary source for generated quiz |
| `quiz_sessions` | generated quiz session metadata |
| `quiz_session_questions` | generated quiz questions |
| `quiz_session_options` | generated quiz options |
| `achievements` | achievement definitions |
| `user_achievements` | per-user unlock/claim state |
| `web_push_subscriptions` | browser Web Push subscriptions per user/browser installation |
| `study_reminders` | user reminder time, selected weekdays, timezone, next run |
| `notification_outbox` | idempotent scheduled `DAILY_STUDY_REMINDER` events |
| `notification_deliveries` | per-subscription send status, attempts and errors |
| `notification_email_deliveries` | per-user email send status, attempts and errors |
| `email_verification_otps` | hashed 6-digit OTP sessions for email verification during registration |

## Important relationships

| From | To | Meaning |
| --- | --- | --- |
| `user_stats.user_id` | `profiles.id` | one stats row per user |
| `user_buddies.user_id` | `profiles.id` | user Buddy ownership/progress |
| `user_buddies.buddy_id` | `buddies.id` | catalog Buddy |
| `user_companion_settings.user_id` | `profiles.id` | one settings row per user |
| `user_companion_settings.active_buddy_id` | `buddies.id` | active 2D Buddy |
| `user_companion_settings.equipped_model_id` | `companion_models.id` | active 3D model |
| `user_companion_settings.room_background_id` | `room_backgrounds.id` | active 3D background |
| `user_missions.user_id` | `profiles.id` | mission progress owner |
| `user_missions.mission_id` | `missions.id` | mission definition |
| `quiz_questions.quiz_id` | `quizzes.id` | legacy quiz question |
| `quiz_options.question_id` | `quiz_questions.id` | legacy quiz option |
| `quiz_sessions.user_id` | `profiles.id` | generated quiz owner |
| `quiz_session_questions.session_id` | `quiz_sessions.id` | generated quiz question |
| `quiz_session_questions.dictionary_word_id` | `dictionary_words.id` | source word |
| `quiz_session_options.session_question_id` | `quiz_session_questions.id` | generated option |
| `user_achievements.user_id` | `profiles.id` | user achievement state |
| `user_achievements.achievement_id` | `achievements.id` | achievement definition |
| `web_push_subscriptions.user_id` | `profiles.id` | subscription owner |
| `study_reminders.user_id` | `profiles.id` | reminder owner |
| `notification_outbox.user_id` | `profiles.id` | notification event owner |
| `notification_outbox.reminder_id` | `study_reminders.id` | source reminder, nullable for test events |
| `notification_deliveries.outbox_id` | `notification_outbox.id` | delivery belongs to one outbox event |
| `notification_deliveries.subscription_id` | `web_push_subscriptions.id` | delivery target subscription |
| `notification_email_deliveries.outbox_id` | `notification_outbox.id` | email delivery belongs to one outbox event |
| `notification_email_deliveries.user_id` | `profiles.id` | email recipient user |
| `email_verification_otps.user_id` | `profiles.id` | verification OTP owner |

## Backend module mapping

| Feature | Tables | API |
| --- | --- | --- |
| Auth | `profiles`, `email_verification_otps`, `user_stats`, `user_companion_settings`, `user_buddies`, `user_missions` | `/auth/*` |
| Dashboard | many aggregate reads | `/dashboard` |
| Missions | `missions`, `user_missions`, `user_stats` | `/missions/*` |
| Legacy quiz | `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_attempt_answers` | `/quizzes`, `/quizzes/{id}` |
| Generated quiz | `dictionary_words`, `quiz_sessions`, `quiz_session_questions`, `quiz_session_options`, `quiz_attempts`, `quiz_attempt_answers` | `/quizzes/generate`, `/quizzes/generated/attempts` |
| Progress | `user_stats` plus formatted static topic arrays | `/progress/*` |
| Buddy | `buddies`, `user_buddies`, `user_companion_settings` | `/buddies/*` |
| Buddy 3D | `companion_models`, `room_backgrounds`, `user_companion_settings` | `/buddy-3d/*` |
| Achievements/rewards | `achievements`, `user_achievements`, `user_stats` | `/achievements/*`, `/rewards` |
| Study reminders | `web_push_subscriptions`, `study_reminders`, `notification_outbox`, `notification_deliveries`, `notification_email_deliveries` | `/notifications/*`, embedded notification worker |

## Seed and import

Catalog seed source:

```text
backend/database/seed_data.py
```

Seed command:

```powershell
python -m backend.database.seed
```

Dictionary import:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

The dictionary importer expects a JSON array and skips invalid rows missing required word/meaning data.

## Current gaps

- No persisted focus/Pomodoro session table exists yet.
- No teacher/classroom/admin tables exist yet.
- No analytics events table exists yet.
- Some progress arrays are still formatted/static in `store.progress_summary_from_stats`.
- Some seed strings are mojibake and should be cleaned before a polished demo.
