# StudyLearn / Study Buddy

## Product Requirements Document

### Giai doan phat trien tiep theo - Roadmap 24 tuan

---

## 0. Thong tin tai lieu

| Hang muc | Noi dung |
| --- | --- |
| Ten san pham | StudyLearn / Study Buddy |
| Loai san pham | Web app ho tro hoc tap tap trung voi Pomodoro, AI Companion va game hoa |
| Doi tuong chinh | Sinh vien dai hoc, nguoi hoc tre tuoi de mat tap trung |
| Linh vuc trong tam | Hoc tieng Anh, Pomodoro, micro-learning, habit loop |
| Khung thoi gian | 24 tuan sau giai doan MVP |
| Muc tieu tai lieu | Chot PRD chien luoc cho giai doan phat trien tiep theo de team va mentor cung dung |

### 0.1 Muc tieu lan chinh sua

PRD nay duoc tao moi de:

1. Ke thua huong `focus-first` cua MVP nhung mo rong thanh lo trinh 24 tuan.
2. Chot Study Buddy la `focus-first learning companion`.
3. Giu Pomodoro va habit loop lam loi san pham.
4. Dua Buddy, reward, room progression, RSS va AI thanh cac lop ho tro tang retention.
5. Chia ro product direction, roadmap, feature strategy va execution frame de team co the trien khai theo phase.
6. Giup mentor nhin thay duoc huong phat trien dai hon sau MVP thay vi chi nhin tung tinh nang roi rac.

---

## 1. Tom tat dieu hanh

StudyLearn / Study Buddy se buoc sang giai doan phat trien tiep theo voi muc tieu khong chi la demo duoc mot flow Pomodoro co quiz, ma tro thanh mot learning companion giup nguoi hoc:

- bat dau hoc de hon
- duy tri tap trung lau hon
- hoc tieng Anh deu hon moi ngay
- quay lai app thuong xuyen thong qua Buddy, reward va noi dung moi

Gia tri cot loi cua giai doan tiep theo van duoc giu nguyen:

`Bat dau focus -> hoan thanh Pomodoro -> nghi voi Buddy / lam break quiz -> nhan reward -> Buddy tien bo -> quay lai hoc ngay mai`

Diem nang cap cua giai doan 24 tuan la:

- du lieu hoc tap that va progress that
- Buddy state va habit loop ro rang hon
- daily quest va streak co y nghia hon
- room progression va unlock reward de tang dong luc
- noi dung hoc moi theo ngay thong qua RSS va AI assist co fallback
- analytics va beta test de danh gia kha nang giu chan nguoi dung

Thong diep san pham cho giai doan tiep theo:
`Tap trung de hon, hoc deu hon, va lon len cung Buddy moi ngay.`

---

## 2. Van de can tiep tuc giai quyet

### 2.1 Pain points hien tai

Sau MVP, van de khong con chi la "co lam duoc flow hay khong", ma la:

- user co the dung app mot lan nhung chua co ly do quay lai ngay hom sau
- Pomodoro va micro-learning van co nguy co bi cam nhan la hai khoi tach roi nhau
- neu khong co noi dung moi, user de chan sau vai ngay su dung
- Buddy neu chi la visual se khong tao duoc dong luc dai han
- game hoa neu lam khong dung huong se thanh distraction thay vi ho tro hoc tap

### 2.2 Co hoi san pham

Giai doan tiep theo co co hoi day manh ba lop khac biet cua san pham:

1. `Focus system`: Pomodoro, break, valid session, progress tracking.
2. `Learning system`: vocabulary, review, break quiz, fresh content.
3. `Companion retention system`: Buddy state, daily quest, reward, room progression, story, habit loop.

Neu ket hop tot ba lop nay, Study Buddy co the khac biet ro hon so voi:

- app Pomodoro thu?n chi co dong ho
- app hoc tu vung chi co quiz/flashcard
- app game hoa nhung khong co gia tri hoc tap that

---

## 3. Tam nhin giai doan 24 tuan

### 3.1 Tam nhin

Xay dung Study Buddy thanh mot web app focus-first learning companion, trong do moi hanh vi hoc tap hop le deu nuoi duoc Buddy, mo duoc reward, cap nhat duoc progress, va tao ly do de user quay lai hoc moi ngay.

### 3.2 North star

`Tang tan suat quay lai hoc moi ngay bang mot vong lap ket hop focus, micro-learning va companion motivation.`

### 3.3 Product pillars

#### Pillar 1 - Focus and habit first

Pomodoro va thoi quen hoc hang ngay la trung tam. Moi he thong khac phai ho tro user quay lai va hoan thanh session hop le.

#### Pillar 2 - Learning-backed progression

Moi reward, room, item, story, va Buddy progression phai duoc mo khoa bang hanh vi hoc that: Pomodoro, quiz, review, vocab, daily quest.

#### Pillar 3 - Companion as emotional glue

Buddy la cau noi giua focus, break, learning va retention. Buddy khong chi la art asset ma phai co state, voice, memory nhe, va role trong vong lap thoi quen.

#### Pillar 4 - Fresh content with controlled AI

Noi dung moi theo ngay se duoc dua vao san pham thong qua RSS va AI assist, nhung AI khong duoc bien san pham thanh chatbot tu do.

### 3.4 Nguyen tac san pham

- `Focus/Habit first`: bat ky tinh nang nao cung phai giup user quay lai va hoc deu hon.
- `Do not gamify away the learning`: reward la dong luc, khong phai muc tieu cuoi.
- `Companion must react to real learning`: Buddy chi tien bo neu user hoc hoac tap trung hop le.
- `Freshness matters`: noi dung moi theo ngay la can thiet de tranh chan.
- `AI with guardrails`: AI co fallback, khong duoc la dependency duy nhat.
- `Simple systems before deep systems`: uu tien loop ro rang truoc khi mo rong economy, social hay 3D.

### 3.5 Non-goals cua giai doan nay

- Chatbot tu do giong Character.AI.
- He thong game economy phuc tap voi nhieu currency.
- 3D customization sau va animation nang.
- Social network day du trong san pham.
- Gacha / random reward phuc tap.
- Mobile native app rieng.

---

## 4. Doi tuong muc tieu

### 4.1 Persona chinh: Sinh vien can dong luc hoc deu

- 18-24 tuoi
- de mat tap trung khi tu hoc
- muon hoc tieng Anh theo cach ngan, de quay lai, it ap luc
- thich visual companion, reward nho, progression ro
- de tri hoan neu app khong tao duoc trigger quay lai

### 4.2 Persona phu: Nguoi hoc tre / self-learner

- tu hoc ngoai gio hoc/chuyen mon
- can mot app bat dau nhanh, khong qua nang
- thich cam giac moi ngay co viec nho de hoan thanh

### 4.3 Persona van hanh: Admin / mentor / giang vien

- quan ly content hoc tap co ban
- theo doi co ban duoc quality cua noi dung, quiz, source RSS
- co the dung AI de tao draft content nhung can fallback/kiem duyet

---

## 5. Dinh vi san pham sau MVP

Study Buddy o giai doan tiep theo duoc dinh vi la:

`Focus-first learning companion cho sinh vien, ket hop Pomodoro, micro-learning tieng Anh va Buddy progression de tao thoi quen hoc deu moi ngay.`

San pham khong theo duoi:

- game hoa de user choi thu?n tuy
- chatbot tro chuyen vo han
- app doc tin tuc thu?n
- app quiz thu?n

Diem khac biet can duoc giu vung:

- `Companion phat trien khi user hoc that`
- `Break tro thanh diem noi focus voi hoc nhe`
- `Noi dung moi duoc dua vao de duy tri su moi me`

---

## 6. Core loop giai doan tiep theo

1. User vao `Buddy Room`.
2. Buddy nhac mot muc tieu nho hoac daily quest.
3. User bat dau `focus session`.
4. Session hop le duoc ghi nhan va cong progress.
5. User vao `break session` va duoc de xuat `break quiz` hoac review nhe.
6. User nhan XP, coin, energy/joy/focus update cho Buddy.
7. Neu du dieu kien, user mo khoa item, background, story hoac quest bonus.
8. User thay duoc room va Buddy thay doi theo tien do hoc.
9. Hom sau user quay lai vi co streak, daily quest, item sap mo, va noi dung moi.

Core loop nay can ro hon MVP o diem:

- reward khong chi la so XP, ma phai nhin thay duoc trong Buddy va room
- break khong chi la nghi, ma la cau noi sang micro-learning
- ngay hom sau phai co trigger moi de user quay lai

---

## 7. Chien luoc tinh nang

### 7.1 Focus and habit loop strategy

Focus va habit loop la loi. Moi phase deu phai tang it nhat mot trong cac chi so sau:

- session completion
- daily return
- streak maintenance
- quest completion

Tinh nang chinh:

- Pomodoro session tracking
- valid session rule
- break reminder
- daily micro quest
- gentle streak pressure
- Buddy proactive dialogue

### 7.2 Buddy strategy

Buddy trong 24 tuan phai tien tu visual companion sang retention engine:

- co state ro rang: energy, joy, focus
- co dialogue theo context
- co reward progression
- co room progression va story arc
- co vai tro trigger user quay lai hang ngay

### 7.3 Learning strategy

Hoc tieng Anh van la pham vi chinh, nhung phai co gia tri thuc te hon:

- vocabulary bank
- review tu sai
- topic-based quiz
- break quiz 30-90 giay
- feed item tu RSS -> vocab -> quiz

### 7.4 Reward and room strategy

Reward phai nhin thay duoc va lien ket truc tiep voi Buddy:

- item
- background
- room theme
- badge
- outfit
- story chapter

Can uu tien room progression va item/background truoc 3D/animation nang.

### 7.5 RSS and AI strategy

RSS va AI duoc dua vao de tao noi dung moi, khong phai de bien app thanh news app hay chatbot.

AI chi duoc dung cho:

- summary ng?n
- vocab suggestion
- quiz draft
- companion dialogue
- example sentence support

Va phai co fallback template/noi dung noi bo.

---

## 8. Roadmap 24 tuan

### Phase 1 - Weeks 1-4: Core stability and real data

#### Muc tieu

Bien app tu demo flow thanh he thong co du lieu that, luu progress that, va vong lap hoc lien mach hon.

#### Outcome can dat

- Supabase schema on dinh cho focus, learning, progress, Buddy state.
- Pomodoro, quiz, reward va progress duoc dong bo that.
- Buddy Room va flow focus -> break -> quiz hoat dong voi data that.
- User reload app van giu duoc progress.

#### Exit criteria

- Hoan thanh duoc 1 loop hoc that tren app.
- Khong con data tam cho core flow.
- Khong cong trung reward/streak/session.

### Phase 2 - Weeks 5-8: Habit loop and Buddy state

#### Muc tieu

Tao ly do de user quay lai moi ngay.

#### Outcome can dat

- Buddy co 3 chi so song: Energy, Joy, Focus.
- Daily Micro Quest hoat dong.
- Buddy proactive dialogue theo context.
- Streak va freeze token/gentle recovery co logic ro.

#### Exit criteria

- User vao app biet ngay hom nay can lam gi.
- Buddy phan ung ro sau focus, quiz, break, bo lo session.
- Co trigger hop ly de user quay lai ngay hom sau.

### Phase 3 - Weeks 9-12: Learning depth and break quiz

#### Muc tieu

Tang gia tri hoc tap that, khong chi dua vao quiz mau.

#### Outcome can dat

- Vocabulary bank va review state ton tai.
- Tu sai duoc dua lai vao review.
- Break Quiz 30-90 giay hoat dong.
- Learning progress dashboard duoc cap nhat.

#### Exit criteria

- User khong chi focus ma con hoc duoc noi dung tieng Anh co y nghia.
- Break tro thanh diem noi tu nhien sang micro-learning.

### Phase 4 - Weeks 13-16: Rewards, room progression, personalization

#### Muc tieu

Bien Buddy Room thanh visual evidence cua tien bo hoc tap.

#### Outcome can dat

- Reward system mo khoa item, background, outfit, badge.
- Room progression co it nhat 3-5 moc ro rang.
- Story arc cho Buddy duoc mo theo milestone hoc.
- Personalization co y nghia nhung khong phuc tap hoa economy.

#### Exit criteria

- User thay duoc su tien bo cua Buddy va room.
- Reward khong bi cam nhan la random hay vo nghia.

### Phase 5 - Weeks 17-20: Fresh content via RSS and controlled AI

#### Muc tieu

Mang noi dung moi hang ngay vao san pham de tranh nha chan.

#### Outcome can dat

- User follow duoc 1 so RSS source.
- Feed item duoc bien thanh summary + vocabulary + quiz.
- AI assist duoc dung de ho tro summary/vocab/quiz voi fallback ro.

#### Exit criteria

- Moi ngay app co kha nang cung cap content moi.
- User co ly do mo app khong chi vi dong ho Pomodoro.

### Phase 6 - Weeks 21-24: Analytics, beta launch, polish

#### Muc tieu

Do luong kha nang giu chan va chuan bi cho beta.

#### Outcome can dat

- Co analytics cho loop hoc tap va retention.
- Co user testing / soft launch trong lop hoac nhom nho.
- Co danh sach polish UX cuoi ky.
- Co release candidate hoac beta co the demo dai hon.

#### Exit criteria

- Team co so lieu co ban de biet feature nao giu chan nguoi dung.
- App co the dua cho nhom nguoi dung that test trong 7 ngay tro len.

---

## 9. Uu tien tinh nang

### P0 - Bat buoc trong lo trinh 24 tuan

- focus flow lien mach
- real data va progress persistence
- buddy state
- daily quest
- valid reward/streak logic
- reward co ban
- dashboard co nghia
- integrated break quiz

### P1 - Nen co

- room progression
- unlock item/background/outfit
- proactive Buddy dialogue
- RSS MVP
- AI assist co fallback
- story chapter

### P2 - Co thoi gian thi lam

- 3D polish
- advanced AI chat
- social/leaderboard
- audio/voice layer
- deep economy

---

## 10. KPI va success metrics

### KPI xuyen suot

- session completion rate
- Pomodoro completion count
- daily active learning users
- D1 / D3 / D7 retention
- daily quest completion rate
- break quiz participation rate
- streak maintenance rate
- average vocab learned per active user

### KPI theo phase

#### Phase 1

- user co the hoan thanh 1 loop hoc that
- progress duoc luu sau reload
- reward khong cong trung

#### Phase 2

- daily quest completion > 40% trong test noi bo
- co user quay lai 2-3 ngay lien tiep
- Buddy state thay doi ro va de hieu

#### Phase 3

- user tham gia break quiz sau focus session
- accuracy va tu sai duoc ghi nhan duoc
- dashboard cho thay duoc tien bo hoc tap that

#### Phase 4

- it nhat 3 reward unlock duoc trong thoi gian test
- room/background progression duoc user nhan thay
- user co dong luc mo item tiep theo

#### Phase 5

- co it nhat 3 source RSS kha dung
- user co the hoc tu noi dung moi trong ngay
- AI support khong lam vo fallback flow

#### Phase 6

- co beta test nho 7 ngay tro len
- co retention data de danh gia giai doan tiep theo
- mentor co the nhin thay huong san pham ro rang hon MVP

---

## 11. AI boundary va guardrails

AI trong giai doan tiep theo phai bi gioi han ro:

### AI duoc dung cho

- companion dialogue theo context
- summary ngan cua feed item
- goi y vocabulary tu article
- tao draft quiz co kiem duyet
- support example sentence hoac explanation ngan

### AI khong duoc dung cho

- chat tu do vo han voi user
- thay the toan bo learning content
- auto publish content khong qua fallback/validation
- tro thanh dependency bat buoc cho core loop

### Nguyen tac fallback

- Neu AI loi, app van phai chay duoc voi template/rule-based/noi dung co san.
- Core loop focus -> break -> quiz -> reward khong duoc phu thuoc vao AI realtime.

---

## 12. Risk va cut-scope order

### Rui ro chinh

- Om scope qua nhieu tinh nang cung luc.
- Game hoa vuot qua muc ho tro hoc tap.
- RSS / AI phuc tap hoa he thong qua som.
- Asset va personalization ton nhieu cong hon du kien.
- Analytics va beta den muon nen khong do duoc retention.

### Thu tu cat scope neu tre tien do

1. 3D polish va advanced animation.
2. social / leaderboard.
3. deep economy va reward phuc tap.
4. voice/audio features.
5. advanced AI chat.
6. room cosmetics nang.
7. RSS scale lon.

Khong cat:

- Pomodoro core
- habit loop core
- Buddy state core
- reward core gan voi hoc tap
- progress/core tracking
- break quiz / micro-learning bridge

---

## 13. Execution frame cho team

### Nhom phan viec goi y

#### Track 1 - Backend / Data

- Supabase schema
- Pomodoro tracking
- progress persistence
- buddy state update
- RSS processing
- analytics events

#### Track 2 - Core Frontend Flow

- Buddy Room
- Focus flow
- Break flow
- Quiz flow
- Dashboard
- responsive + polish

#### Track 3 - Companion and Retention

- Buddy state UI
- daily quest
- reward unlock
- room progression
- dialogue templates
- story progression

#### Track 4 - Learning and Content

- vocabulary bank
- review logic
- break quiz
- feed item -> vocab -> quiz
- AI assist co fallback

### Nguyen tac van hanh

- Moi phase can co deliverable demo duoc.
- Moi feature moi phai tra loi duoc cau hoi: no phuc vu focus, learning hay retention?
- Neu mot feature khong giup duoc 1 trong 3 tru cot do thi khong duoc uu tien trong 24 tuan nay.

---

## 14. Tieu chi nghiem thu cua PRD nay

PRD giai doan tiep theo duoc xem la dat neu:

- co phan biet ro giua PRD MVP va PRD next-stage
- co roadmap 24 tuan ro rang, khong mau thuan
- co thu tu uu tien, khong liet ke tinh nang ngang hang khong trong tam
- co KPI va exit criteria cho tung phase
- mentor doc co the hieu huong phat trien tong the
- team doc co the chia viec va quyet dinh cat scope khi can

---

## 15. Ket luan chien luoc

Huong phat trien tiep theo cua Study Buddy khong phai la them that nhieu tinh nang moi khong lien ket, ma la lam manh hon vong lap:

`Focus -> Learning -> Buddy progression -> Reward -> Return tomorrow`

Neu MVP da chung minh duoc app co the chay flow co ban, thi giai doan 24 tuan tiep theo phai chung minh duoc app co the giu chan user va tao thoi quen hoc tap that.

Do do, moi quyet dinh san pham trong 24 tuan toi can duoc danh gia theo ba cau hoi:

1. Tinh nang nay co giup user bat dau hoc de hon khong?
2. Tinh nang nay co giup user hoc deu hon khong?
3. Tinh nang nay co giup user quay lai ngay mai khong?

Neu cau tra loi la co, tinh nang do phu hop voi huong Study Buddy giai doan tiep theo.
