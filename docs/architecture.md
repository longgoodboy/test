# Kien truc Study Learn

Study Learn la ung dung hoc tap gamification tap trung vao frontend va he thong Buddy 2D/3D.

```mermaid
flowchart LR
  Student[Hoc sinh] --> FE[React Frontend]
  Teacher[Giao vien] --> FE

  FE --> Room[Buddy Room]
  FE --> Store[Buddy Store]
  FE --> Progress[Tien do hoc tap]
  FE --> Profile[Ho so nguoi dung]
  FE --> Assets[VRM / VRMA / UI Assets]
  FE --> API[External API tuy moi truong]
```

## Thanh phan chinh

- Frontend React hien thi dashboard, quiz, tien do, Buddy Room va cac luong dieu huong mobile/web.
- He thong Buddy 3D dung VRM/VRMA, action cache va asset hieu ung de giu trai nghiem muot.
- Docker Compose hien duoc dung de dong goi frontend.
- API duoc xem nhu dependency ben ngoai: frontend gan qua `VITE_API_BASE_URL` khi can noi staging hoac production.
