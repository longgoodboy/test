# Nhật ký công việc

## 2026-06-04

- Tạo branch `docs/worklog` từ `main` để tách việc cập nhật tài liệu và worklog khỏi nhánh phát triển chính.
- Repo đang ở giai đoạn khởi tạo; worklog dùng để ghi lại quyết định kỹ thuật, phân công, ý tưởng brainstorm và lỗi quan trọng trong quá trình phát triển.
- Scaffold khung dự án Study Learn với React, Docker Compose, CI và tài liệu kiến trúc.
- Thống nhất tên sản phẩm là `Study Learn` và bổ sung tài liệu Product Brief, Roadmap để team hoàn thiện dần theo format ban đầu.
- Hoàn thiện bước đầu UX/UI frontend với flow đơn giản gồm Trang chủ, Quiz, Kết quả và Tiến độ để demo hành trình học tập gamification.
- Nâng cấp UI frontend sát mockup game hóa hơn: sidebar mềm, top XP/coin/streak, phòng pet lớn, nhiệm vụ hằng ngày bên phải, quiz, kết quả và tiến độ cùng phong cách.
- Tối ưu UX/UI với flow tabs, nhận phòng pet, reward strip, hover/focus states và animation nhẹ cho pet room để trải nghiệm demo mượt hơn.
- Hoàn thiện prototype UI đa màn hình theo bộ mockup: dashboard học sinh, quiz, kết quả, tiến độ, phòng pet và lớp học giáo viên.
- Thêm lệnh chạy frontend từ root bằng `npm run dev` và polish UI pet room gần mockup hơn với sọc mắt, má hồng, vòng cổ, background pattern và card depth.
- Thêm scale animation cho pet, badge, tab active, card, reward, đáp án được chọn và trạng thái nhấn nút; có hỗ trợ `prefers-reduced-motion`.
- Scale lại layout web/mobile: header web gọn hơn, sidebar nhỏ hơn, dashboard giới hạn chiều rộng, pet room dùng chiều cao responsive và mobile chuyển sang header/nav compact.
- Tích hợp Tailwind CSS/PostCSS vào frontend, thêm theme token Study Learn và scale lại pet room bằng wrapper `room-inner` với biến `--room-scale` responsive.
- Tinh chỉnh khung web để gần mockup hơn: giới hạn `main-area` còn 1600px, căn lại header cards, right panel và room scale cho dashboard học sinh.
- Nâng cấp Trang chủ thành component overview chuyên nghiệp theo mockup: hero `Học để nuôi pet AI`, vòng lặp học tập, hành trình pet, feature cards và progress card bên phải.

## 2026-06-05

- Tái cấu trúc frontend thành web app React + Vite + Tailwind hoàn chỉnh cho `Study Buddy / MeowLearn`, dùng React Router DOM, Axios client placeholder, Framer Motion và dữ liệu mock.
- Tạo các page chính: Dashboard, chọn Buddy, phòng Buddy, Quiz, kết quả Quiz, Nhiệm vụ, Tiến độ và Rewards; tất cả dùng layout có sidebar, topbar, card glassmorphism, progress bar và responsive desktop-first.
- Tách component tái sử dụng gồm `AppLayout`, `Card`, `ProgressBar`, `BuddyAvatar`, `StatCard`, `QuestCard`; dữ liệu tập trung trong `src/data/mockData.js` để frontend dễ thở dùng mock data và tích hợp API sau này.
- Sửa lỗi mã hóa tiếng Việt trong mock data và worklog; thêm declaration file cho `mockData.js` để TypeScript build sạch.
- Kiểm tra thành công bằng `npm.cmd run build`.
- Chỉnh mạnh UI/UX dashboard theo hướng sát mockup hơn: sidebar 260px glassmorphism, topbar dạng metric cards XP/coin/streak, hero `Học để nuôi pet AI`, vòng lặp học tập, hành trình trưởng thành buddy, panel nhiệm vụ và tiến độ bên phải.
- Sửa script root `npm run dev` để truyền tham số Vite đúng cách qua `npm --prefix frontend run dev --`, tránh trường hợp chạy dev server sai/cũ khiến CSS không được nạp đúng.

## 2026-06-10

- Cập nhật frontend UI và đóng gói Docker/staging: thêm `.dockerignore`, `frontend/Dockerfile.staging`, `frontend/nginx.conf`, `docker-compose.yml` và `docker-compose.development.yml`.
- Bổ sung nhiều asset Buddy 3D: VRM models, VRMA/FBX animations, backgrounds và prop `rasenshuriken.glb`.
- Nâng cấp các thành phần Buddy 3D như `BuddyRoom`, `BuddyStatusPanel`, `BuddyVRM`, `Buddy3DPage`, `BuddyRoomPage`, `DashboardPage`, `ProfilePage`, `RewardsPage`.
- Điều chỉnh mock data và layout để Buddy Room/Buddy 3D gần hơn với trải nghiệm demo có model, background và animation.

## 2026-06-12

- Đóng gói lại frontend UI/UX thành bộ source đầy đủ: auth page, app layout, dashboard, missions, profile, progress, quiz, quiz result, rewards, Buddy selection, Buddy Room và Buddy 3D.
- Thêm design/theme layer: `ThemeProvider`, `ThemeToggle`, Tailwind config, global styles và các component dùng chung như `StudyBuddyLogo`, `StatCard`, `QuestCard`, `BuddyAvatar`.
- Thêm CI/staging workflow ban đầu trong `.github/workflows/ci.yml` và `.github/workflows/staging-development.yml`.
- Thêm README, docs ban đầu, `.gitignore`, root `package.json`, `package-lock.json`, placeholder folders và hook/log config.
- Merge nhiều nhánh frontend vào `development`, gồm frontend UI/UX, Buddy Room, Docker packaging và các file repository còn thiếu.

## 2026-06-13

- Đồng bộ backend FastAPI và frontend gợi ý API thật: thêm module backend cho auth, users, dashboard, missions, quizzes, progress, buddies, achievements, rewards.
- Thêm data layer `backend/database/store.py`, kết nối PostgreSQL/Supabase, migration SQL, seed/import dictionary, verify schema và performance smoke test.
- Frontend chuyển dần từ mock sang API wrapper trong `frontend/src/services/*Api.ts`, gồm auth, dashboard, missions, quizzes, progress, buddies, buddy3d, achievements.
- Thêm `main.py`, `requirements.txt`, docs `DATABASE_SCHEMA.md` và `SETUP_AND_RUN.md`.
- Thêm Owner 2 Buddy Room experience: newsfeed backend/router/service, Live2D/2D Buddy assets `chasam`, 2D backgrounds, newsfeed panel, Buddy dialogue, room preferences và owner2 contract docs.
- Harden newsfeed fetch/parsing: thêm allowlist/timeout/cache config, parse RSS an toàn hơn, tests `tests/test_newsfeed_service.py` và dependency `defusedxml`.
- Sửa lỗi hook mismatch trên `ProgressPage` để tránh render sai thứ tự hooks.

## 2026-06-14

- Merge các thay đổi mới từ `development` vào nhánh frontend/docker update và cập nhật mạnh Buddy frontend experience.
- Nâng cấp `BuddyVRM`, `BuddyScene`, `BuddyRoom`, `Buddy3DStage`, `BuddyNewsfeedPanel`, `useCompanionModelStore`, `useOwner2BuddyRoomExperience` và các page Dashboard/Progress/Rewards/BuddyRoom/Buddy3D.
- Xóa một số file cũ như `eval/.gitkeep`, `frontend/.env.development.example` và một số VRM legacy không còn nằm trong flow mới.
- Cập nhật staging workflow để dùng self-hosted runner.

## 2026-06-15

- Cập nhật lại toàn bộ docs trong `docs/` theo source hiện tại thay vì kế hoạch cũ: kiến trúc full-stack, product brief, setup/run, database schema, roadmap, staging, auth/permissions, theme và ownership plan.
- Làm rõ kiến trúc hiện tại: React/Vite frontend, FastAPI backend, PostgreSQL/Supabase qua `SUPABASE_DB_URL`, Supabase REST fallback và in-memory fallback.
- Làm rõ auth hiện tại dùng backend email/password + JWT trong `profiles`, không dùng Supabase Auth làm source of truth.
- Làm lại roadmap/PRD/backlog theo trạng thái thật: đã có auth, dashboard, quiz, missions, Buddy Room, Buddy 3D, rewards, progress, newsfeed; còn thiếu focus session persistence, Buddy state persistence sau, teacher/admin và analytics.
- Cập nhật docs chia việc theo 3 owner: backend/data, Buddy 2D/frontend room và Buddy 3D/advanced visuals.

## 2026-06-16

- Bắt buộc xác thực email bằng mã OTP 6 số (Email verification OTP) cho người dùng đăng ký mới trước khi cấp token JWT.
- Triển khai model gamification cho Buddy: thêm bảng database `user_buddy_states` lưu trữ chỉ số joy, energy, focus, mood của Companion.
- Cập nhật tính năng Pomodoro mini-quiz ở phía client và đồng bộ chỉ số buddy progress.
- Tối ưu hóa CI/CD: cấu hình lại backend deploy sử dụng self-hosted runner trên VPS và hỗ trợ skip deploy khi thiếu VPS secrets.
- Cài đặt default level cho user đăng ký mới là level 1.

## 2026-06-17

- Chỉnh sửa và đồng bộ thông báo về Buddy model, model defaults và room preferences.
- Khắc phục các vấn đề về cấu hình Mistral API để giải quyết lỗi timeout và nâng cao trải nghiệm 3D full-screen room.
- Tinh chỉnh logic check và update frontend features liên quan đến Companion settings.

## 2026-06-18

- Thêm giao diện User Stats UI: cập nhật stats lấy từ cả Postgres database và Supabase.
- Sửa lỗi default coins cho user mới (set default coins).
- Hoàn thiện hệ thống Streak: cập nhật streak count, last streak date trên backend và tích hợp thông báo in-app liên quan đến thông tin buddy.
- Polish giao diện và responsive layout cho phần Profile trên mobile, fix UI/UX thông báo và đồng bộ tài liệu hướng dẫn.

## 2026-06-19

- Triển khai tính năng Onboarding: bổ sung component `GuidedTour`, `OnboardingProvider` và hướng dẫn các bước học tập ban đầu trên Dashboard/Quiz page.
- Cập nhật onboarding quiz và buddy UI components để nâng cao trải nghiệm làm quen của người dùng.

## 2026-06-20

- Hỗ trợ đa ngôn ngữ (i18n): thêm component `LanguageToggle`, localization tiếng Anh (`en.json`) và tiếng Việt (`vi.json`) cho toàn bộ website.
- Triển khai module `buddy_voice` trên backend: cung cấp router, service và schema phục vụ tính năng text-to-speech (TTS) và âm thanh.
- Thêm chi tiết setting và nút speech trong QuizPage để người dùng chọn đọc câu hỏi bằng giọng nói.
- Cấu hình Vercel deployment cho full-stack app (`vercel.json`, `api/index.py`, `.vercelignore`).
- Tích hợp Reading Passage generation vào Break Quest thông qua Mistral API.
- Refactor UI: ẩn tin tức (newsfeed) trong Buddy Room khi không ở chế độ toàn màn hình (non-fullscreen).
- Stop gửi development frontend artifact lên CD để tiết kiệm dung lượng.

## 2026-06-21

- Triển khai database migration cho Study Reminders language setting.
- Tạo hệ thống Quick Actions (`BuddyQuickActions.tsx`) cho phép tương tác nhanh với Buddy Room.
- Thêm code custom reactions cho buddy visual 3D (`useBuddyReaction.ts`, `buddyActionResolver.ts`) và unlock service cho các hành động bị khóa.

## 2026-06-22

- Import và seed dữ liệu quiz phong phú: Listening và Reading Quiz Bank. Sửa các phần CEFR levels trong từ điển và restore dữ liệu từ file backup.
- Viết logic update nhiệm vụ, progress và achievement hooks, thực hiện kiểm thử unit tests cho achievements.
- Triển khai công cụ `codex-watch` và runtime setup hooks để theo dõi tự động log AI trong quá trình viết code.

## 2026-06-23

- Xây dựng adapt learning (Placement Test): thêm backend tracking logic (Elo-based tracking) qua migration `008_proficiency_tracking.sql`, randomize danh sách câu hỏi test ban đầu.
- Frontend hỗ trợ `PlacementTestPage.tsx` và `ProficiencyCard.tsx` hiển thị biểu đồ trình độ CEFR.
- Sửa lỗi live2d cubism runtime khi chạy trên môi trường production của Vercel.
- Triển khai touch reactions cho phép người dùng click vào các bộ phận model 3D (đầu, tay, chân) để trigger hành động tương ứng.
- Bổ sung streak controls và pricing migrations (`008_streak_controls.sql`, `009_streak_freeze_pricing.sql`) cho phép quản lý mua/sử dụng streak freeze từ cửa hàng.
- Thêm MobileQuickSettingsMenu để thay đổi nhanh các thiết lập trên màn hình di động.

## 2026-06-24

- Di cư toàn bộ source code visual của Buddy Room từ JavaScript (`BuddyRoom.jsx`, `BuddyScene.jsx`, `BuddyVRM.jsx`, helpers, configs) sang TypeScript (`.tsx`, `.ts`) để nâng cao type safety.
- Nâng cấp typings cho progressApi, proficiencyApi và achievementsApi.
- Merge code giữa các nhánh và fix một số lỗi UI/UX trên 3D page và shop unlock.
