# Steps Owner 2 - Buddy 2D + Frontend theo tung phase

Tai lieu nay la bang task thuc thi cho Owner 2 trong roadmap 24 tuan.

Tai lieu goc lien quan:
- `docs/plan-owner-2-buddy-2d-24-weeks.md`
- `docs/phan-cong-feature-24-weeks.md`
- `docs/PRD-next-phase-24-weeks.md`

Nguyen tac dung file nay:
- Moi phase chi om task phu hop voi dependency da san sang tu Owner 1.
- Moi task phai co output ro rang, test duoc, demo duoc.
- Neu core loop cua Owner 1 dang do vo, uu tien task convention, fallback, va polish an toan truoc.
- Khong mo rong sang backend core, RSS ingestion goc, auth, hoac 3D.
- Newsfeed la feature Owner 2 se lam end-to-end o muc frontend feature, gom UI, state, fetch behavior, va click-to-learning flow.

---

## Phase 1 - Weeks 1-4

### Muc tieu phase

Chot visual foundation cho Buddy 2D de Owner 1 co the gan ngay vao Buddy Room.

### Dependency can co tu Owner 1

- Da chot `state key`
- Da co diem render Buddy trong Buddy Room
- Da co buddy chinh can hoan thien truoc

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S1-01 | Chot buddy 2D chinh cho giai doan dau | Ten buddy chinh + ly do chon | Owner 1 | P0 | Team dong y chi tap trung 1 buddy de tich hop |
| O2-S1-02 | Chot 5 state co ban `idle/focus/happy/sleepy/excited` | Danh sach 5 state + mo ta ngan cho tung state | Owner 1 | P0 | Owner 1 hieu luc nao can goi state nao |
| O2-S1-03 | Chot convention folder/file asset | Cau truc thu muc cho base/state/outfit/item/background/reward-preview | Owner 1 | P0 | Asset naming va path duoc chot, khong con mo ho |
| O2-S1-04 | Chot canvas, ratio, anchor rule | Doc ngan ve ti le khung, diem canh, padding an toan | Owner 1 | P0 | Owner 1 co the render asset ma khong can doan anchor |
| O2-S1-05 | Tao background room 2D dau tien | 1 background room co the dung trong Buddy Room | Tu lam | P1 | Background khong vo layout va hop style buddy |
| O2-S1-06 | Tao mapping `context -> state` v1 | Bang map room/focus/break/quiz/progress -> state | Owner 1 | P0 | Owner 1 co the gan 5 state vao 5 context da chot |
| O2-S1-07 | Tao asset preview board | 1 bang preview tong hop state + background + note | Tu lam | P1 | Nhin vao 1 file la review duoc asset direction |

### Checklist review phase

- [ ] Co 1 buddy chinh duoc chot
- [ ] Co 5 state co ban
- [ ] Co asset convention ro rang
- [ ] Co rule canvas/ratio/anchor
- [ ] Co 1 background room dau tien
- [ ] Co bang map `context -> state`

### Acceptance phase

- Owner 1 co the render Buddy 2D vao Buddy Room ma khong hoi them ve state, path, anchor.

---

## Phase 2 - Weeks 5-8

### Muc tieu phase

Hoan thien room 2D co ban, motivational dialogue v1, va chot khung feature newsfeed de Buddy Room co phan ung ro.

### Dependency can co tu Owner 1

- Co `buddy_state`
- Co `dialogue context`
- Co room layout co ban de gan visual
- Neu co, source data feed hoac endpoint feed de Owner 2 mock theo shape cuoi

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S2-01 | Hoan thien room 2D co ban | Room visual co buddy + background + khu dat item/outfit | Owner 1 | P1 | Room nhin ro khu buddy va khong che CTA hoc |
| O2-S2-02 | Tao item 2D co ban | 1-2 item dau tien co the gan vao room/buddy | Owner 1 | P1 | Item co preview va quy tac dat vi tri |
| O2-S2-03 | Tao outfit 2D co ban | 1 outfit hoac skin dau tien de test progression | Owner 1 | P1 | Outfit co the preview va equip o muc UI |
| O2-S2-04 | Viet fallback template cho dialogue | Bo template theo context `before_focus/after_focus/after_quiz/streak/reward_claim/comeback` | Owner 1 | P1 | Khong can LLM van co message dung duoc |
| O2-S2-05 | Chot tone guide cho Buddy | Rule tone ngan: vui, nhac nhe, khong len lop, khong dai dong | Owner 1 | P1 | Message moi deu co the doi chieu theo tone guide |
| O2-S2-06 | Thiet ke prompt framework cho LLM dialogue | Prompt skeleton + input field can thiet + output format mong muon | Owner 1 | P1 | Owner 1 co the noi API vao ma khong phai tu viet lai prompt |
| O2-S2-07 | Phac thao newsfeed panel | Wireframe vi tri, kich thuoc, so item toi da, loading/empty/error state | Owner 1 | P1 | Newsfeed khong lan vao core CTA hoc |
| O2-S2-08 | Chot spec feature newsfeed | Spec nho cho payload, state frontend, click flow, CTA, retry | Owner 1 | P1 | Newsfeed duoc dinh nghia nhu feature frontend hoan chinh, khong chi la panel UI |

### Checklist review phase

- [ ] Room 2D co ban da dung duoc
- [ ] Co item co ban
- [ ] Co outfit/skin co ban
- [ ] Co fallback template cho dialogue
- [ ] Co tone guide cho Buddy
- [ ] Co prompt framework cho LLM
- [ ] Co wireframe newsfeed panel
- [ ] Co spec feature newsfeed end-to-end

### Acceptance phase

- Buddy Room co visual phan ung co ban va message theo context it nhat 4 tinh huong test duoc.

---

## Phase 3 - Weeks 9-12

### Muc tieu phase

Mo rong reward visual va dua newsfeed vao UI + logic frontend ma khong pha core loop.

### Dependency can co tu Owner 1

- Co `feed item payload` neu backend da san
- Neu chua co backend, Owner 2 dung mock nhung phai dung dung shape da chot
- Co progression data co ban tu learning loop

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S3-01 | Map reward hoc tap vao visual 2D | Bang map reward -> background/item/outfit | Owner 1 | P1 | Reward khong con la cosmetic vo nghia |
| O2-S3-02 | Mo rong background/item theo moc hoc | 2-3 moc progression visual ro rang | Owner 1 | P1 | User nhin room la thay co tien bo |
| O2-S3-03 | Thiet ke newsfeed panel UI final v1 | UI card/list cho 1-3 item moi nhat | Owner 1 | P1 | Newsfeed de luot, khong day CTA ra khoi khung chinh |
| O2-S3-04 | Thiet ke loading/empty/error/ready cho newsfeed | 4 trang thai UI ro rang | Owner 1 | P1 | Khong co trang thai nao bi trong hoac vo layout |
| O2-S3-05 | Lam frontend state cho newsfeed | Hook/state cho loading, ready, empty, error, retry | Tu lam | P1 | Newsfeed co the chay voi mock va san sang noi data that |
| O2-S3-06 | Chot click flow cua newsfeed | Rule click item -> summary ngan / save vocab / start quiz | Owner 1 | P1 | Click item khong bi dead-end |
| O2-S3-07 | Polish dialogue bubble | Bubble de doc, khong chiem qua nhieu dien tich room | Owner 1 | P1 | Quote de doc trong desktop/mobile co ban |

### Checklist review phase

- [ ] Reward visual co y nghia hon
- [ ] Co 2-3 moc progression room ro rang
- [ ] Newsfeed UI final v1 da co
- [ ] Co loading/empty/error/ready state cho newsfeed
- [ ] Co frontend state cho newsfeed
- [ ] Co click flow khong dead-end
- [ ] Dialogue bubble doc tot

### Acceptance phase

- Newsfeed panel hien duoc content moi ma van giu focus-first, reward visual da nhin ra progression.

---

## Phase 4 - Weeks 13-16

### Muc tieu phase

Hoan thien personalization 2D va motivational dialogue theo milestone.

### Dependency can co tu Owner 1

- Co `unlock/equip state`
- Co milestone reward/streak/progress that

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S4-01 | Mo rong outfit/background/accessory | Bo asset personalization mo rong | Owner 1 | P1 | Co the nhin thay room va buddy khac nhau giua cac moc |
| O2-S4-02 | Chot visual layering rule | Rule thu tu render: background -> buddy -> outfit -> item -> effects | Owner 1 | P1 | Integration khong bi chong lech layer |
| O2-S4-03 | Tao reward preview trong room | Preview nho cho item/background/outfit sap mo | Owner 1 | P1 | User biet muc tieu tiep theo can dat |
| O2-S4-04 | Polish dialogue theo milestone | Bo message rieng cho streak, unlock, reward claim, comeback | Owner 1 | P1 | Message khong generic va khop milestone that |
| O2-S4-05 | Review visual consistency toan room | Bang review style, mau, khoang cach, icon, bubble | Tu lam | P1 | Room nhin thong nhat, khong chop va |

### Checklist review phase

- [ ] Co bo asset personalization mo rong
- [ ] Co visual layering rule
- [ ] Co reward preview trong room
- [ ] Co message milestone rieng
- [ ] Da review visual consistency

### Acceptance phase

- User co the nhin Buddy Room va thay duoc tinh ca nhan + progression thong qua unlock that.

---

## Phase 5 - Weeks 17-20

### Muc tieu phase

Polish newsfeed end-to-end va AI fallback de dua fresh content vao room mot cach an toan.

### Dependency can co tu Owner 1

- Co `RSS item` neu backend da san sang
- Co `AI/fallback source state`

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S5-01 | Polish newsfeed panel voi data that | UI final cho item that, source that, summary that | Owner 1 | P1 | Content moi de scan trong vai giay |
| O2-S5-02 | Them visual cue cho fresh content | Badge `new`, subtle highlight, quy tac nhan item moi | Owner 1 | P1 | Co noi bat vua du, khong flashy |
| O2-S5-03 | Hoan thien fallback AI dialogue | Message fallback day du cho cac context quan trong | Owner 1 | P1 | LLM loi khong lam room bi im lang |
| O2-S5-04 | Review tone cua output LLM | Rule check nhanh de loai message lech tone/qua dai | Owner 1 | P1 | Message hien thi dung phong cach buddy |
| O2-S5-05 | Hoan thien behavior cua newsfeed voi data that | Refresh, retry, selected item, state transition | Tu lam | P1 | Newsfeed chay on o muc feature frontend hoan chinh |
| O2-S5-06 | Test room khong bi bien thanh feed | Checklist focus-first khi co newsfeed | Tu lam | P1 | CTA hoc van la thanh phan noi bat nhat |

### Checklist review phase

- [ ] Newsfeed da polish voi data that
- [ ] Co visual cue cho content moi
- [ ] Co fallback AI dialogue day du
- [ ] Co rule review tone output LLM
- [ ] Co behavior refresh/retry/selected item cho newsfeed
- [ ] Da xac nhan room van focus-first

### Acceptance phase

- App co content moi trong Buddy Room, nhung user van duoc day ve core loop hoc.

---

## Phase 6 - Weeks 21-24

### Muc tieu phase

Chot ban Buddy 2D final san sang cho beta test.

### Dependency can co tu Owner 1

- Co danh sach bug/feedback/analytics lien quan room 2D

### Bang task thuc thi

| Ma task | Task | Output can nop | Phoi hop voi ai | Do uu tien | Definition of Done |
| --- | --- | --- | --- | --- | --- |
| O2-S6-01 | Chot bo asset 2D final | Folder asset final da freeze cho beta | Owner 1 | P1 | Khong con thay doi lon vao asset structure |
| O2-S6-02 | Tao visual bug list | Danh sach bug room/outfit/item/dialogue/reward/newsfeed | Owner 1 | P1 | Moi bug co muc do uu tien va huong sua |
| O2-S6-03 | Sua bug visual muc cao | Cac bug vo layout, lech state, lech anchor duoc xu ly | Owner 1 | P1 | Desktop/mobile co ban khong vo layout |
| O2-S6-04 | Final polish Buddy Room | Chinh spacing, readability, switch state, consistency | Owner 1 | P1 | Room du on de demo/beta lien tuc |
| O2-S6-05 | Tao checklist test visual cuoi | Checklist regression test cho state, dialogue, newsfeed, reward visual | Tu lam | P1 | Nguoi khac trong team co the test lai de dang |

### Checklist review phase

- [ ] Asset final da freeze
- [ ] Co visual bug list
- [ ] Bug muc cao da duoc sua
- [ ] Final polish da xong
- [ ] Co checklist regression test

### Acceptance phase

- Buddy 2D, dialogue, reward visual, room progression va newsfeed san sang cho beta nho.

---

## Bang uu tien hang tuan cho Owner 2

Moi dau tuan, Owner 2 chi nen chon 1-3 task chinh theo thu tu:

1. task unblock Owner 1 tich hop
2. task asset/state can cho core loop
3. task dialogue/newsfeed end-to-end/reward visual phuc vu retention
4. task polish chi lam khi phase dang on

Neu pha vo core loop hoac Owner 1 chua co dependency can thiet, khong mo task mo rong moi.

## Definition of Done cho file steps nay

Tai lieu nay duoc xem la dung duoc khi:
- tung phase co bang task ro rang
- moi task co output cu the
- moi task co dependency va Definition of Done
- ban co the dung tai lieu nay de tu giao viec cho chinh minh ma khong can suy dien them
