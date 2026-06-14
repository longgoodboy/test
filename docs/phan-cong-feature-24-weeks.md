# Phan cong cong viec theo feature cho team 3 nguoi - Roadmap 24 tuan

Tai lieu nay dung de phan cong cong viec cho giai doan phat trien 24 tuan cua StudyLearn / Study Buddy.

Muc tieu la chia viec theo `feature/system ownership` thay vi chia mo ho kieu "lam frontend" hay "lam backend". Moi owner co vung trach nhiem ro, phoi hop voi nhau theo core loop:

`Dang ky / Dang nhap -> Buddy Room -> Focus Session -> Break / Break Quiz -> Reward / Progress -> Return tomorrow`

Tai lieu nay khong thay the PRD. Tai lieu chien luoc van la:

- `docs/PRD.md` -> PRD MVP / base reference
- `docs/PRD-next-phase-24-weeks.md` -> PRD giai doan phat trien tiep theo

---

## 0. Nguyen tac chung khi phan cong

- Moi task phai co owner chinh duy nhat.
- Moi task phai co deliverable kiem tra duoc.
- Moi task phai cho thay no phuc vu `focus`, `learning`, `retention`, hoac `progress`.
- Khong mo task P1/P2 neu P0 cua phase chua on dinh.
- Neu mot task khong giup user bat dau hoc de hon, hoc deu hon, hoac quay lai ngay mai, thi khong duoc uu tien trong giai doan nay.
- Team 3 nguoi giu ownership on dinh xuyen suot 24 tuan de tranh rot task va tranh doi context qua nhieu.

---

## 1. So do owner chinh

### Owner 1 - Core flow + frontend + database/backend

Phu trach moi phan user-facing trong core loop va toan bo data/backend can thiet de core loop chay that:

- Dang ky / Dang nhap
- Buddy Room / Home flow
- Pomodoro setup
- Focus Timer
- Break Room
- Break Quiz UI
- Reward / Progress UI
- Dashboard hoc tap
- Responsive / polish
- Loading, empty state, error state
- Onboarding va feedback prompt UI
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

### Deliverable chinh

- User di duoc flow hoc tu dau den cuoi.
- Core loop co data that.
- Progress persistence dung sau refresh / login.
- Khong cong trung XP, streak, reward.

---

### Owner 2 - Buddy 2D + frontend

Phu trach moi thu lien quan den lop visual 2D va cac trai nghiem front-facing xung quanh Buddy 2D:

- tao va quan ly asset 2D cho Buddy chinh
- 5 state co ban: idle, focus, happy, sleepy, excited
- background room 2D
- item / accessory / outfit 2D
- room progression 2D
- reward visual 2D
- naming convention va asset structure de Owner 1 tich hop vao UI
- huong dan cach hien thi state, item, background, outfit trong Buddy Room
- LLM sinh cau noi tao dong luc cho Buddy
- fallback template cho motivational dialogue
- newsfeed panel trong khu vuc Buddy 2D
- polish UI cho Buddy 2D panel, dialogue bubble, room visual, newsfeed mini panel

### Deliverable chinh

- Buddy 2D la visual chinh cua san pham.
- Room, item, background, outfit 2D nhat quan va de demo.
- Buddy co message tao dong luc theo context.
- User co the luot newsfeed nho ngay trong khu vuc Buddy 2D ma khong mat core loop.

---

### Owner 3 - Buddy 3D

Phu trach moi thu lien quan den huong 3D o muc showcase / optional enhancement:

- tim, chon va chuan hoa model 3D
- 3D viewer / VRM scene / model loading
- animation 3D co ban: idle, wave, happy / celebrate
- test performance va fallback khi model loi
- kiem tra source / license / redistribution permission
- chot 3D boundary de 3D khong chan core loop 2D
- optional 3D showcase strategy
- nghien cuu huong mo rong 3D cho giai doan sau

### Deliverable chinh

- Co the demo duoc 3D viewer/doc lap ma khong anh huong flow hoc chinh.
- 3D duoc giu dung vai tro P2 / optional.
- Team co huong ro rang cho 3D ma khong bi om scope qua som.

---

## 2. Assignment matrix theo feature group

| Ma task | Feature group | Owner chinh | Phoi hop voi ai | Phase | Priority | Input / dependency | Output / deliverable | Definition of Done | Risk / blocker |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FEAT-01 | Dang ky / Dang nhap + Buddy Room / Home flow | Owner 1 | Owner 2, Owner 3 | P1 | P0 | Auth API, API companion, progress summary, buddy state | Man dang ky/dang nhap va Buddy Room dung du lieu that, co CTA ro de start focus | User vao app, dang nhap duoc, thay Buddy, quest, state, va biet nut chinh de hoc | UI dep nhung khong noi duoc voi auth/data that |
| FEAT-02 | Pomodoro setup + Focus Timer | Owner 1 | Owner 2 | P1 | P0 | Focus session API, valid session rule | Focus flow hoan chinh tu setup den complete/cancel | Timer chay dung, complete/cancel dung contract, flow sang break khong dut | Session state va UI state bi lech |
| FEAT-03 | Break Room + Break Quiz UI | Owner 1 | Owner 2, Owner 3 | P1-P3 | P0 | Break logic, quiz data, dialogue copy | Break Room co timer, CTA review/quiz, va mini learning loop | Break khong con rong; co duong sang quiz/review | Break bi cam nhan la man cho khong gia tri |
| FEAT-04 | Reward / Progress UI | Owner 1 | Owner 2, Owner 3 | P1-P4 | P0 | Progress summary, XP/streak logic, unlock state | Dashboard + ket qua reward ro rang | User thay duoc XP, streak, item progress va so lieu hoc | Reward hien thi khong khop backend |
| FEAT-05 | Responsive / polish / onboarding | Owner 1 | Owner 2 | P6 | P1 | Core flow on dinh | UI responsive, onboarding, feedback prompts | Test duoc tren desktop/mobile co ban, khong vo flow | De polish qua som khi core chua on |
| FEAT-06 | Sessions/progress/buddy_state schema | Owner 1 | Owner 2 | P1 | P0 | PRD, API contract | Schema cho sessions, progress, buddy_state, quest, unlock | Data reload van giu dung, khong con data tam cho core flow | Thiet ke bang khong du cho phase sau |
| FEAT-07 | Focus / Break / Reward backend rules | Owner 1 | Owner 2 | P1-P2 | P0 | Session validity rules, reward mapping | API create/complete/cancel focus, progress summary, reward/streak anti-duplication | Session hop le, reward khong bi cong trung | Idempotency khong ro rang |
| FEAT-08 | Quiz / review / vocabulary backend | Owner 1 | Owner 2 | P3 | P0 | Vocabulary scope, quiz flow | Vocabulary bank, wrong-word review state, quiz result persistence | Learning content co data that va review duoc | Logic review qua phuc tap qua som |
| FEAT-09 | RSS ingestion + analytics backend | Owner 1 | Owner 2, Owner 3 | P5-P6 | P1 | RSS source list, KPI list | Feed item fetch/store, extraction pipeline, analytics events, retention metrics | Co source RSS dung duoc va metric co ban | Nguon RSS khong on dinh / event khong map KPI |
| FEAT-10 | Buddy 2D asset pipeline | Owner 2 | Owner 1 | P1-P4 | P0 | Buddy state list, room progression goals, style guide | Asset 2D, room background, item, outfit phuc vu flow chinh | Buddy 2D hien thi dung state, dung room, dung reward visual trong UI | Asset ton cong, lech style, khong dong bo voi UI |
| FEAT-11 | Buddy Room 2D integration rules | Owner 2 | Owner 1 | P1-P4 | P0 | UI integration points, asset naming, room/background logic | Quy tac state image, item, background, outfit de Owner 1 gan vao UI | Asset 2D co convention ro, UI co the tich hop khong doan logic | Asset naming/structure thay doi nhieu lam vo UI |
| FEAT-12 | 2D room progression / reward visuals | Owner 2 | Owner 1 | P2-P4 | P1 | Reward milestones, room plan | Mapping reward -> background/item/outfit 2D + reward visual quality | User nhin thay tien bo bang mat trong Buddy Room 2D | Cosmetic mo khoa nhung khong tao duoc cam giac progression |
| FEAT-13 | LLM motivational dialogue for Buddy | Owner 2 | Owner 1 | P2-P5 | P1 | Context list, Buddy state, fallback templates, API key policy | LLM sinh cau noi ngan tao dong luc cho Buddy theo context, co fallback template | Buddy co message tao dong luc phu hop truoc/sau focus/break/streak va khong phu thuoc 100% vao LLM | LLM lap lai, tone lech, chi phi/latency hoac loi khong co fallback |
| FEAT-14 | Buddy 2D newsfeed panel | Owner 2 | Owner 1 | P3-P5 | P1 | Feed source plan, Buddy Room layout, UI constraints | Bang newsfeed de user luot trong khu vuc Buddy 2D, gan voi fresh content loop | User co the luot content moi ngay ngay trong Buddy Room / khu vuc Buddy 2D | Newsfeed lam roi core loop hoac bien app thanh content feed thuan |
| FEAT-15 | Buddy 3D viewer / model pipeline | Owner 3 | Owner 1 | P1-P6 | P2 | Model source, viewer route, performance targets | 3D viewer doc lap voi core flow 2D | Co the mo viewer 3D ma khong anh huong core app | 3D qua nang, model loi, load cham |
| FEAT-16 | 3D animation and fallback | Owner 3 | Owner 1 | P2-P6 | P2 | Model loading, animation source, fallback rules | idle / wave / happy animation co ban va fallback khi loi | 3D co the demo o muc co ban, loi van khong vo app | Animation loi, model khong tuong thich, performance kem |
| FEAT-17 | 3D model source / license governance | Owner 3 | Owner 1 | P1-P6 | P2 | Model source list, redistribution rules | Danh sach model 3D duoc phep dung va cach credit | Khong deploy model 3D sai license | License mo ho gay risk public demo |
| FEAT-18 | 3D optional showcase strategy | Owner 3 | Owner 1, Owner 2 | P4-P6 | P2 | Core 2D da on dinh | Cach dua 3D vao showcase ma khong chan core loop | 3D duoc dat dung vai tro P2, khong om scope | Team de dan scope sang 3D qua som |

---

## 3. Feature backlog theo phase

## Phase 1 - Weeks 1-4: Core stability and real data

### Muc tieu phase

Bien app tu demo flow thanh he thong co data that cho core loop.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P1-01 | Dung lai Dang ky / Dang nhap voi data that | P0 | User dang ky/dang nhap duoc va vao app thanh cong |
| O1-P1-02 | Dung lai Buddy Room voi data that | P0 | Buddy Room hien thi companion, progress, CTA start focus |
| O1-P1-03 | On dinh Focus Timer UI | P0 | Timer chay dung, complete/cancel ro rang |
| O1-P1-04 | On dinh Break Room UI | P0 | Break room co message, timer, CTA sang quiz |
| O1-P1-05 | Ket noi UI flow Dang nhap -> Home -> Focus -> Break -> Quiz Result | P0 | User di duoc full loop tren frontend |
| O1-P1-06 | Tao schema sessions/progress/buddy_state | P0 | Bang du lieu that cho core flow |
| O1-P1-07 | Implement focus session create/complete/cancel | P0 | API session chay duoc va co valid rule |
| O1-P1-08 | Implement progress summary | P0 | API tra XP, streak, time, session count |
| O1-P1-09 | Implement reward/streak anti-duplication | P0 | Khong cong trung reward |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P1-01 | Chot 1 buddy 2D chinh de hoan thien truoc | P0 | 1 buddy core de team tap trung |
| O2-P1-02 | Chot 5 state co ban cho Buddy 2D | P0 | idle, focus, happy, sleepy, excited |
| O2-P1-03 | Chot background room dau tien | P1 | 1 background room 2D dung duoc |
| O2-P1-04 | Chot convention item/outfit/background de Owner 1 gan vao UI | P0 | Asset structure ro rang |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P1-01 | Chot 1-2 model 3D de thu nghiem | P2 | Co danh sach model thu nghiem |
| O3-P1-02 | Kiem tra source / license 3D | P2 | Co note source/license ro |
| O3-P1-03 | Chot scope viewer 3D o muc optional | P2 | 3D khong chan core loop |

### Acceptance phase 1

- 1 user hoan thanh duoc flow that tren app.
- Khong con data tam cho Pomodoro/progress core.
- Reward va streak khong bi cong trung.

---

## Phase 2 - Weeks 5-8: Habit loop and Buddy state

### Muc tieu phase

Tao trigger ro de user quay lai moi ngay.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P2-01 | Daily Quest UI + logic | P0 | Hien 3 quest ngay va cap nhat dung |
| O1-P2-02 | Streak UI + gentle warning state | P0 | Hien streak, freeze token neu co |
| O1-P2-03 | Buddy state backend | P0 | Event hoc tap cap nhat state |
| O1-P2-04 | Streak / freeze token / anti-duplication | P0 | Streak tang dung, khong bug |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P2-01 | Hoan thien room 2D, item, outfit co ban | P1 | Buddy 2D co room/item/outfit co ban |
| O2-P2-02 | Tich hop visual progression 2D voi core UI | P1 | User thay Buddy thay doi theo progress |
| O2-P2-03 | LLM sinh cau noi tao dong luc + fallback template | P1 | Buddy co message tao dong luc theo context, co fallback khi LLM loi |
| O2-P2-04 | Phac thao newsfeed panel trong Buddy 2D | P1 | Co wireframe / layout newsfeed phu hop Buddy Room |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P2-01 | Viewer 3D co the mo doc lap | P2 | Route/viewer 3D chay duoc |
| O3-P2-02 | Idle / wave / happy 3D o muc co ban | P2 | Co animation demo co ban |
| O3-P2-03 | Fallback khi 3D load loi | P2 | 3D loi khong vo app |

### Acceptance phase 2

- User co quest ro rang moi ngay.
- Buddy phan ung ro theo hanh vi hoc.
- Co ly do quay lai ngay hom sau.

---

## Phase 3 - Weeks 9-12: Learning depth and break quiz

### Muc tieu phase

Tang gia tri hoc tap that cua san pham.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P3-01 | Break Quiz UI | P0 | Quiz nhanh trong break |
| O1-P3-02 | Review words UI | P0 | User on lai tu sai |
| O1-P3-03 | Learning dashboard UI | P1 | Hien word learned, mastery, weak topic |
| O1-P3-04 | Vocabulary bank model | P0 | Du lieu tu vung co topic/difficulty |
| O1-P3-05 | Wrong word review logic | P0 | Tu sai duoc dua vao review |
| O1-P3-06 | Quiz result persistence | P0 | Luu score, accuracy, wrong words |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P3-01 | Mo rong reward visual 2D theo hoc tap | P1 | Reward 2D co y nghia hon |
| O2-P3-02 | Them background / item unlock map voi phase hoc | P1 | Progression 2D ro rang hon |
| O2-P3-03 | Newsfeed UI cho Buddy 2D | P1 | Hien duoc danh sach content moi de user luot |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P3-01 | Toi uu model / animation 3D neu can | P2 | 3D chay muot hon |
| O3-P3-02 | Test performance 3D | P2 | Co ket qua performance check |
| O3-P3-03 | Chuan bi huong showcase 3D | P2 | 3D van la optional showcase |

### Acceptance phase 3

- Break khong con la man cho rong.
- User hoc duoc noi dung tieng Anh co y nghia.
- Progress hoc tap hien thi duoc va co tac dung.

---

## Phase 4 - Weeks 13-16: Reward, room progression, personalization

### Muc tieu phase

Bien room va Buddy thanh lich su tien bo hoc tap nhin thay duoc.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P4-01 | Reward inventory UI | P1 | Hien item/background/outfit da mo |
| O1-P4-02 | Room unlock UI | P1 | Hien room progression / locked state |
| O1-P4-03 | outfit/accessory state data | P1 | Data unlock/equipped ro rang |
| O1-P4-04 | Unlock condition engine | P1 | Dieu kien mo item/background |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P4-01 | Outfit/accessory/background 2D mo rong | P1 | Asset 2D mo rong |
| O2-P4-02 | Room progression 2D hoan chinh | P1 | Room 2D tien bo bang mat |
| O2-P4-03 | Motivational dialogue polish theo milestone | P1 | Message hay hon theo progression |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P4-01 | 3D viewer polish neu con thoi gian | P2 | Viewer on hon |
| O3-P4-02 | Them model/animation 3D thu 2 neu can | P2 | Co mo rong 3D co ban |

### Acceptance phase 4

- User thay tien bo cua Buddy va room bang mat.
- Reward co y nghia va duoc mo khoa bang hanh vi hoc that.

---

## Phase 5 - Weeks 17-20: RSS, fresh content, AI assist

### Muc tieu phase

Mang noi dung moi hang ngay vao app ma khong lam lech huong san pham.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P5-01 | RSS source management | P1 | Quan ly source RSS |
| O1-P5-02 | Feed item fetch/store | P1 | Luu item moi |
| O1-P5-03 | Extraction pipeline | P1 | Rut summary / vocab draft |
| O1-P5-04 | Source follow UI | P1 | User chon/follow source |
| O1-P5-05 | Daily feed summary UI | P1 | Hien content moi trong ngay |
| O1-P5-06 | Vocab-from-feed flow UI | P1 | Chon tu tu feed de hoc |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P5-01 | Tich hop / polish bang newsfeed trong Buddy 2D | P1 | Newsfeed trong Buddy 2D on dinh va de luot |
| O2-P5-02 | Ho tro visual cho fresh content trong room neu can | P1 | Fresh content nhin ro hon trong room |
| O2-P5-03 | AI fallback cho motivational dialogue | P1 | LLM loi van co message hop ly |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P5-01 | Giu 3D o vai tro showcase / optional | P2 | 3D khong can tro content flow |
| O3-P5-02 | Khong cho 3D can tro RSS/AI/core loop | P2 | Scope 3D van dung ranh gioi |

### Acceptance phase 5

- App co noi dung moi theo ngay.
- Noi dung moi chuyen duoc thanh hoc lieu ngan.
- AI ho tro dung muc, khong pha vo fallback.

---

## Phase 6 - Weeks 21-24: Analytics, beta, polish

### Muc tieu phase

Do luong retention va chuan bi beta test thuc te.

### Feature backlog

#### Owner 1 - Core flow + database/backend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O1-P6-01 | Onboarding polish | P1 | User moi hieu app nhanh hon |
| O1-P6-02 | Feedback prompts UI | P1 | Thu feedback trong beta |
| O1-P6-03 | Beta-friendly UX cleanup | P1 | Giam confusion va bug UI |
| O1-P6-04 | analytics events | P1 | Event map cho retention va loop |
| O1-P6-05 | retention metrics | P1 | D1/D3/D7 va completion metrics |
| O1-P6-06 | basic dashboards/logs | P1 | Team xem duoc so lieu co ban |

#### Owner 2 - Buddy 2D + frontend

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O2-P6-01 | Chot bo asset 2D final de beta test | P1 | Asset 2D final on dinh |
| O2-P6-02 | Danh sach visual bug / room bug can sua | P1 | Bug list va fix plan |
| O2-P6-03 | final polish Buddy 2D, dialogue, newsfeed panel | P1 | Buddy 2D ready cho beta |

#### Owner 3 - Buddy 3D

| Ma task | Task | Priority | Output |
| --- | --- | --- | --- |
| O3-P6-01 | Chot xem 3D co dua vao beta hay chi de demo showcase | P2 | Quyet dinh role 3D cho beta |
| O3-P6-02 | Final note ve performance / license / fallback 3D | P2 | Co note ro cho 3D |

### Acceptance phase 6

- Co the chay beta nho it nhat 7 ngay.
- Co so lieu co ban de danh gia retention.
- Team biet tinh nang nao giu chan user, tinh nang nao chua can uu tien tiep.

---

## 4. Thu tu uu tien va mo/rong scope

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

### P2 - Khong om scope neu core chua on

- 3D viewer / advanced animation
- advanced AI chat
- social / leaderboard
- voice / audio layer
- deep economy / complex cosmetics

### Quy tac mo task moi

Neu core flow fail o mot trong cac diem sau thi khong mo task moi ngoai P0:

- User khong hoan thanh duoc 1 focus loop.
- Reward cong sai.
- Progress khong luu.
- Buddy state khong doi dung.
- Break/quiz khong noi voi core loop.

---

## 5. Definition of Done cho tai lieu phan cong nay

Tai lieu duoc xem la su dung duoc khi:

- moi feature co owner chinh duy nhat
- moi phase co acceptance ro rang
- moi task co deliverable va Definition of Done kiem tra duoc
- dependencies giua frontend/backend/content/2D/3D duoc ghi ro
- team co the dua tai lieu nay de giao viec ngay ma khong can tu suy dien lai scope lon

---

## 6. Cach dung tai lieu nay

- Truoc moi phase: review lai section phase tuong ung va chot P0 truoc.
- Dau moi tuan: moi owner chon 1-3 task chinh tu backlog.
- Cuoi moi tuan: doi chieu voi acceptance criteria cua phase.
- Neu tre tien do: cat task theo phan `P2` truoc, khong cat core loop.

---

## 7. Ket luan

Cach chia nay giup team 3 nguoi van co the di xa hon MVP ma khong lo scope bi vo.

Thay vi moi nguoi om mot ngan xep frontend/backend chung chung, moi nguoi se om mot lop gia tri ro rang:

- Owner 1 giu core flow va database/backend
- Owner 2 giu Buddy 2D, frontend visual, LLM motivational dialogue va newsfeed panel
- Owner 3 giu Buddy 3D, viewer va model exploration

Neu 3 owner giu dung ownership nay trong 24 tuan, Study Buddy co kha nang di tu mot MVP demo thanh mot san pham co the beta test duoc voi nguoi dung that.
