# Weekly Journal — Team C2-App-010

> Ghi lai moi tuan: hoc duoc gi, kho khan gi, quyet dinh gi, ke hoach tiep.

---

## Week 1: 2026-06-04 - 2026-06-10

### Muc tieu tuan nay
- [x] Khoi tao repo va thong nhat huong san pham Study Learn / Study Buddy.
- [x] Hoan thien prototype frontend co dashboard, quiz, progress, Buddy Room va rewards.
- [x] Dong goi frontend voi React, Vite, Tailwind va Docker/staging.
- [x] Thu nghiem Buddy 3D voi VRM, animation va background.

### Da hoan thanh
- Scaffold du an voi React/Vite, Tailwind, Docker Compose, CI va cac docs san pham ban dau.
- Xay dung frontend da man hinh: Dashboard, Buddy selection, Buddy Room, Quiz, Quiz Result, Missions, Progress, Profile va Rewards.
- Tach component dung chung nhu `AppLayout`, `Card`, `ProgressBar`, `BuddyAvatar`, `StatCard`, `QuestCard`.
- Them theme/provider, global styles, responsive layout va motion nhe cho trai nghiem demo.
- Them nhieu asset Buddy 3D: VRM models, VRMA/FBX animations, room backgrounds va prop 3D.
- Cap nhat Docker/staging files gom `.dockerignore`, `frontend/Dockerfile.staging`, `frontend/nginx.conf`, `docker-compose.yml`, `docker-compose.development.yml`.

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| UI ban dau con tach roi, chua giong mot learning companion | Gom lai thanh dashboard + Buddy Room + reward/progress loop | Demo frontend co hanh trinh hoc tap ro hon |
| Can chay frontend tu root repo thuan tien hon | Sua root `npm run dev` de goi `npm --prefix frontend run dev --` | Co the chay frontend tu root |
| Buddy 3D can nhieu asset va config phuc tap | Tach config model/action/animation va them asset public | Co Buddy 3D page va Buddy Room co model/background |
| Layout desktop/mobile can on dinh | Dieu chinh sidebar, topbar, card, room scale va responsive behavior | UI dung tot hon tren nhieu kich thuoc man hinh |

### Bai hoc
- Nen tach component dung chung som de cac page frontend khong lap code.
- Asset 3D can convention ro ve folder, ten file, fallback va config.
- Docker/staging can duoc setup som de team test cung mot moi truong.
- Mock data tot cho demo nhanh, nhung can chuan bi duong tich hop API that.

### Ke hoach tuan sau
- [x] Them backend FastAPI va API wrappers cho frontend.
- [x] Thiet ke database schema va migration.
- [x] Noi auth, dashboard, quiz, missions, progress, Buddy va rewards vao API.
- [x] Them Buddy 2D/Live2D va newsfeed trong Buddy Room.

---

## Week 2: 2026-06-11 - 2026-06-15

### Muc tieu tuan nay
- [x] Dong bo backend FastAPI voi frontend hien co.
- [x] Them database layer, migration, seed/import va API-connected frontend.
- [x] Mo rong Buddy Room voi Buddy 2D/Live2D va newsfeed.
- [x] Cap nhat docs theo source code hien tai.

### Da hoan thanh
- Them backend FastAPI day du cac module: auth, users, dashboard, missions, quizzes, progress, buddies, achievements, rewards.
- Them `AppStore`, PostgreSQL/Supabase connection, migrations, seed data, dictionary import, schema verify va performance smoke test.
- Frontend co cac service wrapper `authApi`, `dashboardApi`, `missionsApi`, `quizzesApi`, `progressApi`, `buddiesApi`, `buddy3dApi`, `achievementsApi`.
- Them generated dictionary quiz va cac bang `dictionary_words`, `quiz_sessions`, `quiz_session_questions`, `quiz_session_options`.
- Them newsfeed backend voi allowlist, timeout, cache, parser RSS an toan hon va test service.
- Them Buddy 2D/Live2D assets `chasam`, skin `140maneki`, 2D backgrounds, `Live2DBuddyCanvas`, `BuddyNewsfeedPanel`, dialogue/status components va owner2 contract.
- Sua loi hook mismatch trong `ProgressPage`.
- Cap nhat Buddy frontend experience: `BuddyVRM`, `BuddyScene`, `BuddyRoom`, `Buddy3DStage`, `BuddyNewsfeedPanel`, model/background store va cac page lien quan.
- Cap nhat workflow staging sang self-hosted runner.
- Viet lai 16 file trong `docs/` theo kien truc hien tai: full-stack React/Vite + FastAPI + PostgreSQL/Supabase.

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| Frontend ban dau phu thuoc nhieu vao mock data | Tao backend API va service wrappers cho tung feature | Frontend co the goi API that va van co fallback o mot so diem |
| Can persistence cho auth, stats, Buddy, quiz, missions | Tao migrations va `AppStore` ho tro PostgreSQL/Supabase/fallback | Co data layer thong nhat cho backend |
| RSS/newsfeed co rui ro URL va parser | Them host allowlist, timeout, cache, `defusedxml` va tests | Newsfeed an toan va on dinh hon |
| Docs bi lech giua ke hoach cu va source moi | Doc lai source, rewrite docs theo trang thai that | Docs tro thanh source tham chieu cho team va prompt feature moi |
| Buddy 2D/3D co nhieu asset va state | Them asset contract, preview board va owner docs | Team co convention de tich hop visual tiep |

### Bai hoc
- Khi source thay doi nhanh, docs phai ghi ro dau la hien trang va dau la roadmap.
- Auth hien tai la backend JWT rieng, khong nen mo ta nham thanh Supabase Auth.
- API response shape `{ success, data }` can thong nhat de frontend unwrap de hon.
- Newsfeed/AI/fresh content phai co guardrail va fallback, khong nen lam core loop phu thuoc vao service ngoai.
- Product-critical state nen dua vao backend/database, localStorage chi nen la fallback/preference.

### Ke hoach tuan sau
- [ ] Cap nhat README va WORKLOG theo docs/source moi.
- [ ] Them focus/Pomodoro session persistence.
- [ ] Clean mojibake trong seed data va UI copy.
- [ ] Kiem tra migration tren database sach va chay seed/import dictionary.
- [ ] Them smoke test hoac checklist cho auth -> dashboard -> quiz -> mission -> reward -> Buddy flow.

---

## Week 3: 2026-06-16 - 2026-06-22

### Muc tieu tuan nay
- [ ] Hoan thien focus/Pomodoro session backend.
- [ ] Noi focus session voi XP, streak, missions va Buddy state.
- [ ] Clean encoding/mojibake trong seed data va UI copy.

### Da hoan thanh
-

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| | | |

### Bai hoc
-

### Ke hoach tuan sau
-

---

## Week 4: 2026-06-23 - 2026-06-29

### Muc tieu tuan nay
- [ ] Cai thien generated quiz va wrong-word review.
- [ ] Hien thi progress hoc tap co y nghia hon.

### Da hoan thanh
-

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| | | |

### Bai hoc
-

### Ke hoach tuan sau
-

---

## Week 5: 2026-06-30 - 2026-07-06

### Muc tieu tuan nay
- [ ] Persist Buddy state va room progression.
- [ ] Noi reward/background/item voi hanh vi hoc that.

### Da hoan thanh
-

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| | | |

### Bai hoc
-

### Ke hoach tuan sau
-

---

## Week 6: 2026-07-07 - 2026-07-13

### Muc tieu tuan nay
- [ ] Chuan bi beta checklist va analytics co ban.
- [ ] Polish Buddy Room, Buddy 3D va docs huong dan demo.

### Da hoan thanh
-

### Kho khan & Giai phap
| Kho khan | Giai phap | Ket qua |
|----------|-----------|---------|
| | | |

### Bai hoc
-

### Ke hoach tuan sau
-
