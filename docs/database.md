# Database

Study Learn uses PostgreSQL/Supabase as the real persistence layer. The backend can fall back to Supabase REST or in-memory demo state, but database-backed development should use `SUPABASE_DB_URL`.

## Provider Priority

Configured in `backend/database/store.py::AppStore`:

1. `SUPABASE_DB_URL`: PostgreSQL connection.
2. `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`: Supabase REST fallback.
3. In-memory fallback: useful for demo boot, not durable.

## Migration Files

Migrations live in `backend/database/migrations/`.

Current files:

| Migration | Purpose |
| --- | --- |
| `000_reset_app_schema.sql` | Optional schema reset helper. Use with care. |
| `001_initial_schema.sql` | Core app tables: profiles, stats, buddies, missions, quizzes, achievements. |
| `002_dictionary_generated_quizzes.sql` | Dictionary words and generated quiz session tables. |
| `003_buddy_gamification.sql` | Per-user Buddy mood/state table. |
| `003_web_push_study_reminders.sql` | Web Push subscriptions, study reminders, outbox, push deliveries. |
| `004_notification_email_deliveries.sql` | Email delivery tracking for notification outbox jobs. |
| `004_shop_unlocks_reset.sql` | Purchased/unlocked 3D models and room backgrounds. |
| `005_email_verification_otps.sql` | Email verification columns and OTP session table. |
| `005_study_reminders_language.sql` | Language preference setting (`language` column) for study reminders. |
| `006_reset_buddy_progress_and_streaks.sql` | Buddy/stat reset adjustments. |
| `007_streak_daily_login_rewards.sql` | Expanded streak tracking: streak_count, last_streak_date, last_login_reward_date. |
| `007_user_notifications.sql` | User-facing recent notification feed (`user_notifications` table). |
| `008_proficiency_tracking.sql` | Elo-based adaptive skill tracking (`user_proficiency`, `placement_tests`, etc.). |
| `008_streak_controls.sql` | Streak config settings: streak_goal, streak_freezes, streak_freeze_auto_apply. |
| `009_streak_freeze_pricing.sql` | Streak freeze purchase counts tracking. |
| `010_profile_customization.sql` | Adds display_name_updated_at column to profiles. |
| `011_ai_quest_refresh.sql` | Quest refresh logs and AI-generated quest metadata extensions. |

Apply migrations in filename order for a fresh database.

## Core Table Groups

### Identity

| Table | Notes |
| --- | --- |
| `profiles` | User email, display name, role, password hash, email verification fields, `placement_completed` flag, `display_name_updated_at` timestamp. |
| `email_verification_otps` | OTP session, hash, expiry, attempts, lock/used timestamps. |

### Stats, Streaks and Adaptive Learning

| Table | Notes |
| --- | --- |
| `user_stats` | Level, XP, coins, streak, quiz totals, study minutes, streak goal, streak freezes, auto-apply freeze preference, streak freeze purchase count, last active date, last active streak dates. |
| `user_proficiency` | Elo-based adaptive rating and CEFR level tracking per user per skill (vocabulary, grammar, reading). |
| `placement_tests` | Records history of placement tests taken by users (started/completed at, initial Elo/CEFR, question metrics). |

### Buddy and Customization

| Table | Notes |
| --- | --- |
| `buddies` | Buddy catalog. |
| `user_buddies` | User-owned Buddy records and selected Buddy state. |
| `user_buddy_states` | Mood, joy, energy, focus by user and Buddy. |
| `companion_models` | 3D model catalog. |
| `room_backgrounds` | Room background catalog. |
| `user_companion_settings` | Active Buddy, equipped model, room background, 3D enabled flag. |
| `user_unlocked_companion_models` | Purchased/unlocked 3D model IDs. |
| `user_unlocked_room_backgrounds` | Purchased/unlocked room background IDs. |

### Learning Bank and Content

| Table | Notes |
| --- | --- |
| `quiz_topics` | Catalog of study topics with display ordering, slugs and metadata. |
| `reading_passages` | Seeded reading passages classified by CEFR level and topic, including word count, audio text, status and metadata. |
| `quiz_bank_questions` | Master bank of adaptive/seeded quiz questions (vocabulary, reading, listening skills) with difficulty, difficulty_elo, payloads and content hashes. |
| `quiz_bank_options` | Available options/choices mapped to quiz bank questions. |

### Learning & Generated Quizzes

| Table | Notes |
| --- | --- |
| `missions` | Mission catalog, including AI refreshed quest metadata fields (`owner_user_id`, `generated_by`, `generated_reason`, `refresh_cost`, `period_key`, `difficulty`, etc.). |
| `user_missions` | User mission progress, claim state and `is_visible` flag. |
| `quest_refresh_logs` | Logs user quest refresh events, tracking costs, status and indices. |
| `quizzes` | Legacy quiz catalog. |
| `quiz_questions` | Legacy quiz questions. |
| `quiz_options` | Legacy quiz options. |
| `quiz_attempts` | Submitted quiz attempts. |
| `quiz_attempt_answers` | Answers for submitted attempts. |
| `dictionary_words` | Source vocabulary for generated quizzes. |
| `quiz_sessions` | Generated quiz session metadata. |
| `quiz_session_questions` | Generated quiz questions, mapping back to quiz bank questions or dictionary words. |
| `quiz_session_options` | Generated quiz options. |

### Achievements and Rewards

| Table | Notes |
| --- | --- |
| `achievements` | Achievement catalog. |
| `user_achievements` | User achievement progress and claim state. |
| `rewards` data | Reward catalog is exposed by backend service and seeded data. |

### Notifications

| Table | Notes |
| --- | --- |
| `web_push_subscriptions` | Browser push endpoint and keys per user installation. |
| `study_reminders` | Reminder schedule, days, time, timezone, next run, and language preference (`language` column). |
| `notification_outbox` | Due notification jobs claimed by worker. |
| `notification_deliveries` | Web Push delivery attempts/results. |
| `notification_email_deliveries` | SMTP delivery attempts/results. |
| `user_notifications` | Recent user-visible notification feed. |

## Important Relationships

```mermaid
erDiagram
  profiles ||--|| user_stats : owns
  profiles ||--o{ user_buddies : owns
  profiles ||--|| user_companion_settings : configures
  profiles ||--o{ user_missions : progresses
  profiles ||--o{ quiz_attempts : submits
  profiles ||--o{ user_achievements : earns
  profiles ||--o{ web_push_subscriptions : registers
  profiles ||--o{ study_reminders : schedules
  profiles ||--o{ user_notifications : receives
  profiles ||--o{ user_proficiency : has
  profiles ||--o{ placement_tests : takes
  profiles ||--o{ quest_refresh_logs : logs

  buddies ||--o{ user_buddies : catalog
  buddies ||--o{ user_buddy_states : state
  missions ||--o{ user_missions : catalog
  quizzes ||--o{ quiz_questions : contains
  quiz_questions ||--o{ quiz_options : contains
  quiz_attempts ||--o{ quiz_attempt_answers : records

  quiz_topics ||--o{ reading_passages : classifies
  quiz_topics ||--o{ quiz_bank_questions : classifies
  reading_passages ||--o{ quiz_bank_questions : contains
  quiz_bank_questions ||--o{ quiz_bank_options : contains
  quiz_bank_questions ||--o{ quiz_session_questions : source

  study_reminders ||--o{ notification_outbox : enqueues
  notification_outbox ||--o{ notification_deliveries : push
  notification_outbox ||--o{ notification_email_deliveries : email
```

## Operational Commands

Run migrations:

```powershell
python -m backend.database.run_migrations
```

Seed catalog data:

```powershell
python -m backend.database.seed
```

Import dictionary data for generated quizzes:

```powershell
python -m backend.database.import_dictionary --file "C:\path\to\dictionary.json"
```

Verify schema:

```powershell
python -m backend.database.verify_schema
```

## Notes

- `000_reset_app_schema.sql` is destructive and should not be used against production data.
- The in-memory fallback is not a replacement for migrations.
- Reminder and notification tables are required for Web Push/email reminder delivery.
