# Giao viec ngan gon cho team - Study Buddy 24 tuan

Tai lieu nay la ban tom tat de giao viec nhanh cho team 3 nguoi.

Tai lieu day du xem tai:
- `docs/PRD-next-phase-24-weeks.md`
- `docs/phan-cong-feature-24-weeks.md`

---

## Muc tieu chung

Core loop can giu xuyen suot:

`Dang ky / Dang nhap -> Buddy Room -> Focus Session -> Break / Break Quiz -> Reward / Progress -> Return tomorrow`

Truc uu tien so 1:

`Focus/Habit first`

Nghia la:
- Pomodoro va thoi quen hoc la loi.
- Buddy, reward, room, RSS, AI la lop ho tro de user quay lai hoc deu hon.

---

## Chia viec cho 3 nguoi

### Nguoi 1 - Core flow + database/backend

Phu trach:
- Dang ky / Dang nhap
- Buddy Room / Home flow
- Pomodoro setup
- Focus Timer
- Break Room
- Break Quiz UI
- Reward / Progress UI
- Dashboard hoc tap
- Responsive / polish
- Loading / empty / error states
- Supabase schema
- focus session / break session
- quiz submission / review state
- buddy_state
- daily_quests
- unlocked_rewards / unlocked_items
- streak / XP / coin / idempotency
- RSS ingestion pipeline
- analytics event tracking
- progress summary

Muc tieu:
- User di duoc flow hoc tu dau den cuoi.
- Core loop co data that.
- Progress persistence dung sau refresh / login.
- Khong cong trung XP, streak, reward.

Khong om them:
- tao asset 2D chi tiet
- model 3D / viewer 3D
- design visual room/item/outfit

---

### Nguoi 2 - Buddy 2D + frontend

Phu trach:
- tao va quan ly asset 2D cho Buddy chinh
- 5 state co ban: idle, focus, happy, sleepy, excited
- background room 2D
- item / accessory / outfit 2D
- room progression 2D
- reward visual 2D
- naming convention va asset structure
- phoi hop voi Nguoi 1 de gan visual vao Buddy Room, reward UI, room UI
- LLM sinh cau noi tao dong luc cho Buddy
- fallback template cho motivational dialogue
- bang newsfeed de luot trong khu vuc Buddy 2D
- polish UI cho newsfeed / Buddy 2D panel

Muc tieu:
- Lam Buddy 2D thanh visual chinh cua san pham.
- Dam bao room, item, background, outfit, motivational dialogue va newsfeed 2D phuc vu duoc core loop va retention.

Khong om them:
- backend/database logic sau
- 3D viewer / VRM / animation 3D
- advanced AI/content pipeline ngoai phan Buddy motivational dialogue

---

### Nguoi 3 - Buddy 3D

Phu trach:
- tim, chon va chuan hoa model 3D
- 3D viewer / VRM scene / model loading
- animation 3D co ban: idle, wave, happy / celebrate
- test performance va fallback khi model loi
- kiem tra source / license / redistribution permission
- optional 3D showcase strategy
- nghien cuu huong mo rong 3D cho giai doan sau

Muc tieu:
- Xay dung 3D thanh lop showcase / optional enhancement.
- Khong de 3D chan core loop 2D cua san pham.

Khong om them:
- core flow frontend chinh
- reward/streak/data backend
- room progression 2D / newsfeed 2D

---

## Uu tien theo phase

### Phase 1 - Weeks 1-4

Muc tieu:
- Core flow chay voi data that.

Nguoi 1:
- Dang ky / Dang nhap UI va flow
- Buddy Room
- Focus Timer
- Break Room
- Quiz Result flow
- schema sessions/progress/buddy_state
- focus session create/complete/cancel
- progress summary
- reward/streak anti-duplication

Nguoi 2:
- Chot 1 buddy 2D chinh
- Chot 5 state 2D co ban
- Chot background room dau tien
- Chot convention item/outfit/background de Nguoi 1 gan vao UI

Nguoi 3:
- Chot 1-2 model 3D de thu nghiem
- Kiem tra source / license 3D
- Chot scope viewer 3D o muc optional, khong chan core loop

Acceptance:
- 1 user hoan thanh duoc 1 flow that tu Dang nhap den Reward.

---

### Phase 2 - Weeks 5-8

Muc tieu:
- Co ly do quay lai moi ngay.

Nguoi 1:
- Daily Quest UI + logic
- Streak UI
- Buddy state backend
- streak / freeze token / anti-duplication

Nguoi 2:
- Hoan thien room 2D, item, outfit co ban
- Tich hop visual progression 2D voi core UI
- LLM sinh cau noi tao dong luc theo context co ban
- Phac thao newsfeed panel trong Buddy 2D

Nguoi 3:
- Viewer 3D co the mo doc lap
- Idle / wave / happy 3D o muc co ban
- Fallback khi 3D load loi

Acceptance:
- User vao app la thay viec can lam, Buddy phan ung theo hanh vi hoc.

---

### Phase 3 - Weeks 9-12

Muc tieu:
- Tang gia tri hoc tieng Anh that.

Nguoi 1:
- Break Quiz UI
- Review words UI
- Learning dashboard
- vocabulary bank
- wrong word review logic
- quiz result persistence

Nguoi 2:
- Mo rong reward visual 2D theo hoc tap
- Them background / item unlock map voi phase hoc
- Newsfeed UI cho Buddy 2D

Nguoi 3:
- Toi uu model / animation 3D neu can
- Test performance 3D
- Chuan bi huong showcase 3D

Acceptance:
- Break khong con rong; co micro-learning co gia tri.

---

### Phase 4 - Weeks 13-16

Muc tieu:
- Reward va room progression nhin thay duoc.

Nguoi 1:
- Reward inventory UI
- Room unlock UI
- outfit/accessory state data
- unlock condition engine

Nguoi 2:
- Outfit/accessory/background 2D mo rong
- Room progression 2D hoan chinh
- motivational dialogue polish theo milestone

Nguoi 3:
- 3D viewer polish neu con thoi gian
- Them model/animation 3D thu 2 neu can

Acceptance:
- User thay duoc Buddy va room tien bo bang mat.

---

### Phase 5 - Weeks 17-20

Muc tieu:
- Dua noi dung moi hang ngay vao app.

Nguoi 1:
- RSS source management
- feed item fetch/store
- extraction pipeline
- source follow UI
- daily feed summary UI
- vocab-from-feed flow UI

Nguoi 2:
- Tich hop / polish bang newsfeed trong Buddy 2D
- Ho tro visual cho fresh content trong room neu can
- AI fallback cho motivational dialogue

Nguoi 3:
- Giu 3D o vai tro showcase / optional
- Khong cho 3D can tro RSS/AI/core loop

Acceptance:
- App co content moi theo ngay va chuyen thanh hoc lieu ngan.

---

### Phase 6 - Weeks 21-24

Muc tieu:
- Chuan bi beta va do retention.

Nguoi 1:
- Onboarding polish
- Feedback prompts UI
- Beta-friendly UX cleanup
- analytics events
- retention metrics
- basic dashboards/logs

Nguoi 2:
- Chot bo asset 2D final de beta test
- Danh sach visual bug / room bug can sua
- final polish Buddy 2D, dialogue, newsfeed panel

Nguoi 3:
- Chot xem 3D co duoc dua vao beta hay chi de demo showcase
- Final note ve performance / license / fallback 3D

Acceptance:
- Co beta test nho va co metric co ban.

---

## Quy tac uu tien

### P0 - Bat buoc
- Dang ky / Dang nhap -> Buddy Room / Focus / Break / Quiz / Reward / Progress loop
- Data that cho sessions, progress, buddy_state
- Daily quest va streak
- Buddy state ro rang
- Learning review co y nghia

### P1 - Nen co
- Room progression 2D
- Item / background / outfit unlock 2D
- LLM motivational dialogue co fallback
- Newsfeed panel trong Buddy 2D
- RSS MVP
- Analytics va beta script

### P2 - Chua uu tien neu core chua on
- 3D viewer / advanced animation
- advanced AI chat
- social / leaderboard
- voice / audio
- deep economy

---

## Cach giao viec moi tuan

Moi dau tuan:
- Moi nguoi chi chon 1-3 task chinh.
- Task nao khong co output test duoc thi phai chia nho lai.
- Neu core flow dang fail thi khong mo task P1/P2.

Moi cuoi tuan:
- Demo lai core loop.
- Check task nao xong / task nao ket.
- Neu tre, cat P2 truoc.

---

## Definition of Done ngan gon

Mot task chi duoc tinh la xong khi:
- co owner ro rang
- co output kiem tra duoc
- khong lam vo core loop
- co commit / minh chung
- nguoi khac trong team co the test lai

---

## Ket luan de gui team

Ba nguoi se chia nhu sau:

- Nguoi 1 giu core flow va database/backend
- Nguoi 2 giu Buddy 2D, frontend visual, LLM motivational dialogue va newsfeed panel
- Nguoi 3 giu Buddy 3D, viewer va model exploration

Lam dung cach nay thi team se khong bi om scope lan, va van giu duoc huong san pham trong 24 tuan.
