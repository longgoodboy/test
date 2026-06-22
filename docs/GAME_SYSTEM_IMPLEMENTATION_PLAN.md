# Game System Implementation Plan

## 0. Mục tiêu và nguyên tắc

Tài liệu này là phương án triển khai, chưa phải implementation. Mục tiêu là hợp nhất nhiệm vụ, thành tích, phần thưởng, cửa hàng, inventory/equip và Buddy action unlock quanh một nguồn sự thật backend, đồng thời giữ nguyên các luồng quiz, mini quiz, Pomodoro, Buddy Room, auth, notification, i18n, theme và stats đang chạy.

Nguyên tắc bắt buộc:

- Backend quyết định XP, xu, level, streak, trạng thái hoàn thành, điều kiện mở khóa và phần thưởng.
- Frontend chỉ gửi sự kiện hoặc ID tài nguyên; không gửi số XP/xu cần cộng.
- Mọi grant/claim/purchase phải idempotent và chạy trong transaction.
- API hiện có được giữ tương thích trong giai đoạn chuyển tiếp.
- Tái sử dụng router/service/store/component/hook hiện có trước khi thêm abstraction mới.
- `localStorage` chỉ là cache hoặc lưu UI preference; không là nguồn sự thật cho tài sản người dùng.
- Nội dung UI mới dùng `react-i18next`; dữ liệu catalog nên trả `translationKey` hoặc content theo locale.
- Các thay đổi database chỉ đi qua migration mới; không sửa migration đã áp dụng.

---

## 1. Repo analysis

### 1.1 Backend entry point và hạ tầng

- Entry point: `backend/main.py`, FastAPI app `backend.main:app`.
- Mỗi router hiện được mount ở cả root và `/api/v1`; frontend development gọi root qua `http://localhost:8000`, production dùng `/api/v1`.
- Auth dependency: `backend.core.security.get_current_user_id`.
- Response envelope: `backend.core.errors.ok`; frontend `apiClient` tự unwrap `{ success, data }`.
- Persistence có ba mode trong `backend/database/store.py`:
  - PostgreSQL trực tiếp qua `psycopg` và pool trong `backend/database/connection.py`.
  - Supabase client khi không bật PostgreSQL trực tiếp.
  - In-memory fallback cho local/test.
- Migration runner: `backend/database/run_migrations.py`, theo dõi checksum trong `schema_migrations`.
- Seed/catalog: `backend/database/seed_data.py` và `AppStore.ensure_catalog_seeded()`.
- Notification worker, repository và outbox đã có riêng trong `backend/notifications`.

### 1.2 Router/API hiện có

| Khối | Endpoint hiện có | Thành phần |
|---|---|---|
| Auth | `/auth/*` | `backend/auth` |
| User stats/profile | `GET /users/me/stats`, `PATCH /users/me/profile` | `backend/users` |
| Dashboard | `GET /dashboard` | `backend/dashboard` |
| Missions | `GET /missions`, `POST /missions/{id}/complete`, `POST /missions/{id}/claim` | `backend/missions` |
| Achievements | `GET /achievements`, `POST /achievements/{id}/claim` | `backend/achievements` |
| Rewards | `GET /rewards` | Alias của achievements |
| Quiz | list/get/generate/submit/get attempt dưới `/quizzes` | `backend/quizzes` |
| Progress | `/progress/summary`, `/progress/activity` | `backend/progress` |
| Buddy | active buddy, model/background/settings/purchase/equip | `backend/buddies` |
| Buddy stats | `GET /buddy/stats`, `POST /buddy/stats/reward` | `backend/buddies` |
| Notifications | subscriptions/reminders/recent/test | `backend/notifications` |
| News/Break Quest | `/newsfeed/*` | `backend/newsfeed` |

### 1.3 Database hiện có

Migration `001_initial_schema.sql` đã có:

- `user_stats`
- `missions`, `user_missions`
- `achievements`, `user_achievements`
- `quizzes`, `quiz_questions`, `quiz_options`
- `quiz_sessions`, `quiz_session_questions`, `quiz_session_options`
- `quiz_attempts`, `quiz_attempt_answers`
- `buddies`, `user_buddies`
- `companion_models`, `room_backgrounds`, `user_companion_settings`

Migration sau đó đã thêm:

- `user_buddy_states`
- `user_unlocked_companion_models`
- `user_unlocked_room_backgrounds`
- streak daily reward columns trong `user_stats`
- notification/outbox/reminder/email tables

Chưa có bảng tổng quát cho:

- reward ledger/transactions
- game events/idempotency keys
- shop item catalog thống nhất
- inventory thống nhất
- equipped item theo slot
- Buddy action definitions/unlocks/quick slots
- achievement progress định lượng và event history
- Pomodoro session/event backend

### 1.4 Quiz và attempt hiện tại

- `QuizPage.tsx` và `MiniQuizPanel.tsx` dùng chung `generateQuiz()`/`submitQuizAttempt()`.
- Backend tự chấm đáp án, tính `earned_xp` và `earned_coins`; frontend không gửi reward amount.
- Attempt response đã có `userStats` và `levelUp` để cập nhật UI.
- `apply_quiz_rewards_safely()` cập nhật stats, mission và achievements sau khi lưu attempt.
- Generated quiz có session snapshot và submission JWT fallback.
- Rủi ro: reward update bị bọc trong `try/except` và có thể fail âm thầm; attempt vẫn trả về mà không có trạng thái reward rõ ràng.
- Rủi ro lớn: chưa có reward ledger hoặc unique idempotency key nối attempt với grant. Retry submission/session restore có thể tạo attempt mới và grant lại.

### 1.5 Mini quiz và Pomodoro hiện tại

- Mini quiz trong `frontend/src/components/buddy/MiniQuizPanel.tsx` thực chất dùng quiz API chuẩn, nên XP/xu quiz đã do backend quyết định.
- `BuddyRoomPage.tsx` còn gọi riêng `POST /buddy/stats/reward` để tăng joy/energy/focus/buddy XP.
- Endpoint Buddy reward đang tin `activityType`, difficulty, số câu đúng và duration từ frontend, chưa kiểm tra `attemptId` dù schema có field này.
- Pomodoro state và quiz-return flow nằm trong:
  - `usePomodoroSession.ts`
  - `quizPomodoroBridge.ts`
  - `localStorage` key `buddy-study-active-quiz-session`
- Backend chưa ghi Pomodoro session/completion; vì vậy chưa thể cấp reward hoặc tăng mission dựa trên Pomodoro một cách đáng tin cậy.
- `buddyRewardBridge.ts` là local handoff cho visual reaction, phù hợp làm UI bridge nhưng không phù hợp làm nguồn reward.

### 1.6 User stats, streak, XP, coin, level

- `user_stats` là nguồn backend hiện tại.
- Level được derive từ tổng XP qua `resolve_level_progress()`; DB column `level` vẫn tồn tại nhưng `normalize_stats_row()` ghi đè bằng giá trị derive.
- Daily check-in/streak có chống cộng xu lặp theo `last_streak_date` và `last_login_reward_date`.
- `UserStatsProvider` là cache/state frontend dùng chung và refresh qua event `USER_STATS_UPDATED_EVENT`.
- `apiClient` phát thông báo streak dựa trên `dailyCheckIn`.
- Chưa có ledger để giải thích XP/xu đến từ nguồn nào hoặc rollback/reconcile khi lỗi giữa chừng.

### 1.7 Mission và achievement hiện tại

Mission:

- Definitions tồn tại ở bảng `missions`, nhưng runtime chủ yếu duyệt constant `MISSIONS` từ `seed_data.py`.
- Claim mission ở PostgreSQL đã kiểm tra completed/claimed và cộng stats trong cùng connection.
- Endpoint `/missions/{id}/complete` cho phép hoàn thành trực tiếp từ client; không phù hợp production vì có thể bypass gameplay.
- `increment_missions()` chỉ sửa dict trong memory; với PostgreSQL/Supabase, rows đọc ra không được persist lại. Quiz completed có nguy cơ không cập nhật mission thật.

Achievement:

- Bảng `achievements` và `user_achievements` đã có.
- `unlock_achievements()` và `claim_achievement()` hiện dùng `_user_achievements` in-memory ngay cả khi chạy PostgreSQL/Supabase.
- Vì vậy achievement unlock/claim chưa bền vững trong production.
- `RewardsPage.tsx` gọi `/rewards`, nhưng route này chỉ alias `list_achievements()` và UI chưa gọi `claimAchievement()`.

### 1.8 Shop, inventory và equip hiện tại

- Shop thật đã có cho model 3D và background:
  - catalog từ `COMPANION_MODELS`/`ROOM_BACKGROUNDS`
  - unlock tables riêng
  - purchase endpoints
  - equip model/background qua `user_companion_settings`
- PostgreSQL purchase có transaction cơ bản và `greatest(0, coins - cost)`.
- Rủi ro concurrent purchase: check coins và check unlocked diễn ra trước transaction; `ON CONFLICT DO NOTHING` vẫn có thể đi tiếp và trừ xu lần nữa.
- Supabase path insert/unlock và trừ xu không atomic.
- Inventory tổng quát chưa có. Skin Chasam/equip reward vẫn dùng `useBuddyRoomPreferences` và localStorage.
- `useCompanionModelStore` ưu tiên UX offline/cache nhưng có optimistic local state và chấp nhận giữ lựa chọn local khi backend equip lỗi. Khi backend là source of truth, cần rollback/refetch rõ ràng cho authenticated mode.

### 1.9 Buddy actions hiện tại

- Registry/resolver/UI đã được tách:
  - `buddyActionsRegistry.ts`
  - `buddyActionResolver.ts`
  - `useBuddyReaction.ts`
  - `BuddyQuickActions.tsx`
  - `BuddyActionSettingsModal.tsx`
- Compatibility theo model và action model-specific đã có.
- Manual unlock và quick slots hiện lưu trong localStorage qua `buddyUnlockService.ts`.
- Unlock được suy ra từ stats phía frontend; chưa có `user_unlocked_actions` backend.
- Touch interaction hiện có policy riêng: random global action có thể chạy không phụ thuộc unlock, còn special action bị loại. Policy này nên được giữ tách khỏi manual unlock policy.

### 1.10 Frontend pages, state và design system

Pages liên quan:

- `DashboardPage.tsx`
- `MissionsPage.tsx`
- `RewardsPage.tsx` (route `/achievements`)
- `Buddy3DPage.tsx` (store)
- `BuddySelectionPage.tsx`
- `QuizPage.tsx`, `QuizResultPage.tsx`
- `BuddyRoomPage.tsx`
- `ProgressPage.tsx`

State/data pattern:

- Không có Redux/React Query; dùng component state, context, hooks và custom browser events.
- Auth: `AuthContext`.
- Stats: `UserStatsProvider`.
- Buddy/model: `useActiveBuddy`, `useCompanionModelStore`, `useBuddyRoomPreferences`.
- Pomodoro/bridges: localStorage.
- API: axios singleton `apiClient` và service modules.

Responsive/design:

- Tailwind utility classes, breakpoints `sm/md/lg/xl`.
- Shared classes trong `styles.css`: `app-card`, `primary-button`, `secondary-button`, theme CSS variables.
- `body`/`#root` đã chặn overflow ngang; Buddy Room có media queries riêng.
- Các modal hiện dùng fixed overlay, constrained width/max-height và internal scroll.

i18n:

- `react-i18next`, mặc định `vi`, hỗ trợ `vi/en`.
- Resource: `frontend/src/i18n/locales/vi.json`, `en.json`.
- Static backend content đang được localize bằng mapping trong `contentLocalization.ts`.
- Dữ liệu mới nên trả stable key/code thay vì text tiếng Việt hard-code từ backend.

---

## 2. Current state assessment

### 2.1 Có thể tái sử dụng ngay

- FastAPI router/service pattern và response envelope.
- Auth dependency và user identity.
- `user_stats`, quiz attempt/session schema, mission/achievement base tables.
- PostgreSQL transaction pattern đang dùng trong mission claim/shop purchase.
- Quiz scoring backend và attempt response có stats/levelUp.
- `UserStatsProvider`, event refresh, reward/level-up modal pattern.
- Mission page/card, store cards, unlock celebration modal.
- Companion model/background APIs và settings.
- Buddy action registry/resolver/quick action modal.
- Notification repository/outbox cho thông báo unlock.
- i18n resources và content localization layer.

### 2.2 Đang mock hoặc local-only

- Mission/achievement definitions runtime vẫn phụ thuộc seed constants.
- Achievement progress/claim phần lớn in-memory.
- Rewards page là presentation của achievements, chưa phải inventory/reward center.
- Chasam skin/equipped reward và Buddy action unlock/quick slots là localStorage.
- Pomodoro session/completion là localStorage.
- Một phần Buddy Room stats/reaction/reward handoff là demo state/local bridge.
- Frontend có `mockData.js` fallback cho buddies/models/backgrounds.

### 2.3 Thiếu

- Reward transaction ledger và idempotent grant service.
- Game event contract/handler trung tâm.
- Persisted achievement progress.
- Generic shop item/inventory/equip system.
- Backend Buddy action unlock và quick slots.
- Atomic Supabase purchase/claim path (RPC hoặc PostgreSQL function).
- Reward summary chuẩn dùng chung quiz/claim/purchase/event.
- Pomodoro backend event/session validation.
- Test coverage cho reward, claim, purchase, concurrency, idempotency.

### 2.4 Điểm có nguy cơ gây bug nếu sửa trực tiếp

- `backend/database/store.py` khoảng 2.900 dòng, chứa auth data access, stats, quiz, mission, achievement, shop, Buddy và dashboard. Thêm orchestration trực tiếp vào đây sẽ tăng coupling và khó transaction-test.
- `BuddyRoomPage.tsx` khoảng 1.570 dòng, chứa layout, 2D/3D, mini quiz, reward, news, Pomodoro và notifications.
- `useCompanionModelStore` trộn server cache, local preference và optimistic mutation.
- `apply_quiz_rewards_safely()` nuốt lỗi reward; refactor không cẩn thận có thể thay đổi response quiz.
- Dual PostgreSQL/Supabase/in-memory path dễ tạo hành vi khác nhau.
- Hai hệ thống reward quiz và Buddy reward có thể cấp hai lần cho cùng mini quiz nếu không có correlation/attempt ID.
- `/missions/{id}/complete` là đường bypass nếu để frontend gọi tùy ý.

### 2.5 Refactor nhẹ nên làm trước

Không cần big-bang rewrite. Trước hết:

1. Tạo repository/service mới quanh transaction, nhưng để `AppStore` delegate sang chúng.
2. Chuẩn hóa DTO `RewardSummary`, `StatsSnapshot`, `UnlockSummary`.
3. Thêm reward ledger/idempotency trước khi nối event mới.
4. Tách catalog definitions khỏi seed constants bằng repository đọc DB, vẫn có seed fallback cho in-memory tests.
5. Giữ endpoint cũ, triển khai chúng bằng service mới để tránh phá frontend.

---

## 3. Proposed architecture

### 3.1 Kiến trúc tổng thể

```text
Quiz / Mini quiz / Pomodoro / Claim / Purchase
                    |
                    v
             GameEventService
                    |
       +------------+-------------+
       |            |             |
 QuestService AchievementService RewardService
       |            |             |
       +------------+-------------+
                    |
          transaction + reward ledger
                    |
       stats / inventory / action unlocks
                    |
              RewardSummary DTO
                    |
       frontend cache refresh + modal + Buddy reaction
```

### 3.2 Backend modules đề xuất

Giữ router/service convention hiện tại và thêm:

- `backend/game_events/router.py`
- `backend/game_events/schemas.py`
- `backend/game_events/service.py`
- `backend/game_events/repository.py`
- `backend/rewards/repository.py`
- mở rộng `backend/rewards/service.py` thành grant/ledger service thật
- `backend/inventory/router.py`, `schemas.py`, `service.py`, `repository.py`
- `backend/shop/router.py`, `schemas.py`, `service.py`, `repository.py`
- `backend/buddy_actions/router.py`, `schemas.py`, `service.py`, `repository.py`
- mở rộng mission/achievement service và thêm repository riêng

Không cho service mới gọi trực tiếp nhiều method rời rạc của `AppStore` nếu cần atomicity. Với PostgreSQL, một use case dùng cùng connection/cursor. Với Supabase, dùng PostgreSQL RPC/function cho các mutation tiền/tài sản.

### 3.3 Service responsibilities

#### RewardService

- Nhận reward definition nội bộ, không nhận amount từ public request.
- Lock user stats row.
- Tạo/check `reward_transactions` theo idempotency key.
- Cộng XP/xu, derive level.
- Grant inventory/action unlock trong cùng transaction.
- Trả `RewardSummary` thống nhất.

#### UserStatsService

- Read/format stats.
- Không tự grant reward.
- Derive level từ total XP tại một nơi duy nhất.
- Expose snapshot trước/sau để tạo level-up summary.

#### QuestService

- Đọc definitions từ DB.
- Apply progress từ trusted game event.
- Reset/scope daily/weekly theo timezone policy.
- Claim qua RewardService.
- Không còn public complete endpoint cho production; endpoint cũ chỉ giữ compatibility và bị giới hạn/dev-only hoặc delegate sang event hợp lệ.

#### AchievementService

- Persist progress và completed timestamp.
- Evaluate condition theo event/stats.
- Claim qua RewardService.
- Không dùng `_user_achievements` khi có DB.

#### ShopService

- Đọc unified shop catalog.
- Validate active window, level, achievement, ownership và balance.
- Purchase atomically qua RewardService/InventoryService.
- Không nhận price từ client.

#### InventoryService

- Add/stack unique item idempotently.
- Validate ownership/equip compatibility.
- Quản lý equipped slot và trả inventory snapshot.
- Model/background hiện tại được migrate hoặc adapter vào inventory, không xóa API cũ ngay.

#### BuddyActionUnlockService

- Đọc definitions và unlock policies backend.
- Grant default/level/streak/quest/achievement/shop/model actions.
- Trả unlocked actions + quick slots.
- Manual ActionResolver dùng danh sách backend; touch random vẫn theo policy hiện tại và không biến thành asset unlock.

#### GameEventService

- Public allowlist event types.
- Validate source entity thuộc user, ví dụ `attemptId`.
- Dedupe theo `(user_id, event_type, source_type, source_id)`.
- Gọi quest/achievement/action unlock evaluators.
- Chỉ RewardService được thay đổi XP/xu/tài sản.

---

## 4. Database plan

### 4.1 Giữ và mở rộng `user_stats`

Giữ các cột hiện tại. Không thêm balance khác. Đề xuất:

- constraint `coins >= 0`, `xp >= 0`, `streak_count >= 0`
- thống nhất `xp` là total XP; `level` có thể giữ cache nhưng phải được RewardService cập nhật/verify
- thêm `version bigint default 0` nếu cần optimistic locking ngoài transaction

### 4.2 Quest definitions và progress

Mở rộng bảng `missions` thay vì tạo `quest_definitions` trùng:

- `definition_key`/`id` ổn định
- `title_key`, `description_key`
- `scope`: daily/weekly/once
- `event_type`
- `target_value`
- `reward_definition jsonb` hoặc FK reward bundle
- `starts_at`, `ends_at`, `is_active`, `version`

Mở rộng `user_missions` thay vì tạo bảng progress mới:

- `scope_key` thay `date_scope` mơ hồ, ví dụ `2026-06-22`, `2026-W26`, `global`
- `progress`, `is_completed`, `completed_at`, `is_claimed`, `claimed_at`
- unique `(user_id, mission_id, scope_key)` đã gần tương đương schema hiện tại

### 4.3 Achievement definitions và progress

Mở rộng `achievements`:

- `title_key`, `description_key`
- `event_type`, `condition jsonb`
- `reward_definition jsonb`
- `is_active`, `version`

Mở rộng `user_achievements` thành progress thật:

- `progress integer default 0`
- `target_value integer`
- `is_completed boolean`
- `completed_at`
- giữ `is_claimed`, `claimed_at`

### 4.4 Reward transactions

Tạo `reward_transactions`:

- `id uuid PK`
- `user_id FK`
- `source_type`: quiz_attempt/quest/achievement/streak/pomodoro/shop_refund/admin
- `source_id`
- `idempotency_key text unique`
- `xp_delta`, `coins_delta`
- `items_granted jsonb`
- `actions_granted jsonb`
- `stats_before jsonb`, `stats_after jsonb`
- `status`: applied/reversed/failed
- `metadata jsonb`
- timestamps

Unique `(user_id, source_type, source_id)` cho nguồn chỉ được grant một lần.

### 4.5 Game events

Tạo `game_events`:

- `id uuid PK`
- `user_id`
- `event_type`
- `source_type`, `source_id`
- `idempotency_key`
- `payload jsonb` đã sanitize
- `processed_at`, `created_at`
- unique `(user_id, idempotency_key)`

Không cần lưu mọi pointer/touch event; chỉ lưu event có progression/reward.

### 4.6 Unified shop và inventory

Tạo `shop_items`:

- `id`, `item_type`, `item_ref_id`
- `name_key`, `description_key`
- `price_coins`
- `requirements jsonb`
- `purchase_limit`, `is_active`, active window
- unique `(item_type, item_ref_id)`

Tạo `user_inventory`:

- `id`, `user_id`, `item_type`, `item_ref_id`
- `quantity`, `acquired_via`, `acquired_source_id`
- `metadata jsonb`, timestamps
- unique `(user_id, item_type, item_ref_id)` cho item unique

Tạo `equipped_items`:

- `user_id`, `slot` (`buddy_model`, `room_background`, `buddy_skin`, `effect`, ...)
- `inventory_item_id`
- unique `(user_id, slot)`

Migration tương thích:

- Backfill model/background unlock tables vào `user_inventory`.
- Adapter API cũ đọc inventory nhưng vẫn trả DTO model/background cũ.
- `user_companion_settings` được giữ trong giai đoạn chuyển tiếp; sau đó trở thành view/adapter của equipped slots.

### 4.7 Buddy actions

Tạo `buddy_action_definitions`:

- `id`, `label_key`, category, scope
- unlock policy/requirements jsonb
- compatible models jsonb
- animation clip, expression, fallback, flags
- `is_active`, `version`

Tạo `user_unlocked_actions`:

- `user_id`, `action_id`, `unlocked_via`, `source_id`, `unlocked_at`
- PK `(user_id, action_id)`

Tạo `user_buddy_action_slots`:

- `user_id`, `slot_index` 0..3, `action_id`, `updated_at`
- unique `(user_id, slot_index)`

Registry frontend vẫn giữ clip/runtime fallback, nhưng unlock state và slots lấy từ backend.

---

## 5. API plan

### 5.1 Giữ nguyên

- `GET /users/me/stats`
- Quiz generate/submit/get attempt
- Mission/achievement list/claim
- Buddy model/background APIs

Response cũ chỉ được bổ sung field, không đổi/xóa field đang dùng.

### 5.2 Thêm hoặc mở rộng

#### Game events

`POST /game/events`

Request:

```json
{
  "eventType": "POMODORO_COMPLETED",
  "sourceType": "pomodoro_session",
  "sourceId": "uuid",
  "idempotencyKey": "pomodoro:uuid:completed"
}
```

Không nhận reward amount. Quiz completion nên được phát nội bộ từ submit attempt, không cần frontend gọi lại `/game/events`.

#### Quests

- `GET /quests?scope=daily|weekly|all`
- `POST /quests/{id}/claim`

Trong phase chuyển tiếp, `/missions` delegate sang QuestService. Không cần giữ cả hai lâu dài ở frontend.

#### Achievements

- `GET /achievements`
- `POST /achievements/{id}/claim`

Mở rộng DTO với progress/target/completed/claimed/reward preview.

#### Shop/inventory

- `GET /shop/items?type=`
- `POST /shop/items/{id}/purchase` với optional `Idempotency-Key` header
- `GET /inventory`
- `POST /inventory/equip` body `{ itemId, slot }`
- optional `POST /inventory/unequip`

API model/background hiện có delegate sang Shop/Inventory service.

#### Buddy actions

- `GET /buddy-actions/unlocked`
- `POST /buddy-actions/quick-slots` body `{ actionIds: [4 ids] }`

Backend validate đủ 4, unlocked, compatible scope; model compatibility runtime vẫn được ActionResolver kiểm tra lần cuối.

### 5.3 Reward summary DTO

Mọi mutation progression trả optional:

```json
{
  "rewardSummary": {
    "transactionId": "uuid",
    "sourceType": "quiz_attempt",
    "sourceId": "uuid",
    "xp": 15,
    "coins": 4,
    "items": [],
    "unlockedActions": ["clap"],
    "completedQuests": ["daily-quiz"],
    "completedAchievements": [],
    "levelUp": null
  },
  "userStats": {},
  "inventoryVersion": 3
}
```

Frontend dùng DTO này cho modal/reaction, không tự suy reward.

---

## 6. Standard integration flows

### 6.1 Quiz completed

```text
Frontend submit answers + submissionToken
-> backend validate session ownership/expiry/idempotency
-> score and persist attempt
-> GameEventService emits QUIZ_COMPLETED internally with attemptId
-> RewardService grants quiz reward once
-> QuestService and AchievementService update progress
-> BuddyActionUnlockService evaluates new unlocks
-> commit one transaction
-> return attempt + rewardSummary + userStats
-> frontend updates UserStatsProvider, shows RewardModal
-> Buddy reaction uses rewardSummary event; no extra reward API call
```

Mini quiz dùng đúng flow này. Buddy stat reward nếu cần phải nhận `attemptId`, kiểm tra attempt thuộc user và ledger chưa apply; tốt nhất trở thành side effect nội bộ của game event.

### 6.2 Quest claim

```text
POST claim
-> lock user_quest_progress row
-> verify completed and not claimed
-> RewardService grant with key quest:{progressRowId}:claim
-> grant stats/items/actions atomically
-> mark claimed
-> return quest + rewardSummary + stats/inventory snapshots
```

Retry trả kết quả idempotent hoặc 409 có machine-readable code; không grant lại.

### 6.3 Achievement claim

Tương tự quest claim, với key `achievement:{userAchievementId}:claim`. Progress và completion phải đã được persist trước khi claim.

### 6.4 Shop purchase

```text
POST purchase itemId
-> lock user_stats and shop item
-> validate active/requirements/ownership/limit
-> conditional debit coins (coins >= price)
-> insert inventory with unique ownership key
-> create negative coin reward_transaction/purchase transaction
-> commit
-> return item + inventory + stats + unlock summary
```

Concurrent duplicate request chỉ một request trừ xu.

### 6.5 Buddy action unlock

```text
trusted game event/claim/purchase
-> evaluate action policies
-> insert user_unlocked_actions ON CONFLICT DO NOTHING
-> include newly unlocked IDs in RewardSummary
-> frontend refetches unlocked actions
-> settings modal hiển thị action mới
-> ActionResolver kiểm tra unlocked + model compatibility
```

Touch random global action tiếp tục theo interaction policy riêng; model-specific action vẫn không được bypass.

### 6.6 Pomodoro

- Phase đầu: backend tạo `pomodoro_session` hoặc signed session token khi bắt đầu.
- Frontend gửi complete event với session ID; backend kiểm tra duration/start/end.
- Pause/resume có thể vẫn local nếu không grant reward theo thời gian chính xác.
- Chỉ `POMODORO_COMPLETED` hợp lệ mới tăng quest/achievement; break navigation không tự grant XP/xu.

---

## 7. Frontend plan

### 7.1 Data/services

Thêm service modules:

- `gameEventsApi.ts`
- `questsApi.ts` hoặc mở rộng `missionsApi.ts`
- mở rộng `achievementsApi.ts`
- `shopApi.ts`
- `inventoryApi.ts`
- `buddyActionsApi.ts`

Mở rộng `services/types.ts` bằng DTO chuẩn. Không để pages tự định nghĩa nhiều type reward cục bộ.

### 7.2 Shared state

- Giữ `UserStatsProvider` làm stats cache.
- Thêm `InventoryProvider` chỉ khi nhiều page cần inventory/equip đồng thời; nếu chưa cần, dùng hook `useInventory()` scope nhỏ.
- Refactor `useCompanionModelStore` để authenticated mode ưu tiên response backend và rollback khi mutation fail; localStorage chỉ cache snapshot.
- Buddy action unlock service frontend chuyển thành adapter:
  - authenticated: API source of truth
  - guest: local default actions only
  - migrate local quick slots một lần sau login nếu backend chưa có slots

### 7.3 Pages/components

Missions:

- Tái sử dụng `MissionsPage`/`QuestCard`.
- Thêm error state, claim busy per card, completed/claimed badge, reward summary modal.
- Không gọi `completeMission` từ UI production.

Achievements:

- Tách `AchievementsPage` khỏi `RewardsPage` alias.
- Hiển thị progress, locked/completed/claimable/claimed.
- Claim dùng `claimAchievement()` và RewardModal.

Rewards/Inventory:

- `RewardsPage` trở thành inventory/reward collection hoặc tạo route `/inventory`.
- Item card dùng type/slot/equipped/quantity từ backend.
- Chasam skin equip chuyển từ local preference sang inventory equip API; preference chỉ làm cache/render hint.

Shop:

- Giữ layout `Buddy3DPage` trước mắt, đổi data source sang `/shop/items`.
- Purchase trả snapshot; không purchase rồi gọi nhiều endpoint rời nếu response đã đủ.
- Equip là action riêng sau purchase, không optimistic silent failure.

Reward modal:

- Tái sử dụng style từ `UnlockCelebrationModal` và `LevelUpModal`.
- Tạo `RewardSummaryModal` hiển thị XP/xu/item/action/level-up từ server DTO.
- Một modal queue ở app-level để tránh chồng modal.

Buddy actions:

- `BuddyActionSettingsModal` nhận unlocked/slots từ API.
- Save quick slots qua backend, local cache sau khi success.
- Nếu API lỗi: giữ slots gần nhất và hiển thị error; không tự unlock action mới.

Stats header/cards:

- Sau mutation, gọi `applyStatsSnapshot(response.userStats)` ngay.
- `emitUserStatsUpdated()` chỉ là fallback/refetch, không phải nguồn dữ liệu chính.

### 7.4 Responsive UI plan

Mobile (< `sm/md`):

- Page/grid một cột; card `min-w-0`, text wrap, không fixed width.
- Tabs dùng horizontal scroll `overflow-x-auto`, item `shrink-0`.
- Modal `w-[calc(100vw-1rem)]`, `max-h-[90dvh]`, header/footer cố định, body scroll.
- Action buttons dùng 4+settings grid hiện có, không thêm inventory panel vào scene.
- Shop CTA full width; price/status wrap xuống dòng.

Tablet:

- Catalog/quest/achievement dùng `md:grid-cols-2` khi đủ chỗ.
- Modal có 2 cột item list nhưng footer vẫn một hàng co giãn.

Desktop:

- Catalog có thể 2-3 cột; inventory có filter sidebar nếu dữ liệu đủ lớn.
- Buddy Room chỉ hiển thị quick actions; quản lý inventory/action trong modal/drawer, không chiếm scene.

QA responsive bắt buộc ở 375x667, 390x844, 768x1024, 1280x720 và 1440x900; assert `documentElement.scrollWidth === clientWidth`.

---

## 8. i18n plan

- UI keys mới đặt dưới `quests`, `achievements`, `rewards`, `shop`, `inventory`, `buddy.actions` trong cả `vi.json` và `en.json`.
- Definition tables lưu `title_key`/`description_key`, không lưu một chuỗi tiếng Việt làm contract.
- API lỗi trả `code` ổn định (`INSUFFICIENT_COINS`, `ALREADY_CLAIMED`, ...); frontend map code sang i18n.
- Reward source/event/action/item type trả enum/code và được map qua i18n.
- Không dịch quiz question/options/explanation từ API.
- Catalog legacy có thể tiếp tục qua `contentLocalization.ts` trong phase migration, sau đó bỏ mapping khi backend trả translation keys.

---

## 9. Safety and backward compatibility

### 9.1 Chống double reward/claim

- Unique idempotency key trong reward ledger.
- Lock source row (`FOR UPDATE`) và stats row.
- Insert ledger trước hoặc cùng transaction với mutation.
- Quiz attempt phải có consumed/submitted state hoặc unique submission key.
- Retry trả transaction đã có thay vì tạo grant mới.

### 9.2 Chống coins âm và purchase sai

- DB check constraint `coins >= 0`.
- Conditional update `UPDATE ... SET coins = coins - price WHERE coins >= price RETURNING ...`.
- Không check balance ngoài transaction rồi mới trừ.
- Price/requirements chỉ đọc từ DB.

### 9.3 Không phá API/UI cũ

- Endpoint cũ delegate sang service mới.
- Response giữ field cũ và thêm `rewardSummary`.
- Feature flag cho game event orchestration nếu cần rollout.
- Migration backfill trước khi frontend chuyển data source.
- Frontend fallback read-only khi API inventory/action mới lỗi; không fallback grant/purchase local.

### 9.4 Error/loading/empty

- Mọi mutation có `busyKey` per resource để chống double click.
- Error code được map i18n và có retry/refetch.
- Empty state phân biệt chưa có item và API lỗi.
- Reward modal chỉ hiện sau response success.

### 9.5 Transaction theo persistence mode

- PostgreSQL direct: transaction trên một connection.
- Supabase: dùng SQL RPC/security-definer function cho claim/purchase/grant; không chuỗi nhiều REST mutation.
- In-memory: lock đơn giản và idempotency map phục vụ test, nhưng không là chuẩn production.

---

## 10. Risk assessment

| Risk | Mức | Giảm thiểu |
|---|---:|---|
| Double quiz reward khi retry | Critical | attempt consumption + reward ledger unique key |
| Buddy reward endpoint bị farm bằng payload giả | Critical | bắt buộc attempt/session ID, backend derive metrics |
| Concurrent shop purchase trừ xu hai lần | Critical | row lock + conditional debit + unique inventory |
| Mission progress không persist Postgres | High | repository update/upsert trong GameEvent transaction |
| Achievement chỉ in-memory | High | chuyển hoàn toàn sang DB repository |
| Supabase mutation không atomic | High | RPC/function transaction |
| Big `store.py` regression | High | delegate dần sang service/repository, contract tests |
| LocalStorage và backend equip lệch nhau | Medium | authenticated backend-first + rollback/refetch |
| i18n catalog lẫn ngôn ngữ | Medium | translation key contract + legacy adapter |
| Modal/reward chồng nhau | Medium | app-level reward queue |
| Buddy Room layout bị nặng | Medium | quick controls only, modal/drawer ngoài scene |
| Migration/backfill làm mất unlock | High | additive migration, audit counts, rollback script |

---

## 11. Step-by-step implementation phases

### Phase 1 - Chuẩn hóa stats và RewardService

Mục tiêu:

- Có ledger và grant atomic/idempotent.
- Giữ `/users/me/stats` và quiz response tương thích.

File dự kiến:

- migration mới `008_game_reward_ledger.sql` (chọn số version kế tiếp thực tế, không tái dùng số cũ)
- `backend/rewards/service.py`, `repository.py`, `schemas.py`
- `backend/users/service.py`
- delegate một phần từ `backend/database/store.py`
- tests reward/idempotency/concurrency

API: chưa cần endpoint public mới; mở rộng response nội bộ/DTO.

Risk: thay đổi cách tính level và quiz reward.

Test:

- grant cùng key hai lần chỉ cộng một lần
- coins/xp không âm
- level snapshot trước/sau đúng
- API stats cũ không đổi shape bắt buộc

Done khi mọi thay đổi XP/xu mới đi qua RewardService và có ledger.

### Phase 2 - Game events + quiz/mini quiz/Pomodoro

Mục tiêu:

- Trusted event orchestration.
- Quiz/mini quiz grant một lần.
- Pomodoro completion có validation.

File/API:

- `backend/game_events/*`
- migration game events/Pomodoro session
- mở rộng quiz submit service
- `POST /game/events`
- `gameEventsApi.ts`, cập nhật Quiz/MiniQuiz/Pomodoro bridges

Risk: duplicate reward giữa quiz endpoint cũ và event handler.

Test:

- retry submit/token không grant lại
- attempt của user khác bị từ chối
- payload giả correctAnswers/duration không thay reward
- Pomodoro complete hai lần chỉ xử lý một lần

Done khi frontend không còn gọi Buddy reward bằng score tự khai báo.

### Phase 3 - Quest definitions/progress/claim

Mục tiêu:

- Mission progress persist thật từ game events.
- Claim atomic và có reward summary.

File/API:

- migration mở rộng `missions/user_missions`
- `backend/missions/service.py`, repository, schemas
- `/missions` compatibility + optional `/quests`
- `MissionsPage`, `missionsApi`, `QuestCard`, RewardModal

Risk: daily scope/timezone và dữ liệu seed cũ.

Test:

- quiz event tăng đúng daily quest
- ngày/tuần mới tạo scope mới
- claim chưa complete/claim lần hai bị chặn
- concurrent claim chỉ một transaction thành công

Done khi không còn public complete bypass trong production và DB phản ánh progress.

### Phase 4 - Achievements

Mục tiêu:

- Persist progress/unlock/claim.
- Tách achievements khỏi rewards alias mơ hồ.

File/API:

- migration mở rộng achievement tables
- `backend/achievements/*`
- `AchievementsPage`, `achievementsApi`, route mapping

Risk: mất trạng thái in-memory hiện tại khi deploy.

Test:

- backfill theo stats hiện tại
- event tăng progress đúng
- unlock/claim tồn tại sau restart
- claim idempotent

Done khi production không dùng `_user_achievements`.

### Phase 5 - Shop, inventory, equip

Mục tiêu:

- Unified catalog/ownership/equip.
- Purchase atomic cho PostgreSQL và Supabase.

File/API:

- migrations shop/inventory/equipped/backfill
- `backend/shop/*`, `backend/inventory/*`
- adapter trong `backend/buddies`
- `/shop/items`, `/inventory`, `/inventory/equip`
- `Buddy3DPage`, `RewardsPage`/InventoryPage, `useCompanionModelStore`

Risk: backfill unlock/equipped state và stale local cache.

Test:

- thiếu xu, requirement chưa đạt, duplicate purchase, concurrent purchase
- model/background/skin equip và restore sau reload
- API cũ vẫn hoạt động trong transition

Done khi mọi owned/equipped item authenticated nằm backend.

### Phase 6 - Buddy action unlock + quick slots

Mục tiêu:

- Backend source of truth cho manual unlock/slots.
- Giữ resolver/runtime hiện tại.

File/API:

- migration action definitions/unlocks/slots
- `backend/buddy_actions/*`
- `/buddy-actions/unlocked`, `/buddy-actions/quick-slots`
- `buddyUnlockService.ts` thành API adapter
- `BuddyActionSettingsModal`, `BuddyRoom`

Risk: khác biệt policy touch random và manual unlock.

Test:

- default/level/streak/quest/achievement/shop/model unlock
- model-specific compatibility
- save đúng 4 slots, locked action bị từ chối
- touch global vẫn theo interaction policy; special không bypass

Done khi xóa localStorage unlock làm source of truth cho authenticated user.

### Phase 7 - Responsive polish, observability và regression

Mục tiêu:

- Hoàn thiện UX, i18n, monitoring và end-to-end regression.

File:

- page/component liên quan, i18n JSON, styles dùng chung
- structured logging/metrics backend
- test suites và docs setup

Risk: layout mobile/Buddy Room và modal overlap.

Test:

- viewport matrix
- VI/EN + light/dark
- auth/guest/error/offline states
- full E2E quiz -> quest -> claim -> shop -> equip -> Buddy action

Done khi manual checklist và automated critical-path tests đều pass.

---

## 12. Manual test checklist

### Stats/reward

- [ ] New user bắt đầu XP/xu/streak đúng.
- [ ] Daily streak reward chỉ cấp một lần/ngày.
- [ ] Cùng idempotency key không thay đổi balance lần hai.
- [ ] Level-up hiển thị đúng và stats header đồng bộ.
- [ ] Reward transaction giải thích được mọi thay đổi XP/xu.

### Quiz/mini quiz/Pomodoro

- [ ] Submit quiz đúng/sai trả reward backend tính.
- [ ] Double click/retry/network retry không double reward.
- [ ] Mini quiz không gọi thêm reward dựa trên score frontend.
- [ ] Pomodoro chưa đủ điều kiện không tạo completion event.
- [ ] Pomodoro complete hợp lệ cập nhật quest đúng một lần.
- [ ] Quiz restore/break/Buddy Room navigation không mất attempt.

### Quests/achievements

- [ ] Progress persist sau reload/server restart.
- [ ] Daily/weekly scope reset đúng timezone policy.
- [ ] Claim chưa complete bị chặn.
- [ ] Claim hai lần/concurrent claim chỉ grant một lần.
- [ ] Reward modal dùng đúng server summary.
- [ ] VI/EN đổi toàn bộ label/description/status.

### Shop/inventory/equip

- [ ] Thiếu xu không mua được và balance không đổi.
- [ ] Requirement level/achievement được enforce backend.
- [ ] Duplicate/concurrent purchase không trừ xu hai lần.
- [ ] Item xuất hiện trong inventory sau purchase/claim.
- [ ] Equip chỉ cho item sở hữu và slot tương thích.
- [ ] Model/background/skin restore đúng sau reload/login máy khác.
- [ ] API model/background cũ vẫn tương thích trong migration.

### Buddy actions

- [ ] Default actions có sẵn.
- [ ] Level/streak/quest/achievement/shop/model unlock persist backend.
- [ ] Quick slots đúng 4 action và restore đa thiết bị.
- [ ] Locked/incompatible action không save manual slot.
- [ ] Global unlocked action dùng được trên model tương thích.
- [ ] Model-specific action chỉ dùng trên model tương ứng.
- [ ] Touch interaction không vô tình grant/unlock asset.

### Responsive/theme/accessibility

- [ ] Không overflow ngang ở 375, 390, 768, 1280, 1440 px.
- [ ] Modal vừa `dvh`, body scroll, close/escape hoạt động.
- [ ] Button không bị text tràn; loading không làm layout nhảy.
- [ ] Light/dark có contrast đủ.
- [ ] VI/EN không lẫn hard-code.
- [ ] Keyboard focus và disabled state rõ ràng.

### Regression

- [ ] Auth API và Supabase mode vẫn đăng nhập được.
- [ ] Dashboard, stats, notification, onboarding không lỗi.
- [ ] Quiz question content không bị dịch.
- [ ] Buddy 2D/3D không reload do mutation inventory/action.
- [ ] Buddy Room voice text, animation resolver và Pomodoro lock không bị phá.
- [ ] Notification unlock/streak không trùng.

---

## 13. Recommended first implementation slice

Không bắt đầu bằng UI shop hoặc inventory. Slice an toàn nhất là:

1. Thêm `reward_transactions` và RewardService.
2. Viết test idempotent grant/claim/concurrent debit.
3. Chuyển quiz reward hiện tại sang RewardService nhưng giữ nguyên response.
4. Sửa mission progress persistence qua repository.
5. Chỉ sau khi backend invariant ổn định mới nối RewardSummary modal.

Slice này xử lý rủi ro tài chính/game economy lớn nhất, tạo nền cho mọi phase sau và ít tác động trực tiếp đến Buddy Room/UI nhất.
