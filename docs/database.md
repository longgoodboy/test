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
| `006_reset_buddy_progress_and_streaks.sql` | Buddy/stat reset adjustments. |
| `007_user_notifications.sql` | User-facing recent notification feed. |

Apply migrations in filename order for a fresh database.

## Core Table Groups

### Identity

| Table | Notes |
| --- | --- |
| `profiles` | User email, display name, role, password hash, email verification fields. |
| `email_verification_otps` | OTP session, hash, expiry, attempts, lock/used timestamps. |

### Stats and Progress

| Table | Notes |
| --- | --- |
| `user_stats` | Level, XP, coins, streak, quiz totals, study minutes. |
| `progress` data | Mostly derived from `user_stats` and quiz activity. |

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

### Learning

| Table | Notes |
| --- | --- |
| `missions` | Mission catalog. |
| `user_missions` | User mission progress and claim state. |
| `quizzes` | Legacy quiz catalog. |
| `quiz_questions` | Legacy quiz questions. |
| `quiz_options` | Legacy quiz options. |
| `quiz_attempts` | Submitted quiz attempts. |
| `quiz_attempt_answers` | Answers for submitted attempts. |
| `dictionary_words` | Source vocabulary for generated quizzes. |
| `quiz_sessions` | Generated quiz session metadata. |
| `quiz_session_questions` | Generated quiz questions. |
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
| `study_reminders` | Reminder schedule, days, time, timezone, next run. |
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

  buddies ||--o{ user_buddies : catalog
  buddies ||--o{ user_buddy_states : state
  missions ||--o{ user_missions : catalog
  quizzes ||--o{ quiz_questions : contains
  quiz_questions ||--o{ quiz_options : contains
  quiz_attempts ||--o{ quiz_attempt_answers : records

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
