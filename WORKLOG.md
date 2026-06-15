# Nhat ky cong viec

## 2026-06-04

- Tao branch `docs/worklog` tu `main` de tach viec cap nhat tai lieu va worklog khoi nhanh phat trien chinh.
- Repo dang o giai doan khoi tao; worklog dung de ghi lai quyet dinh ky thuat, phan cong, y tuong brainstorm va loi quan trong trong qua trinh phat trien.
- Scaffold khung du an Study Learn voi React, Docker Compose, CI va tai lieu kien truc.
- Thong nhat ten san pham la `Study Learn` va bo sung tai lieu Product Brief, Roadmap de team hoan thien dan theo format ban dau.
- Hoan thien buoc dau UX/UI frontend voi flow don gian gom Trang chu, Quiz, Ket qua va Tien do de demo hanh trinh hoc tap gamification.
- Nang cap UI frontend sat mockup game hoa hon: sidebar mem, top XP/coin/streak, phong pet lon, nhiem vu hang ngay ben phai, quiz, ket qua va tien do cung phong cach.
- Toi uu UX/UI voi flow tabs, nhan phong pet, reward strip, hover/focus states va animation nhe cho pet room de trai nghiem demo muot hon.
- Hoan thien prototype UI da man hinh theo bo mockup: dashboard hoc sinh, quiz, ket qua, tien do, phong pet va lop hoc giao vien.
- Them lenh chay frontend tu root bang `npm run dev` va polish UI pet room gan mockup hon voi soc mat, ma hong, vong co, background pattern va card depth.
- Them scale animation cho pet, badge, tab active, card, reward, dap an duoc chon va trang thai nhan nut; co ho tro `prefers-reduced-motion`.
- Scale lai layout web/mobile: header web gon hon, sidebar nho hon, dashboard gioi han chieu rong, pet room dung chieu cao responsive va mobile chuyen sang header/nav compact.
- Tich hop Tailwind CSS/PostCSS vao frontend, them theme token Study Learn va scale lai pet room bang wrapper `room-inner` voi bien `--room-scale` responsive.
- Tinh chinh khung web de gan mockup hon: gioi han `main-area` con 1600px, can lai header cards, right panel va room scale cho dashboard hoc sinh.
- Nang cap Trang chu thanh component overview chuyen nghiep theo mockup: hero `Hoc de nuoi pet AI`, vong lap hoc tap, hanh trinh pet, feature cards va progress card ben phai.

## 2026-06-05

- Tai cau truc frontend thanh web app React + Vite + Tailwind hoan chinh cho `Study Buddy / MeowLearn`, dung React Router DOM, Axios client placeholder, Framer Motion va du lieu mock.
- Tao cac page chinh: Dashboard, chon Buddy, phong Buddy, Quiz, ket qua Quiz, Nhiem vu, Tien do va Rewards; tat ca dung layout co sidebar, topbar, card glassmorphism, progress bar va responsive desktop-first.
- Tach component tai su dung gom `AppLayout`, `Card`, `ProgressBar`, `BuddyAvatar`, `StatCard`, `QuestCard`; du lieu tap trung trong `src/data/mockData.js` de frontend de tho dung mock data va tich hop API sau nay.
- Sua loi ma hoa tieng Viet trong mock data va worklog; them declaration file cho `mockData.js` de TypeScript build sach.
- Kiem tra thanh cong bang `npm.cmd run build`.
- Chinh manh UI/UX dashboard theo huong sat mockup hon: sidebar 260px glassmorphism, topbar dang metric cards XP/coin/streak, hero `Hoc de nuoi pet AI`, vong lap hoc tap, hanh trinh truong thanh buddy, panel nhiem vu va tien do ben phai.
- Sua script root `npm run dev` de truyen tham so Vite dung cach qua `npm --prefix frontend run dev --`, tranh truong hop chay dev server sai/cu khien CSS khong duoc nap dung.

## 2026-06-10

- Cap nhat frontend UI va dong goi Docker/staging: them `.dockerignore`, `frontend/Dockerfile.staging`, `frontend/nginx.conf`, `docker-compose.yml` va `docker-compose.development.yml`.
- Bo sung nhieu asset Buddy 3D: VRM models, VRMA/FBX animations, backgrounds va prop `rasenshuriken.glb`.
- Nang cap cac thanh phan Buddy 3D nhu `BuddyRoom`, `BuddyStatusPanel`, `BuddyVRM`, `Buddy3DPage`, `BuddyRoomPage`, `DashboardPage`, `ProfilePage`, `RewardsPage`.
- Dieu chinh mock data va layout de Buddy Room/Buddy 3D gan hon voi trai nghiem demo co model, background va animation.

## 2026-06-12

- Dong goi lai frontend UI/UX thanh bo source day du: auth page, app layout, dashboard, missions, profile, progress, quiz, quiz result, rewards, Buddy selection, Buddy Room va Buddy 3D.
- Them design/theme layer: `ThemeProvider`, `ThemeToggle`, Tailwind config, global styles va cac component dung chung nhu `StudyBuddyLogo`, `StatCard`, `QuestCard`, `BuddyAvatar`.
- Them CI/staging workflow ban dau trong `.github/workflows/ci.yml` va `.github/workflows/staging-development.yml`.
- Them README, docs ban dau, `.gitignore`, root `package.json`, `package-lock.json`, placeholder folders va hook/log config.
- Merge nhieu nhanh frontend vao `development`, gom frontend UI/UX, Buddy Room, Docker packaging va cac file repository con thieu.

## 2026-06-13

- Dong bo backend FastAPI va frontend goi API that: them module backend cho auth, users, dashboard, missions, quizzes, progress, buddies, achievements, rewards.
- Them data layer `backend/database/store.py`, ket noi PostgreSQL/Supabase, migration SQL, seed/import dictionary, verify schema va performance smoke test.
- Frontend chuyen dan tu mock sang API wrapper trong `frontend/src/services/*Api.ts`, gom auth, dashboard, missions, quizzes, progress, buddies, buddy3d, achievements.
- Them `main.py`, `requirements.txt`, docs `DATABASE_SCHEMA.md` va `SETUP_AND_RUN.md`.
- Them Owner 2 Buddy Room experience: newsfeed backend/router/service, Live2D/2D Buddy assets `chasam`, 2D backgrounds, newsfeed panel, Buddy dialogue, room preferences va owner2 contract docs.
- Harden newsfeed fetch/parsing: them allowlist/timeout/cache config, parse RSS an toan hon, tests `tests/test_newsfeed_service.py` va dependency `defusedxml`.
- Sua loi hook mismatch tren `ProgressPage` de tranh render sai thu tu hooks.

## 2026-06-14

- Merge cac thay doi moi tu `development` vao nhanh frontend/docker update va cap nhat manh Buddy frontend experience.
- Nang cap `BuddyVRM`, `BuddyScene`, `BuddyRoom`, `Buddy3DStage`, `BuddyNewsfeedPanel`, `useCompanionModelStore`, `useOwner2BuddyRoomExperience` va cac page Dashboard/Progress/Rewards/BuddyRoom/Buddy3D.
- Xoa mot so file cu nhu `eval/.gitkeep`, `frontend/.env.development.example` va mot so VRM legacy khong con nam trong flow moi.
- Cap nhat staging workflow de dung self-hosted runner.

## 2026-06-15

- Cap nhat lai toan bo docs trong `docs/` theo source hien tai thay vi ke hoach cu: kien truc full-stack, product brief, setup/run, database schema, roadmap, staging, auth/permissions, theme va ownership plan.
- Lam ro kien truc hien tai: React/Vite frontend, FastAPI backend, PostgreSQL/Supabase qua `SUPABASE_DB_URL`, Supabase REST fallback va in-memory fallback.
- Lam ro auth hien tai dung backend email/password + JWT trong `profiles`, khong dung Supabase Auth lam source of truth.
- Lam lai roadmap/PRD/backlog theo trang thai that: da co auth, dashboard, quiz, missions, Buddy Room, Buddy 3D, rewards, progress, newsfeed; con thieu focus session persistence, Buddy state persistence sau, teacher/admin va analytics.
- Cap nhat docs chia viec theo 3 owner: backend/data, Buddy 2D/frontend room va Buddy 3D/advanced visuals.
