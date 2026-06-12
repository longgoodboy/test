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
