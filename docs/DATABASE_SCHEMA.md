# Database Schema

Tai lieu nay duoc doc tu source hien tai cua backend, uu tien theo thu tu: migration SQL, query trong store/service, seed/import script, sau do moi den frontend usage.

## A. Tong quan database

| Hang muc | Gia tri |
|---|---|
| Database engine | PostgreSQL tren Supabase |
| File ket noi DB | `backend/database/connection.py` |
| File config env | `backend/core/config.py` |
| Migration chinh | `backend/database/migrations/001_initial_schema.sql` |
| Migration bo sung | `backend/database/migrations/002_dictionary_generated_quizzes.sql` |
| Reset app schema | `backend/database/migrations/000_reset_app_schema.sql` |
| Env database | `SUPABASE_DB_URL` |
| Supabase REST fallback | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, chi dung khi khong co `SUPABASE_DB_URL` |
| Auth | Backend tu auth bang bang `profiles`, hash password PBKDF2 va JWT; khong dung Supabase Auth cho login/register backend |
| Seed/import | `python -m backend.database.seed`, `python -m backend.database.import_dictionary --file "dictionary.json"` |

Backend uu tien dung direct PostgreSQL khi `SUPABASE_DB_URL` co gia tri. `get_supabase_client()` se tra ve `None` neu `postgres_enabled=True`.

## B. ERD / So do quan he

Mot so quan he duoc suy luan tu service/query code, can kiem tra lai trong database that vi mot vai cot legacy/generation luu dang `text` va da duoc drop FK trong migration `002`.

```mermaid
erDiagram
    profiles ||--|| user_stats : has
    profiles ||--o{ user_buddies : owns
    buddies ||--o{ user_buddies : selected_by
    profiles ||--|| user_companion_settings : configures
    buddies ||--o{ user_companion_settings : active_buddy
    companion_models ||--o{ user_companion_settings : equipped_model
    room_backgrounds ||--o{ user_companion_settings : selected_background
    profiles ||--o{ user_missions : progresses
    missions ||--o{ user_missions : tracked_as
    profiles ||--o{ quiz_sessions : creates
    dictionary_words ||--o{ quiz_session_questions : source_word
    quiz_sessions ||--o{ quiz_session_questions : contains
    quiz_session_questions ||--o{ quiz_session_options : has
    profiles ||--o{ quiz_attempts : submits
    quiz_attempts ||--o{ quiz_attempt_answers : contains
    quizzes ||--o{ quiz_questions : legacy_contains
    quiz_questions ||--o{ quiz_options : legacy_has
    profiles ||--o{ user_achievements : unlocks
    achievements ||--o{ user_achievements : awarded_as
```

## C. Danh sach bang

## Table: profiles

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | none | PK | User profile id, backend tu tao UUID khi register |
| email | text | no | none | unique | Email login/register |
| display_name | text | no | none |  | Ten hien thi, map ra `displayName`, `name` cho frontend |
| avatar_url | text | yes | `''` |  | Avatar URL, map ra `avatarUrl` |
| role | text | no | `'student'` |  | Role user, mac dinh student |
| password_hash | text | yes | none |  | Hash PBKDF2 cua password backend auth |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |
| updated_at | timestamptz | no | `now()` |  | Thoi diem cap nhat |

## Table: user_stats

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| user_id | uuid | no | none | PK, FK -> profiles.id | User owner |
| level | integer | no | `1` |  | Level hien tai |
| xp | integer | no | `0` |  | Tong XP hien tai |
| coins | integer | no | `0` |  | Coin hien tai |
| streak | integer | no | `0` |  | Streak ngay hoc |
| total_quizzes | integer | no | `0` |  | So quiz da lam |
| total_correct_answers | integer | no | `0` |  | Tong cau tra loi dung |
| total_study_minutes | integer | no | `0` |  | Tong phut hoc |
| last_active_at | timestamptz | yes | none |  | Lan active gan nhat |
| updated_at | timestamptz | no | `now()` |  | Lan cap nhat stats |

## Table: buddies

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Buddy id, vi du `miu` |
| name | text | no | none |  | Ten buddy |
| role | text | yes | `''` |  | Vai tro mo ta |
| type | text | yes | `''` |  | Loai buddy |
| emoji | text | yes | `''` |  | Emoji fallback |
| gradient | text | yes | `''` |  | CSS gradient/frontend style |
| description | text | no | none |  | Mo ta buddy |
| personality | text | yes | `''` |  | Personality text |
| avatar_url | text | yes | `''` |  | Anh buddy |
| tags | jsonb | no | `'[]'` |  | Tags frontend |
| skills | jsonb | no | `'[]'` |  | Skills frontend |
| accent | text | yes | `'cyan'` |  | Accent color |
| rarity | text | no | `'common'` |  | Rarity |
| default_mood | text | no | `'idle'` |  | Mood mac dinh |
| is_active | boolean | no | `true` |  | Co hien trong app hay khong |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: user_buddies

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Row id |
| user_id | uuid | no | none | FK -> profiles.id, unique(user_id,buddy_id) | User owner |
| buddy_id | text | no | none | FK -> buddies.id, unique(user_id,buddy_id) | Buddy owned/selected |
| is_selected | boolean | no | `false` |  | Buddy dang active hay khong |
| level | integer | no | `1` |  | Level buddy |
| xp | integer | no | `0` |  | XP buddy |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |
| updated_at | timestamptz | no | `now()` |  | Thoi diem cap nhat |

## Table: companion_models

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Model id |
| name | text | no | none |  | Ten model |
| description | text | no | none |  | Mo ta |
| model_url | text | no | none |  | URL VRM/model |
| thumbnail_url | text | yes | `''` |  | Thumbnail |
| rarity | text | no | `'common'` |  | Rarity |
| price | integer | no | `0` |  | Gia coin |
| tags | jsonb | no | `'[]'` |  | Tags |
| actions | jsonb | no | `'[]'` |  | Actions/animations |
| accent | text | yes | `'cyan'` |  | Accent color |
| source | text | yes | `'shop'` |  | Nguon unlock/shop |
| is_active | boolean | no | `true` |  | Co hien thi hay khong |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: room_backgrounds

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Background id |
| name | text | no | none |  | Ten background |
| description | text | yes | `''` |  | Mo ta |
| image_url | text | no | none |  | URL anh nen |
| thumbnail_url | text | yes | `''` |  | Thumbnail |
| price | integer | no | `0` |  | Gia coin |
| accent | text | yes | `'cyan'` |  | Accent color |
| is_active | boolean | no | `true` |  | Co hien thi hay khong |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: user_companion_settings

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| user_id | uuid | no | none | PK, FK -> profiles.id | User owner |
| active_buddy_id | text | yes | none | FK -> buddies.id | Buddy dang active |
| equipped_model_id | text | yes | none | FK -> companion_models.id | Model 3D dang equip |
| room_background_id | text | yes | none | FK -> room_backgrounds.id | Room background dang chon |
| buddy_3d_enabled | boolean | no | `false` |  | Bat/tat 3D buddy |
| updated_at | timestamptz | no | `now()` |  | Thoi diem cap nhat |

## Table: missions

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Mission id |
| title | text | no | none |  | Tieu de |
| description | text | no | none |  | Mo ta |
| type | text | no | none |  | `daily`, `weekly`, `achievement` theo seed |
| target_type | text | no | none |  | Loai su kien can dem, vi du `quiz_completed` |
| target_value | integer | no | none |  | Muc tieu can dat |
| reward_xp | integer | no | `0` |  | XP thuong |
| reward_coins | integer | no | `0` |  | Coin thuong |
| is_active | boolean | no | `true` |  | Co active hay khong |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: user_missions

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Row id |
| user_id | uuid | no | none | FK -> profiles.id, unique(user_id,mission_id,date_scope) | User owner |
| mission_id | text | no | none | FK -> missions.id, unique(user_id,mission_id,date_scope) | Mission definition |
| progress | integer | no | `0` |  | Tien do |
| is_completed | boolean | no | `false` |  | Da hoan thanh |
| is_claimed | boolean | no | `false` |  | Da nhan thuong |
| completed_at | timestamptz | yes | none |  | Thoi diem hoan thanh |
| claimed_at | timestamptz | yes | none |  | Thoi diem claim |
| date_scope | text | no | `'global'` | unique(user_id,mission_id,date_scope) | Scope ngay/global |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |
| updated_at | timestamptz | no | `now()` |  | Thoi diem cap nhat |

## Table: quizzes

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Legacy/static quiz id |
| title | text | no | none |  | Tieu de |
| description | text | yes | `''` |  | Mo ta |
| level | integer | no | `1` |  | Level |
| topic | text | no | none |  | Topic |
| reward_xp | integer | no | `0` |  | XP legacy |
| reward_coins | integer | no | `0` |  | Coin legacy |
| is_active | boolean | no | `true` |  | Active flag |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: dictionary_words

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Dictionary word id |
| source_id | integer | yes | none | unique | Id goc tu file dictionary JSON |
| word | text | no | none | unique(word, meaning), index | Tu tieng Anh |
| type | text | yes | `''` | index | Loai tu |
| meaning | text | no | none | unique(word, meaning) | Nghia tieng Viet |
| example | text | yes | `''` |  | Cau vi du, dung cho fill_blank neu chua word |
| pronunciation | text | yes | `''` |  | Phien am |
| difficulty_level | text | no | `'beginner'` | index | `beginner`, `elementary`, `intermediate`, `advanced` |
| is_active | boolean | no | `true` | index | Co dung de generate quiz hay khong |
| created_at | timestamptz | no | `now()` |  | Thoi diem import |
| updated_at | timestamptz | no | `now()` |  | Thoi diem cap nhat |

## Table: quiz_sessions

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Generated quiz session id |
| user_id | uuid | no | none | FK -> profiles.id | User tao quiz |
| title | text | no | none |  | Tieu de session |
| difficulty | text | no | `'mixed'` |  | Difficulty query param |
| question_types | text[] | no | `'{}'` |  | Danh sach dang cau hoi |
| total_questions | integer | no | none |  | Tong so cau |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |
| expires_at | timestamptz | yes | none |  | Het han session |

## Table: quiz_session_questions

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Generated question id |
| session_id | uuid | no | none | FK -> quiz_sessions.id | Session owner |
| dictionary_word_id | uuid | no | none | FK -> dictionary_words.id | Word nguon |
| question_type | text | no | none |  | `meaning`, `reverse`, `pronunciation`, `type`, `fill_blank` |
| question_text | text | no | none |  | Noi dung cau hoi |
| correct_answer_text | text | no | none |  | Dap an dung, chi backend dung khi cham |
| explanation | text | yes | `''` |  | Giai thich result |
| order_index | integer | no | none |  | Thu tu cau hoi |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: quiz_session_options

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Generated option id |
| session_question_id | uuid | no | none | FK -> quiz_session_questions.id | Question owner |
| option_text | text | no | none |  | Noi dung option |
| is_correct | boolean | no | `false` |  | Co phai dap an dung hay khong, khong tra ve frontend truoc submit |
| order_index | integer | no | none |  | Thu tu option |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: quiz_questions

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Legacy/static question id |
| quiz_id | text | no | none | FK -> quizzes.id | Quiz owner |
| question_text | text | no | none |  | Noi dung cau hoi |
| explanation | text | yes | `''` |  | Giai thich |
| order_index | integer | no | none |  | Thu tu |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: quiz_options

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Legacy/static option id |
| question_id | text | no | none | FK -> quiz_questions.id | Question owner |
| option_text | text | no | none |  | Noi dung option |
| is_correct | boolean | no | `false` |  | Dap an dung |
| order_index | integer | no | none |  | Thu tu |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: quiz_attempts

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Attempt id |
| user_id | uuid | no | none | FK -> profiles.id | User submit |
| quiz_id | text | yes | none | inferred -> quiz_sessions.id or legacy quizzes.id | Generated session id hoac legacy quiz id |
| score | integer | no | none |  | Diem/so cau dung |
| total_questions | integer | no | none |  | Tong cau |
| correct_answers | integer | no | none |  | So cau dung |
| earned_xp | integer | no | none |  | XP nhan duoc |
| earned_coins | integer | no | none |  | Coin nhan duoc |
| percentage | integer | no | none |  | Phan tram dung |
| created_at | timestamptz | no | `now()` |  | Thoi diem submit |

## Table: quiz_attempt_answers

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | Answer row id |
| attempt_id | uuid | no | none | FK -> quiz_attempts.id | Attempt owner |
| question_id | text | no | none | inferred -> quiz_session_questions.id or legacy quiz_questions.id | Question id luu dang text |
| selected_option_id | text | no | none | inferred -> quiz_session_options.id or legacy quiz_options.id | Option user chon |
| is_correct | boolean | no | none |  | Ket qua dung/sai |
| created_at | timestamptz | no | `now()` |  | Thoi diem luu |

## Table: achievements

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | text | no | none | PK | Achievement id |
| title | text | no | none |  | Tieu de |
| description | text | no | none |  | Mo ta |
| icon | text | yes | `''` |  | Icon |
| condition_type | text | no | none |  | Dieu kien unlock |
| condition_value | integer | no | none |  | Gia tri dieu kien |
| reward_xp | integer | no | `0` |  | XP thuong |
| reward_coins | integer | no | `0` |  | Coin thuong |
| created_at | timestamptz | no | `now()` |  | Thoi diem tao |

## Table: user_achievements

| Column | Type | Nullable | Default | Key | Description |
|---|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK | User achievement row id |
| user_id | uuid | no | none | FK -> profiles.id, unique(user_id,achievement_id) | User owner |
| achievement_id | text | no | none | FK -> achievements.id, unique(user_id,achievement_id) | Achievement definition |
| unlocked_at | timestamptz | no | `now()` |  | Thoi diem unlock |
| is_claimed | boolean | no | `false` |  | Da claim reward hay chua |
| claimed_at | timestamptz | yes | none |  | Thoi diem claim |

## D. Quan he giua cac bang

| From table | From column | To table | To column | Relationship | Notes |
|---|---|---|---|---|---|
| user_stats | user_id | profiles | id | one-to-one | Moi user co mot stats row |
| user_buddies | user_id | profiles | id | many-to-one | Mot user co nhieu buddy |
| user_buddies | buddy_id | buddies | id | many-to-one | Buddy definition |
| user_companion_settings | user_id | profiles | id | one-to-one | Settings buddy/3D cua user |
| user_companion_settings | active_buddy_id | buddies | id | many-to-one | Buddy dang active |
| user_companion_settings | equipped_model_id | companion_models | id | many-to-one | Model dang equip |
| user_companion_settings | room_background_id | room_backgrounds | id | many-to-one | Background dang chon |
| user_missions | user_id | profiles | id | many-to-one | Mission progress theo user |
| user_missions | mission_id | missions | id | many-to-one | Mission definition |
| quiz_sessions | user_id | profiles | id | many-to-one | Generated quiz session |
| quiz_session_questions | session_id | quiz_sessions | id | many-to-one | Session co nhieu question |
| quiz_session_questions | dictionary_word_id | dictionary_words | id | many-to-one | Cau hoi sinh tu dictionary word |
| quiz_session_options | session_question_id | quiz_session_questions | id | many-to-one | Question co 4 options |
| quiz_questions | quiz_id | quizzes | id | many-to-one | Legacy static quiz |
| quiz_options | question_id | quiz_questions | id | many-to-one | Legacy static options |
| quiz_attempts | user_id | profiles | id | many-to-one | User co nhieu attempt |
| quiz_attempt_answers | attempt_id | quiz_attempts | id | many-to-one | Attempt co nhieu answers |
| quiz_attempts | quiz_id | quiz_sessions | id | inferred | Luu generated session id dang text; khong co FK trong migration |
| quiz_attempt_answers | question_id | quiz_session_questions | id | inferred | Luu question id dang text; khong co FK sau migration 002 |
| quiz_attempt_answers | selected_option_id | quiz_session_options | id | inferred | Luu option id dang text; khong co FK sau migration 002 |
| user_achievements | user_id | profiles | id | many-to-one | User achievement |
| user_achievements | achievement_id | achievements | id | many-to-one | Achievement definition |

## E. Module mapping

| Module | Tables | Main APIs |
|---|---|---|
| Auth/User | `profiles`, `user_stats` | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /users/me/stats`, `PATCH /users/me/profile` |
| Dashboard | `profiles`, `user_stats`, `user_missions`, `missions`, `user_companion_settings`, `buddies`, `user_buddies` | `GET /dashboard` |
| Missions | `missions`, `user_missions`, `user_stats` | `GET /missions`, `POST /missions/{mission_id}/complete`, `POST /missions/{mission_id}/claim` |
| Quiz | `dictionary_words`, `quiz_sessions`, `quiz_session_questions`, `quiz_session_options`, `quiz_attempts`, `quiz_attempt_answers`; legacy: `quizzes`, `quiz_questions`, `quiz_options` | `GET /quizzes/generate`, `POST /quizzes/generated/attempts`, `GET /quizzes/attempts/{attempt_id}` |
| Dictionary | `dictionary_words` | import script `backend.database.import_dictionary` |
| Progress | `user_stats`, `quiz_attempts` | `GET /progress/summary`, `GET /progress/activity` |
| Achievements | `achievements`, `user_achievements`, `user_stats` | `GET /achievements`, `POST /achievements/{achievement_id}/claim` |
| Buddy | `buddies`, `user_buddies`, `user_companion_settings` | `GET /buddies`, `GET /buddies/active`, `PUT /buddies/active` |
| Buddy 3D | `companion_models`, `room_backgrounds`, `user_companion_settings`, `buddies` | `GET /buddy-3d/models`, `GET /buddy-3d/backgrounds`, `GET /buddy-3d/settings`, `PUT /buddy-3d/equipped-model`, `PUT /buddy-3d/room-background` |
| Rewards | `achievements`, `user_achievements`, `user_stats` | `GET /rewards` |

## F. Seed/import data

| Script/File | Muc dich | Command |
|---|---|---|
| `backend/database/seed_data.py` | Hang so seed cho buddies, missions, achievements, quizzes legacy, companion models, room backgrounds | Khong chay truc tiep |
| `backend/database/seed.py` | Seed catalog vao DB. Neu co `SUPABASE_DB_URL` thi goi `store.ensure_catalog_seeded()` | `python -m backend.database.seed` |
| `backend/database/import_dictionary.py` | Import dictionary JSON vao `dictionary_words`, trim/validate/upsert | `python -m backend.database.import_dictionary --file "dictionary.json"` |
| `backend/database/migrations/000_reset_app_schema.sql` | Drop cac bang app public de reset schema | Chay thu cong trong SQL editor hoac qua psycopg neu can |
| `backend/database/migrations/001_initial_schema.sql` | Tao schema app day du | Chay trong Supabase SQL editor |
| `backend/database/migrations/002_dictionary_generated_quizzes.sql` | Them dictionary/generated quiz vao DB hien co | Chay trong Supabase SQL editor |

## G. Potential missing tables / can kiem tra

Khong thay router/service query bang nao ma hoan toan khong co trong migration. Tuy nhien co cac diem can kiem tra:

| Hang muc | Ghi chu |
|---|---|
| `quiz_attempts.quiz_id` | Cot `text`, khong con FK sau migration 002 de ho tro generated session va legacy quiz. Can can than khi query/join. |
| `quiz_attempt_answers.question_id`, `selected_option_id` | Luu dang `text`, khong con FK sau migration 002. Backend join ve generated tables bang cast uuid trong `format_attempt`. |
| `achievements` / `user_achievements` | Migration co bang, nhung code hien tai van dung seed constants va in-memory `_user_achievements` cho mot so flow. Can kiem tra neu muon persist achievement unlock that. |
| Legacy quiz tables | `quizzes`, `quiz_questions`, `quiz_options` van co trong schema de tuong thich API cu, nhung flow chinh hien tai la generated quiz tu `dictionary_words`. |

## Notes / Risks

- Project dung PostgreSQL/Supabase qua `SUPABASE_DB_URL`; neu dung direct DB URL host IPv6-only co the gay loi network tren may khong co IPv6. Pooler Supabase can username dung format `postgres.<project-ref>` va password URL-encoded.
- `.env` khong nen commit. `.env.example` chi nen chua placeholder.
- Frontend Quiz da dung API generated quiz, khong thay import `mockData` trong `QuizPage`/`QuizResultPage`.
- Van con import `frontend/src/data/mockData` trong `frontend/src/components/buddy/useActiveBuddy.ts` va `frontend/src/components/buddy/useCompanionModelStore.ts`; day la risk neu muon tat ca Buddy/Buddy3D chay 100% bang API.
- `SUPABASE_SERVICE_ROLE_KEY` la secret. Khong dua gia tri that vao markdown hoac commit.
- Backend tu hash password va JWT; khong dong bo voi Supabase Auth user table.
- `seed.py` voi Postgres hien chi seed catalog qua `ensure_catalog_seeded()`, trong khi achievements/legacy quizzes trong Postgres khong duoc seed qua nhanh do.
