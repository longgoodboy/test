# Brainstorm y tuong phat trien Study Buddy

Nguon dau vao: ghi chu trao doi voi mentor trong `D:\take note.md`.
Ngay tao: 2026-06-11.

## 1. Huong san pham nen uu tien

San pham hien tai co 3 tru cot: Pomodoro, on tap/hoc tieng Anh, va nhan vat ao 2D/3D. Van de chinh mentor chi ra la cac phan nay dang hoi tach roi, nen huong brainstorm tot nhat khong phai them mini game rieng le ngay lap tuc, ma la bien nhan vat ao thanh cau noi giua tap trung, nghi ngan, va hoc tap.

De xuat dinh vi ngan gon:

> Study Buddy la ban dong hanh hoc tap: nguoi dung tap trung bang Pomodoro, hoc tu moi moi ngay, va cham soc/mo khoa nhan vat bang tien do hoc that.

## 2. Danh gia cac y tuong da thao luan

| Y tuong | Do kha thi | Gia tri san pham | Rui ro | Ket luan |
|---|---:|---:|---|---|
| Dua du lieu Pomodoro len Supabase | Cao | Cao | Can thiet ke bang session/history ro rang | Nen lam ngay, vi la nen tang cho thong ke, reward va habit loop |
| Them mini game luc nghi | Trung binh | Trung binh | De lam loang san pham, nguoi dung choi xong quen hoc | Khong uu tien MVP; chi nen lam neu mini game gan truc tiep voi tu vung/nhan vat |
| Focus mode giao dien gon hon | Cao | Cao | Can dieu chinh UI/UX nhung khong qua phuc tap | Nen uu tien cao; giam cam giac roi va giup san pham trong chuyen nghiep hon |
| Nhan vat chu dong chao/tuong tac | Cao | Cao | Can logic thoi diem va noi dung cau noi de tranh lap | Nen lam som; day la cach tang cam giac nhan vat song ma it ton cong |
| Dung LLM sinh hoi thoai | Trung binh | Cao | Ton chi phi, cham, can safety/filter, can fallback | Nen lam phien ban lai: template truoc, LLM sau khi on dinh |
| Noi dung moi hang ngay/newsfeed/RSS | Trung binh | Cao | Can xu ly nguon tin, ngon ngu, chat luong, ban quyen/tom tat | Rat dang lam, nhung nen bat dau nho bang RSS + tu vung goi y |
| Follow nguon RSS de hoc tu vung | Trung binh | Cao | Can parser, job cap nhat, UI follow source | Y tuong tot nhat de noi hoc tieng Anh voi noi dung moi |
| Habit loop trigger-action-reward | Cao | Rat cao | Neu trigger qua gay ap luc co the phan tac dung | Nen thiet ke lam khung cho moi tinh nang |
| Nuoi nhan vat/mo khoa do | Cao | Rat cao | Can can bang reward, tranh pay-to-win/qua tre con | Nen la core gamification cua du an |
| Nhan vat chet neu khong hoc | Trung binh | Cao nhung nhay cam | Co the lam nguoi dung kho chiu, guilt-based retention | Khong nen dung chu chet; nen doi thanh met, ngu, dong bang, can cham soc |
| Tham khao Character.AI/companion app | Cao | Trung binh-Cao | De bi lech sang app chat thay vi hoc tap | Nen tham khao ve personality/story, khong copy mo hinh chat thuan tuy |

## 3. Cac y tuong nen dua vao backlog

### 3.1. Habit Loop Core: Hoc de cham soc Buddy

- Trigger: Buddy co trang thai ro rang: Nang luong, Niem vui, Tap trung.
- Action: hoc 1-5 tu, hoan thanh 1 Pomodoro, lam 1 quiz ngan, hoac doc 1 ban tin ngan.
- Reward: Buddy hoi phuc nang luong, tang diem than thiet, mo khoa item/background/dialogue.
- Anticipation: moi ngay co qua nho, cau chuyen moi, hoac item dang sap mo khoa.

Kha thi: cao. Co the lam bang state don gian trong Supabase, khong can AI phuc tap ngay.

### 3.2. Focus Mode: Mot man hinh, mot Buddy, mot viec can lam

Man hinh focus nen co:

- Timer Pomodoro lon, it nut phu.
- Buddy 2D/3D la trung tam.
- Mot cau goi y cua Buddy theo ngu canh: bat dau hoc, sap nghi, nghi xong, quay lai hoc.
- Nut hanh dong chinh duy nhat: `Start Focus`, `Take a Break`, `Review 3 Words`, `Feed Buddy`.

Kha thi: cao. Tac dong UX lon, phu hop gop y mentor.

### 3.3. Buddy chu dong tuong tac theo ngu canh

Cac trigger nen co:

- Lan dau vao app trong ngay: Buddy chao va goi y muc tieu nho.
- Sau khi hoan thanh Pomodoro: Buddy khen va de xuat quiz 1 phut.
- Khi break bat dau: Buddy goi y nghi dung cach, khong scroll qua lau.
- Khi nguoi dung vang mat lau: Buddy nhac nhe nhe nhang.
- Khi streak sap mat: Buddy bao minh sap het nang luong, hoc 1 tu nua thoi.

Kha thi: cao neu dung template; trung binh neu dung LLM real-time.

### 3.4. RSS Learning Feed

Nguoi dung follow cac nguon nhu BBC Learning English, VOA Learning English, The Verge, TechCrunch, hoac nguon tin phu hop trinh do. He thong lay bai moi, cat thanh ban tin ngan, trich 5-10 tu vung, va bien thanh quiz.

Luong trai nghiem:

1. Buddy noi: Hom nay co mot tin ngan ve AI, minh chon 5 tu moi cho ban.
2. Nguoi dung doc tom tat 3-5 cau.
3. Chon tu muon hoc.
4. Lam quiz nhanh.
5. Buddy nhan XP/nang luong/item.

Kha thi: trung binh. Nen lam MVP voi RSS co san + parse client/server don gian, chua can ca he thong newsfeed lon.

### 3.5. Reward/Mo khoa item

Item nen gan voi hoc tap:

- Trang phuc: mo khi dat streak 3/7/14 ngay.
- Background phong hoc: mo khi hoan thanh tong 10/25/50 Pomodoro.
- Emotion/animation: mo khi hoc du so tu.
- Story chapter: mo khi hoan thanh chuoi nhiem vu.
- Pet accessory: mo khi quay lai dung app nhieu ngay lien tiep.

Kha thi: cao neu dung asset don gian. Nen uu tien item nho va background truoc, 3D animation sau.

## 4. Y tuong moi de can nhac

### 4.1. Daily Micro Quest

Moi ngay Buddy dua 3 nhiem vu nho:

- Hoan thanh 1 Pomodoro.
- Hoc 3 tu tu tin moi.
- Lam 1 quiz 60 giay.

Neu xong ca 3, Buddy nhan daily care bonus. Day la cach ro rang de tao habit loop ma khong can mini game rieng.

### 4.2. Break Quiz thay cho Mini Game

Thay vi mini game giai tri thun, break co the la game cuc ngan 30-90 giay:

- Chon nghia dung cua tu.
- Noi cap tu-dinh nghia.
- Dien tu vao cau trong ban tin.
- Catch the word: click tu dung roi Buddy nhan nang luong.

Gia tri: vua giai lao vua hoc, khong lam tach roi Pomodoro va on tap.

### 4.3. Mood-based Buddy Dialogue

Buddy co personality va trang thai anh huong cau noi:

- Nang luong thap: noi cham, can duoc hoc 1 tu de hoi phuc.
- Vui ve: khen nguoi dung, goi y muc tieu cao hon.
- Tap trung cao: it noi hon, chi hien cau ngan.
- Break mode: noi than thien, khuyen dung giay mat/di lai.

Kha thi: cao voi template dialogue theo state.

### 4.4. Memory cua Buddy

Buddy nho cac moc hoc tap:

- Hom qua ban hoc 7 tu ve AI, hom nay minh on lai 2 tu nhe?
- Ban hay hoc vao buoi toi, minh da chuan bi mot session ngan.
- Tu nay ban sai 3 lan, minh se dua vao quiz nhe.

Gia tri rat cao vi tao cam giac dong hanh ca nhan hoa. Can database tien do hoc.

### 4.5. Streak nhan van hon: khong phat qua nang

Thay vi de Buddy chet, dung cac trang thai it tieu cuc hon:

- Buddy buon ngu / can sac pin.
- Cay trong phong heo nhe.
- Can 1 tu moi de bat den phong hoc.
- Streak co freeze token de tranh lam nguoi dung nan khi bo lo.

Nen tranh co che gay toi loi qua manh, vi app hoc tap can giu cam giac tich cuc.

### 4.6. Study Room Progression

Nguoi dung xay phong cho Buddy bang viec hoc:

- Ban hoc, den, ke sach, poster, cua so, cay canh.
- Moi item co dieu kien mo khoa ro rang.
- Phong tro thanh lich su tien bo hoc tap truc quan.

Kha thi: cao voi 2D; trung binh voi 3D. Nen lam 2D room truoc.

### 4.7. Character Story Arc

Moi Buddy co mot mini story:

- Buddy la ban dong hanh muon tro thanh polyglot assistant.
- Moi tu nguoi dung hoc giup Buddy mo mot ky uc/cau chuyen.
- Moi 7 ngay mo 1 chapter ngan.

Gia tri: hoc tu Character.AI o phan story/personality, nhung van giu core hoc tap.

### 4.8. Social Soft Launch trong lop

Khi database on hon, gui link cho ban trong lop test voi mot event 3 ngay:

- Ai giu streak 3 ngay nhan item gioi han.
- Bang xep hang nhe: tong Pomodoro, tong tu hoc.
- Thu feedback nhanh sau moi ngay.

Kha thi: trung binh. Nen lam sau khi tracking va bug chinh on dinh.

## 5. MVP de xuat trong 1-2 tuan

Neu can chon it tinh nang nhung co tac dong lon, nen uu tien:

1. Dua Pomodoro/session/word progress len Supabase.
2. Tao Focus Mode gon, Buddy la trung tam.
3. Them Buddy proactive dialogue bang template theo ngu canh.
4. Them Daily Micro Quest: 1 Pomodoro + 3 tu + 1 quiz.
5. Them 3 chi so Buddy: Energy, Joy, Focus.
6. Reward don gian: XP, streak, mo khoa 3-5 item/background.

Chua nen uu tien:

- Mini game phuc tap khong lien quan hoc tap.
- Chat LLM real-time day du.
- Newsfeed lon nhu TikTok.
- 3D animation qua nhieu neu chua on dinh core loop.

## 6. Mo hinh du lieu goi y

Cac bang/toan tu nen co neu dung Supabase:

- `pomodoro_sessions`: user_id, start_time, end_time, duration, status, focus_score.
- `learned_words`: user_id, word, meaning, source, mastery_level, next_review_at.
- `daily_quests`: user_id, date, quest_type, target, progress, completed_at.
- `buddy_state`: user_id, energy, joy, focus, level, xp, streak_count, updated_at.
- `unlocked_items`: user_id, item_id, unlocked_at, source_reason.
- `rss_sources`: id, name, url, topic, level, enabled.
- `feed_items`: source_id, title, url, summary, published_at, extracted_words.

## 7. Phan viec goi y cho nhom

- Thanh vien A: Supabase schema + Pomodoro sync + progress tracking.
- Thanh vien B: Focus Mode UI + Buddy state display.
- Thanh vien C: Daily Quest + reward/unlock logic.
- Thanh vien D: RSS MVP + trich tu vung + quiz ngan.
- Ca nhom: test user flow 1 ngay hoc that va ghi lai diem bi roi.

## 8. Tieu chi thanh cong

Trong demo tiep theo, nen chung minh duoc:

- Pomodoro va hoc tap khong con tach roi: hoan thanh Pomodoro dan den quiz/reward.
- Buddy chu dong noi/chao/nhac nguoi dung theo ngu canh.
- Nguoi dung co ly do quay lai moi ngay: daily quest, streak, item sap mo khoa.
- Co it nhat mot nguon noi dung moi hang ngay hoac co ke hoach RSS ro rang.
- Database luu duoc tien do that, khong con data tam cho core feature.

## 9. Ket luan uu tien

Y tuong manh nhat khong phai them game, ma la tao mot vong lap:

> Buddy can duoc cham soc -> nguoi dung hoc/tap trung -> Buddy tot hon/mo khoa noi dung -> nguoi dung mong quay lai ngay mai.

Neu lam dung, nhan vat ao khong chi la trang tri ma tro thanh dong co giu chan nguoi dung va noi Pomodoro voi hoc tieng Anh.
