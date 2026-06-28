# Nhật ký Tuần — Team C2-App-010

> Ghi lại mỗi tuần: học được gì, khó khăn gì, quyết định gì, kế hoạch tiếp.

---

## Tuần 1: 2026-06-04 - 2026-06-10

### Mục tiêu tuần này
- [x] Khởi tạo repo và thống nhất hướng sản phẩm Study Learn / Study Buddy.
- [x] Hoàn thiện prototype frontend có dashboard, quiz, progress, Buddy Room và rewards.
- [x] Đóng gói frontend với React, Vite, Tailwind và Docker/staging.
- [x] Thử nghiệm Buddy 3D với VRM, animation và background.

### Đã hoàn thành
- Scaffold dự án với React/Vite, Tailwind, Docker Compose, CI và các tài liệu sản phẩm ban đầu.
- Xây dựng frontend đa màn hình: Dashboard, Buddy selection, Buddy Room, Quiz, Quiz Result, Missions, Progress, Profile và Rewards.
- Tách component dùng chung như `AppLayout`, `Card`, `ProgressBar`, `BuddyAvatar`, `StatCard`, `QuestCard`.
- Thêm theme/provider, global styles, responsive layout và motion nhẹ cho trải nghiệm demo.
- Thêm nhiều asset Buddy 3D: VRM models, VRMA/FBX animations, room backgrounds và prop 3D.
- Cập nhật Docker/staging files gồm `.dockerignore`, `frontend/Dockerfile.staging`, `frontend/nginx.conf`, `docker-compose.yml`, `docker-compose.development.yml`.

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| UI ban đầu còn tách rời, chưa giống một learning companion | Gom lại thành dashboard + Buddy Room + reward/progress loop | Demo frontend có hành trình học tập rõ hơn |
| Cần chạy frontend từ root repo thuận tiện hơn | Sửa root `npm run dev` để gọi `npm --prefix frontend run dev --` | Có thể chạy frontend từ root |
| Buddy 3D cần nhiều asset và config phức tạp | Tách config model/action/animation và thêm asset public | Có Buddy 3D page và Buddy Room có model/background |
| Layout desktop/mobile cần ổn định | Điều chỉnh sidebar, topbar, card, room scale và responsive behavior | UI dùng tốt hơn trên nhiều kích thước màn hình |

### Bài học
- Nên tách component dùng chung sớm để các page frontend không lặp code.
- Asset 3D cần convention rõ về folder, tên file, fallback và config.
- Docker/staging cần được setup sớm để team test cùng một môi trường.
- Mock data tốt cho demo nhanh, nhưng cần chuẩn bị đường tích hợp API thật.

### Kế hoạch tuần sau
- [x] Thêm backend FastAPI và API wrappers cho frontend.
- [x] Thiết kế database schema và migration.
- [x] Nối auth, dashboard, quiz, missions, progress, Buddy và rewards vào API.
- [x] Thêm Buddy 2D/Live2D và newsfeed trong Buddy Room.

---

## Tuần 2: 2026-06-11 - 2026-06-15

### Mục tiêu tuần này
- [x] Đồng bộ backend FastAPI với frontend hiện có.
- [x] Thêm database layer, migration, seed/import và API-connected frontend.
- [x] Mở rộng Buddy Room với Buddy 2D/Live2D và newsfeed.
- [x] Cập nhật docs theo source code hiện tại.

### Đã hoàn thành
- Thêm backend FastAPI đầy đủ các module: auth, users, dashboard, missions, quizzes, progress, buddies, achievements, rewards.
- Thêm `AppStore`, PostgreSQL/Supabase connection, migrations, seed data, dictionary import, schema verify và performance smoke test.
- Frontend có các service wrapper `authApi`, `dashboardApi`, `missionsApi`, `quizzesApi`, `progressApi`, `buddiesApi`, `buddy3dApi`, `achievementsApi`.
- Thêm generated dictionary quiz và các bảng `dictionary_words`, `quiz_sessions`, `quiz_session_questions`, `quiz_session_options`.
- Thêm newsfeed backend với allowlist, timeout, cache, parser RSS an toàn hơn và test service.
- Thêm Buddy 2D/Live2D assets `chasam`, skin `140maneki`, 2D backgrounds, `Live2DBuddyCanvas`, `BuddyNewsfeedPanel`, dialogue/status components và owner2 contract.
- Sửa lỗi hook mismatch trong `ProgressPage`.
- Cập nhật Buddy frontend experience: `BuddyVRM`, `BuddyScene`, `BuddyRoom`, `Buddy3DStage`, `BuddyNewsfeedPanel`, model/background store và các page liên quan.
- Cập nhật workflow staging sang self-hosted runner.
- Viết lại 16 file trong `docs/` theo kiến trúc hiện tại: full-stack React/Vite + FastAPI + PostgreSQL/Supabase.

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| Frontend ban đầu phụ thuộc nhiều vào mock data | Tạo backend API và service wrappers cho từng feature | Frontend có thể gọi API thật và vẫn có fallback ở một số điểm |
| Cần persistence cho auth, stats, Buddy, quiz, missions | Tạo migrations và `AppStore` hỗ trợ PostgreSQL/Supabase/fallback | Có data layer thống nhất cho backend |
| RSS/newsfeed có rủi ro URL và parser | Thêm host allowlist, timeout, cache, `defusedxml` và tests | Newsfeed an toàn và ổn định hơn |
| Docs bị lệch giữa kế hoạch cũ và source mới | Đọc lại source, rewrite docs theo trạng thái thật | Docs trở thành source tham chiếu cho team và prompt feature mới |
| Buddy 2D/3D có nhiều asset và state | Thêm asset contract, preview board và owner docs | Team có convention để tích hợp visual tiếp |

### Bài học
- Khi source thay đổi nhanh, docs phải ghi rõ đâu là hiện trạng và đâu là roadmap.
- Auth hiện tại là backend JWT riêng, không nên mô tả nhầm thành Supabase Auth.
- API response shape `{ success, data }` cần thống nhất để frontend unwrap dễ hơn.
- Newsfeed/AI/fresh content phải có guardrail và fallback, không nên làm core loop phụ thuộc vào service ngoài.
- Product-critical state nên đưa vào backend/database, localStorage chỉ nên là fallback/preference.

### Kế hoạch tuần sau
- [ ] Cập nhật README và WORKLOG theo docs/source mới.
- [ ] Thêm focus/Pomodoro session persistence.
- [ ] Clean mojibake trong seed data và UI copy.
- [ ] Kiểm tra migration trên database sạch và chạy seed/import dictionary.
- [ ] Thêm smoke test hoặc checklist cho auth -> dashboard -> quiz -> mission -> reward -> Buddy flow.

---

## Tuần 3: 2026-06-16 - 2026-06-22

### Mục tiêu tuần này
- [x] Triển khai logic gamification cho Buddy và Pomodoro mini-quiz.
- [x] Cập nhật hệ thống Streak, bổ sung cơ chế thiết lập mục tiêu và streak freeze.
- [x] Tối ưu hệ thống thông báo in-app và thiết lập nhắc nhở học tập (study reminders).
- [x] Curation và seed dữ liệu cho Reading/Listening quiz bank, sửa lỗi CEFR.
- [x] Clean encoding/mojibake trong seed data và UI copy.

### Đã hoàn thành
- Triển khai model gamification cho Buddy (user_buddy_states lưu trữ chỉ số joy, energy, focus, mood) và pomodoro break session client-side.
- Bổ sung hệ thống Streak phức tạp với các cột streak_count, last_streak_date, last_login_reward_date để hỗ trợ phần thưởng đăng nhập hàng ngày và tính năng mua streak freeze (qua migrations 007_streak_daily_login_rewards.sql).
- Cập nhật tính năng study reminders đa ngôn ngữ (migration 005_study_reminders_language.sql) và hệ thống thông báo in-app (user_notifications bằng migration 007_user_notifications.sql).
- Seed dữ liệu thi nghe/đọc phong phú: Listening và Reading Quiz Bank (khoảng 20+ bộ câu hỏi). Repair hệ thống CEFR level và vocabulary bằng các script chuyên dụng.
- Tích hợp công cụ giám sát AI (codex-watch) và kế hoạch phát triển game (GAME_SYSTEM_IMPLEMENTATION_PLAN.md).
- Polish UI: các component tự tùy chỉnh (BadgeList, streak popover), sửa lỗi quiz timer và thiết lập âm thanh / TTS cơ bản cho quiz.

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| Âm thanh quiz và giọng nói Buddy cần được bật/tắt dễ dàng | Thêm thiết lập QuizVoiceSettings và helper speech hooks | Người dùng có thể chọn âm thanh đọc câu hỏi theo ý muốn |
| Cần theo dõi streak chính xác theo date trên server | Dùng timezone UTC ghi nhận last_streak_date và kiểm tra khi user đăng nhập | Streak hoạt động tin cậy hơn, không bị mất streak do lệch múi giờ local |
| Dữ liệu seed cho quiz nghe/đọc có thể bị sai làm hỏng db | Viết các script test schema và verify trước khi commit seed | Database seed sạch, quiz hoạt động ổn định |

### Bài học
- Thông báo push cần cả service worker (browser) và in-app fallback để đảm bảo user không bỏ lỡ event kể cả khi không cấp quyền browser.
- Database migration nên tách nhỏ cho từng trường hợp (nhu streak riêng, notifications riêng) để dễ dàng rollback hoặc merge.

### Kế hoạch tuần sau
- [x] Triển khai adaptive testing (Placement Test) dựa trên Elo rating.
- [x] Chuyển đổi source code frontend từ JavaScript/JSX sang TypeScript (TS/TSX) để tăng tính an toàn kiểu (type safety).
- [x] Thêm tương tác chạm (touch reactions) và quick actions cho Buddy.
- [x] Tích hợp âm thanh và đồng bộ Vercel deployment bao gồm cả Live2D Cubism runtime.

---

## Tuần 4: 2026-06-23 - 2026-06-29

### Mục tiêu tuần này
- [x] Xây dựng hệ thống adaptive testing (Placement Test) & Elo rating.
- [x] Di cư (migration) phần lớn source code frontend sang TypeScript (TS/TSX).
- [x] Thiết lập cơ chế chạm (touch reactions) và hành động nhanh (quick actions) cho Buddy.
- [x] Ổn định hóa deploy full-stack Vercel với Live2D Cubism runtime.

### Đã hoàn thành
- Xây dựng tính năng Placement Test và hệ thống Elo-based adaptive skill tracking (migration 008_proficiency_tracking.sql). Randomize câu hỏi placement test để có định hướng CEFR chính xác.
- Thực hiện refactor toàn diện (TypeScript migration) cho các component buddy/room visual (BuddyRoom.tsx, BuddyScene.tsx, BuddyVRM.tsx, models, animations, cleanup, v.v.), nâng cao type safety.
- Thêm cơ chế tương tác chạm cho Buddy (buddyTouchReactions.ts) hỗ trợ touch/click nhiều phần cơ thể kèm biểu cảm/reaction thích hợp.
- Bổ sung menu quick settings cho giao diện mobile (MobileQuickSettingsMenu.tsx) và hỗ trợ repair mojibake cho UI/seed copy.
- Fix lỗi dựng runtime Live2D Cubism trên Vercel production deployment thông qua cấu hình index.html và .vercelignore.
- Hoàn thiện streak controls & pricing (008_streak_controls.sql, 009_streak_freeze_pricing.sql) cho phép tự động dùng hoặc mua streak freeze trong cửa hàng.

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| Live2D Cubism runtime lỗi trên Vercel production vì không load được thư viện tĩnh | Chỉnh .vercelignore và đặt script đúng vị trí public folder | Live2D phiên bản production trên Vercel hoạt động mượt mà |
| Code visual 3D phức tạp, dễ gây lỗi Type do có nhiều references của Three.js/VRM | Định nghĩa các model types (buddyTypes.ts) và cleanup logic định kiểu chặt chẽ | Giảm thiểu run-time type crashes khi load models 3D |
| Placement test dễ lặp câu hỏi | Xây dựng logic randomize với seed và filter CEFR cho từng section test | Trải nghiệm làm bài kiểm tra năng động, thách thức hơn |

### Bài học
- TypeScript migration nên làm từng cụm file có liên kết chặt chẽ (như logic helper visual trước rồi đến Component) để tránh phá vỡ toàn bộ compiler.
- Cần đặc biệt quan tâm đến loading states khi load model 3D và Live2D asset động để tránh trình duyệt treo do tiêu tốn tài nguyên.

### Kế hoạch tuần sau
- [ ] Persist room progression và tích hợp sâu hơn các focus sessions với level Buddy.
- [ ] Xây dựng dashboard phân tích (analytics) cho học sinh và giáo viên.
- [ ] Nghiên cứu tích hợp AI chat có âm thanh thời gian thực (Real-time voice chat) với Buddy.

---

## Tuần 5: 2026-06-30 - 2026-07-06

### Mục tiêu tuần này
- [ ] Persist Buddy state và room progression.
- [ ] Nối reward/background/item với hành vi học thật.

### Đã hoàn thành
-

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| | | |

### Bài học
-

### Kế hoạch tuần sau
-

---

## Tuần 6: 2026-07-07 - 2026-07-13

### Mục tiêu tuần này
- [ ] Chuẩn bị beta checklist và analytics cơ bản.
- [ ] Polish Buddy Room, Buddy 3D và docs hướng dẫn demo.

### Đã hoàn thành
-

### Khó khăn & Giải pháp
| Khó khăn | Giải pháp | Kết quả |
|----------|-----------|---------|
| | | |

### Bài học
-

### Kế hoạch tuần sau
-
