# Plan Owner 2 - Buddy 2D + Frontend trong roadmap 24 tuan

## Summary

- Owner 2 phu trach lop trai nghiem nhin-thay-duoc cua Buddy: `Buddy 2D`, `room/background/item/outfit`, `motivational dialogue`, va toan bo feature `newsfeed` o muc frontend feature.
- Muc tieu khong phai la "ve asset cho dep" don thuan, ma la lam Buddy 2D tro thanh lop retention chinh ho tro core loop:
  - user vao app thay Buddy song dong
  - Buddy phan ung theo context hoc
  - room va reward cho thay tien bo bang mat
  - co noi dung moi de user quay lai, nhung khong chiem mat core flow
- Cach lam cua Owner 2 nen di theo thu tu:
  1. chot visual foundation va convention
  2. gan visual vao progression that
  3. them dialogue thong minh co fallback
  4. lam newsfeed end-to-end o muc frontend feature
  5. polish de beta
- Tai lieu nay giu nguyen scope cua Owner 2, nhung duoc chot ro hon de Owner 1 co the tich hop ngay ma khong can tu dien giai them.

## Public Interfaces / Ownership Boundaries

- **Owner 2 cung cap cho Owner 1**
  - convention asset 2D: buddy states, outfit, background, accessory, reward visual
  - quy tac mapping visual: state nao dung asset nao, milestone nao unlock visual nao
  - contract UI nho cho Buddy Room:
    - `state key`
    - `asset path`
    - `unlock/equip display rule`
    - `dialogue payload shape`
    - `newsfeed payload shape`
    - `newsfeed panel layout requirements`
    - `newsfeed interaction rules`
- **Owner 2 khong om**
  - logic database/backend that cho core product
  - RSS ingestion pipeline goc va source ingestion
  - auth, streak, reward engine, unlock engine
  - 3D viewer/model/license
- **Dependency chinh tu Owner 1**
  - `buddy_state`
  - `progress summary`
  - `reward/unlock state`
  - source data hoac endpoint cho `feed items` neu da san sang
  - context event cho dialogue: before focus, after focus, streak, reward, quiz result

## Data contract voi Owner 1

- **Owner 1 can cap cho Owner 2**
  - `buddy_state`
    - `energy`
    - `focus`
    - `motivation`
  - `active_context`
    - `room`
    - `focus`
    - `break`
    - `quiz`
    - `progress`
  - `unlock/equip state`
    - outfit dang mac
    - item dang gan
    - background dang dung
    - reward visual da mo khoa
  - `dialogue context`
    - `before_focus`
    - `after_focus`
    - `after_quiz`
    - `streak`
    - `reward_claim`
    - `comeback`
  - source feed hoac endpoint feed neu backend da san sang
- **Owner 2 tra lai Owner 1**
  - `state key -> asset path`
  - `asset anchor/canvas rule`
  - `dialogue payload shape`
  - `newsfeed payload shape`
  - `newsfeed layout constraints`
  - `newsfeed interaction rules` de Owner 1 noi action hoc phia sau neu can

## Context-to-state mapping

- Giai doan nay chot bang map toi thieu de Owner 1 render dung state 2D:
  - `room` -> `idle`
  - `focus` -> `focus`
  - `break` -> `happy`, fallback `idle`
  - `quiz` -> `focus`, fallback `happy`
  - `progress` / `reward` -> `excited`
  - `energy thap / state met` -> `sleepy`
- `sleepy` la state uu tien khi `energy` xuong thap, co the override context thong thuong.
- Neu chua co signal dac biet, fallback an toan la `idle`.

## Dialogue payload shape

- Payload toi thieu de Owner 1 cap va Owner 2 render:
  - `text`
  - `tone`
  - `source` (`llm` | `fallback`)
  - `contextKey`
  - optional `ctaLabel`
- LLM la lop nang cap, khong phai dependency bat buoc.
- Fallback template phai du de Buddy Room khong bao gio bi trong message.

## Newsfeed payload shape

- Owner 2 se lam newsfeed end-to-end o muc frontend feature, vi vay payload toi thieu can chot la:
  - `id`
  - `title`
  - `source`
  - `summary`
  - `publishedAt`
  - optional `url`
  - optional `topicTag`
  - optional `isNew`
  - optional `ctaLabel`
  - optional `learningAction` (`open_summary` | `save_vocab` | `start_quiz`)
- Frontend state cua newsfeed do Owner 2 quan ly:
  - `loading`
  - `empty`
  - `error`
  - `ready`
- Newsfeed phai phuc vu loop `Buddy Room -> content moi -> action hoc ngan`, khong tro thanh trang doc feed dai.

## Implementation Plan Theo Phase

### Phase 1 - Weeks 1-4: Visual foundation cho Buddy 2D

- **Muc tieu**
  - Chot 1 buddy 2D chinh de dua vao luong hoc that.
  - Tao nen asset convention on dinh de Owner 1 tich hop ma khong vo UI sau nay.
- **Dependency can co tu Owner 1**
  - `state key` da duoc chot
  - diem render cua Buddy trong Buddy Room
- **Task Owner 2**
  - Chot buddy chinh va bo 5 state co ban: `idle`, `focus`, `happy`, `sleepy`, `excited`
  - Chot style room dau tien: 1 background 2D dung duoc cho Buddy Room
  - Chot convention file/folder cho:
    - base buddy
    - state image
    - outfit
    - accessory/item
    - room background
    - reward preview
  - Viet mapping document nho cho Owner 1:
    - state key nao map vao asset nao
    - canvas/ratio/anchor convention
    - fallback image rule neu asset thieu
- **Deliverable**
  - 1 buddy 2D core co 5 state
  - 1 background room 2D dau tien
  - 1 convention asset structure ro rang de frontend co the gan vao UI
- **Definition of Done**
  - Buddy Room co the render 1 buddy 2D voi 5 state co ban
  - Owner 1 co the gan 5 state vao 5 context da chot ma khong phai hoi them
  - asset path, naming, ratio, anchor khong con mo ho
- **Risk can tranh**
  - asset ratio thay doi lien tuc
  - dat ten file tuy hung gay vo integration
  - state dep nhung khong phan biet ro tren UI

### Phase 2 - Weeks 5-8: Room 2D + progression visual + motivational dialogue v1

- **Muc tieu**
  - Bien Buddy Room thanh noi user thay su phan ung dau tien cua san pham.
- **Dependency can co tu Owner 1**
  - `buddy_state`
  - `dialogue context`
  - neu co, source data feed hoac endpoint feed de Owner 2 mock theo shape cuoi
- **Task Owner 2**
  - Hoan thien bo room 2D co ban:
    - item
    - outfit
    - accessory
    - layout visual de gan vao Buddy Room
  - Dinh nghia progression visual v1:
    - reward nao doi skin
    - reward nao mo background
    - reward nao them item nho
  - Lam motivational dialogue v1:
    - tao bo template fallback theo context
    - tao rule tone theo context hoc
    - tich hop LLM generation o lop prompt/template design, co fallback 100%
  - Phac thao newsfeed panel end-to-end:
    - vi tri trong Buddy Room
    - kich thuoc
    - so item toi da
    - nguyen tac `khong chiem core CTA hoc`
    - loading/empty/error/ready state
    - click item dan den action hoc ngan
- **Deliverable**
  - room 2D co buddy + item + outfit co ban
  - visual progression nhin thay duoc
  - motivational dialogue co fallback dung duoc
  - wireframe/newsfeed shell cho Buddy 2D + spec feature newsfeed
- **Definition of Done**
  - user thay Buddy thay doi theo progress co ban
  - Buddy co message theo context test duoc o it nhat 4 tinh huong:
    - vao room
    - truoc focus
    - sau focus
    - sau quiz/reward
  - neu LLM loi van co message hop ly dung tone
- **Risk can tranh**
  - dialogue hay nhung lap lai
  - LLM tone lech nhan vat
  - room qua nhieu decor lam roi CTA hoc

### Phase 3 - Weeks 9-12: Reward visual 2D + newsfeed UI

- **Muc tieu**
  - Tang chieu sau cho Buddy 2D khi learning loop da co gia tri that.
- **Dependency can co tu Owner 1**
  - `feed item payload` neu backend da san
  - neu chua co backend, Owner 2 dung mock nhung phai dung dung shape da chot
  - Co progression data co ban tu learning loop
- **Task Owner 2**
  - Mo rong reward visual theo learning progress:
    - reward hoc tap nao tao thay doi thi giac ro nhat
    - map background/item/outfit vao cac moc hoc
  - Thiet ke va hoan thien `newsfeed panel UI` trong Buddy 2D:
    - danh sach content moi
    - visual hierarchy
    - item card/toast nho
    - trang thai empty/loading/error
  - Tu chiu trach nhiem frontend feature cho newsfeed:
    - fetch/feed state
    - local state
    - selected item neu can
    - click item -> action hoc ngan
  - Chot quy tac newsfeed `nho, nhanh, luot duoc`:
    - khong bien room thanh feed reader
    - uu tien 1-3 item moi nhat
- **Deliverable**
  - reward visual 2D gan voi hoc tap, khong chi la cosmetic ngau nhien
  - newsfeed feature frontend hoan chinh de co the nhan data that hoac mock cung mot shape
- **Definition of Done**
  - user nhin room la thay duoc `co tien bo`
  - newsfeed co loading/empty/error/ready va hien duoc danh sach content moi ma khong che core loop
  - panel khong day CTA hoc ra khoi viewport chinh
  - click item khong bi dead-end
- **Risk can tranh**
  - visual reward khong lien quan hanh vi hoc
  - newsfeed hut su chu y qua muc
  - UI room bi chat vi them panel moi

### Phase 4 - Weeks 13-16: Personalization 2D hoan chinh

- **Muc tieu**
  - Bien Buddy Room thanh lich su tien bo mang tinh ca nhan.
- **Dependency can co tu Owner 1**
  - `unlock/equip state`
- **Task Owner 2**
  - Mo rong outfit / accessory / background 2D
  - Hoan thien room progression 2D:
    - milestone room
    - visual layering rule
    - reward preview trong room
  - Polish motivational dialogue theo milestone:
    - streak milestone
    - unlock milestone
    - reward claim
    - comeback after gap
- **Deliverable**
  - room progression 2D hoan chinh o muc P1
  - bo visual personalization co y nghia
  - dialogue co `cam giac tien bo`, khong con generic
- **Definition of Done**
  - user co the nhin Buddy Room va thay su khac nhau giua user moi / user da tien bo
  - milestone visual va milestone dialogue khop voi unlock state that
- **Risk can tranh**
  - too many cosmetics khong co logic
  - milestone message chung chung
  - visual layering xung dot voi integration frontend

### Phase 5 - Weeks 17-20: Newsfeed polish + AI fallback

- **Muc tieu**
  - Dua content moi vao Buddy 2D ma van giu focus-first.
- **Dependency can co tu Owner 1**
  - `RSS item` neu backend da san sang
  - `AI/fallback source state`
- **Task Owner 2**
  - Polish newsfeed panel voi du lieu that:
    - card density
    - scanability
    - click target
    - fallback khi khong co feed moi
  - Ho tro visual cho fresh content trong room neu can:
    - badge `new`
    - subtle highlight
    - khong dung flashy qua muc
  - Hoan thien AI fallback cho motivational dialogue:
    - tone consistent theo buddy
    - fallback template theo context
    - khong de room im lang khi AI loi
  - Chot frontend behavior cua newsfeed khi co du lieu that:
    - refresh
    - retry
    - selected item
    - action hoc sau khi click
- **Deliverable**
  - newsfeed trong Buddy 2D on dinh va de luot o muc feature hoan chinh
  - dialogue AI/fallback nhat quan
- **Definition of Done**
  - app co content moi trong room ma user van thay CTA hoc ro rang
  - LLM loi van co fallback hien thi dung tone va dung context
- **Risk can tranh**
  - room bien thanh content feed
  - AI output dai/lech tone
  - fallback nghe qua may moc

### Phase 6 - Weeks 21-24: Beta polish cho Owner 2

- **Muc tieu**
  - Chot Buddy 2D thanh lop visual san sang cho beta.
- **Dependency can co tu Owner 1**
  - danh sach bug/analytics feedback lien quan room 2D
- **Task Owner 2**
  - Chot bo asset 2D final
  - Lap visual bug list cho:
    - room
    - outfit/item
    - dialogue bubble
    - reward preview
    - newsfeed panel
  - Final polish:
    - spacing
    - responsive
    - state switching
    - visual consistency
    - readability cua quote/newsfeed
- **Deliverable**
  - Buddy 2D ready cho beta test
  - visual bug list + fix plan
- **Definition of Done**
  - room 2D va dialogue/newsfeed khong vo layout tren desktop/mobile co ban
  - Buddy state, item, dialogue, newsfeed chay on dinh trong beta loop co ban
  - co 1 ban final co the demo lien tuc
- **Risk can tranh**
  - polish qua muon khi bug integration con nhieu
  - asset final chua freeze lam Owner 1 kho chot beta

## Test Plan cho Owner 2

- **Doc review**
  - doc rieng file Owner 2 phai hieu ngay:
    - Owner 1 can dua gi
    - Owner 2 tra gi
    - context nao dung state nao
    - dialogue/newsfeed can payload gi
- **Consistency review**
  - khong mau thuan voi:
    - `docs/phan-cong-feature-24-weeks.md`
    - `docs/PRD-next-phase-24-weeks.md`
  - khong con mo ho giua `joy` trong PRD va `motivation` trong plan Owner 2
- **Asset / visual**
  - moi state 2D render dung, khong vo khung
  - outfit/item/background khong lech anchor
  - reward visual preview khop voi room thuc te
- **Dialogue**
  - co message phu hop theo context
  - LLM loi van co fallback
  - tone nhat quan voi buddy
- **Newsfeed**
  - loading / empty / error / ready state day du
  - panel khong day CTA hoc xuong qua sau
  - content moi scan duoc trong vai giay
  - click item dan toi action hoc ngan, khong bi dead-end
- **Integration**
  - state asset convention khop voi frontend
  - progression visual khop unlock state
  - responsive khong vo room tren man hinh nho
- **Implementability review**
  - implementer co the bat dau Phase 1 ma khong can hoi them:
    - luc nao render `idle/focus/happy/sleepy/excited`
    - data toi thieu de hien dialogue
    - data toi thieu de hien newsfeed
    - frontend state cua newsfeed se duoc quan ly ra sao
    - fallback khi thieu data

## Assumptions

- Chi sua file plan rieng cua Owner 2, khong mo rong scope sang tai lieu khac.
- Giai doan nay chua them field `joy` moi; Owner 2 se dung `motivation` nhu chi so cam xuc/joy o lop presentation.
- Neu sau nay backend them `joy` rieng thi mapping se doi o phase sau, khong anh huong asset structure da chot.
- `sleepy` duoc xem la state override khi energy thap, vi day la cach dua state thu 5 vao loop that ma khong tao context moi.
- `break` mac dinh dung `happy`, `quiz` mac dinh dung `focus`, tru khi Owner 1 sau nay cung cap signal chi tiet hon.
- Newsfeed la feature do Owner 2 lam end-to-end o muc frontend feature; Owner 1 chi can cap source data hoac endpoint khi san sang.
