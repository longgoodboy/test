# Owner 2 Phase 1 Asset Contract

Tai lieu nay chot deliverable Phase 1 cho Owner 2 de Owner 1 co the tich hop Buddy 2D ma khong can hoi them.

## 1. Buddy 2D chinh duoc chot

- Buddy chinh cho giai doan dau: `chasam`
- Ly do chon:
  - da co asset Live2D that trong repo
  - da co skin reward `maneki`
  - da duoc gan vao `Buddy Room` va `Rewards`
  - phu hop de lam hinh anh chinh cho flow retention som

## 2. 5 state co ban da chot

| State key | Context chinh | Expression | Motion | Ghi chu |
| --- | --- | --- | --- | --- |
| `idle` | `room` | `regoff` | `taiki` | fallback an toan neu khong co signal dac biet |
| `focus` | `focus` | `regoff` | `taiki` | giu hinh on dinh, tranh gay xao nhang |
| `happy` | `break` | `niyari` | `taiki` | feedback tich cuc nhe trong luc nghi |
| `sleepy` | low energy override | `nho` | `taiki` | state uu tien khi energy thap |
| `excited` | `progress` / `reward` | `niyari` | `gsku` | state nhan manh reward va tien bo |

## 3. Mapping context -> state v1

| Context | State mac dinh | Fallback |
| --- | --- | --- |
| `room` | `idle` | `idle` |
| `focus` | `focus` | `idle` |
| `break` | `happy` | `idle` |
| `quiz` | `focus` | `happy` |
| `progress` | `excited` | `happy` |

Rule uu tien:
- Neu `energy` thap, state `sleepy` override context thong thuong.
- Neu Owner 1 chua co signal dac biet, fallback cuoi cung la `idle`.

## 4. Asset path va convention

### 4.1 Buddy chinh

- Render mode: `live2d`
- Base model:
  - `/buddies/chasam/011chasham.model3.json`
- Preview icon:
  - `/buddies/chasam/icon.png`
- Reward skin preview:
  - `/buddies/skinchasam/140maneki/icon.png`

### 4.2 Convention folder/file

- Buddy base:
  - `frontend/public/buddies/<buddy-id>/`
- State image hoac state model:
  - `frontend/public/buddies/<buddy-id>/...`
- Outfit/skin reward:
  - `frontend/public/buddies/skin<buddy-id>/...`
- Background room:
  - neu chua co background art file, dung `css:` key de Owner 1 render theo scene fallback
- Reward preview:
  - icon/preview phai co duong dan rieng, khong lay tu screenshot room

## 5. Canvas / ratio / anchor rule

- V1 canvas uu tien khung dung trung tam, nhan vat chiem phan giua scene.
- Asset preview icon phai crop gon, uu tien mat/upper-body de nhin ro tren card nho.
- Live2D buddy dat theo anchor giua, chan cham vung san room.
- Outfit va reward visual phai tuan theo cung mot he quy chieu voi buddy goc.
- Neu asset moi thay doi ti le manh, Owner 2 phai cap nhat lai contract truoc khi Owner 1 tich hop.

## 6. Background 2D dau tien da chot

- Background phase 1: `Sunny Room`
- Asset key:
  - `css:room-backgrounds/sunny`
- Ly do:
  - repo hien tai da co CSS room scene on dinh
  - khong can cho file background art moi moi mo duoc flow
  - giup team uu tien core loop va Buddy state truoc

## 7. Contract Owner 2 dua cho Owner 1

Owner 2 dua cho Owner 1 cac thanh phan sau:
- `state key -> asset path`
- `state key -> expression + motion`
- `context -> state`
- `low energy override -> sleepy`
- `preview asset path`
- `reward preview asset path`
- `background key` va cach render background v1

## 8. Source of truth trong code

File contract phase 1 da duoc tao tai:
- `frontend/src/components/buddy/owner2Buddy2DContract.ts`

Owner 1 co the doc file nay de noi vao Buddy Room va cac man progression sau.
