# Giao viec ngan gon cho team 3 nguoi

Last reviewed from source: 2026-06-15.

## Muc tieu chung

Lam app di theo loop:

```text
Login -> Dashboard/Buddy Room -> Study action -> Quiz/Focus -> Reward/Progress -> Buddy response -> Return tomorrow
```

## Nguoi 1 - Backend va data

Tap trung vao:

- FastAPI APIs
- database migrations
- auth/JWT
- quiz scoring
- generated quiz
- focus session persistence
- progress/reward correctness

Viec nen lam tiep:

- them focus session table/API
- clean seed text bi loi encoding
- test migration tren DB sach
- test auth/dashboard/quiz/mission/reward flow

## Nguoi 2 - Buddy 2D va frontend room

Tap trung vao:

- Buddy Room
- Live2D/2D Buddy
- dialogue UI
- newsfeed panel
- reward/room visual
- responsive polish

Viec nen lam tiep:

- test `/buddy-room`
- sua copy hien thi bi loi
- noi Buddy state voi action that
- lam newsfeed thanh learning action nho
- cap nhat asset contract khi them asset

## Nguoi 3 - Buddy 3D va visual nang

Tap trung vao:

- Buddy 3D page
- VRM/VRMA/FBX loading
- action config
- 3D props
- model/background selection
- performance/fallback

Viec nen lam tiep:

- verify tat ca model path
- test action fallback
- test mobile/desktop
- phoi hop voi backend ve persistence model/background

## Nguyen tac

- State quan trong phai luu backend/database.
- localStorage chi la fallback hoac preference nho.
- Moi API moi can co frontend service wrapper.
- Moi table moi can update `DATABASE_SCHEMA.md`.
- Moi asset moi can update docs asset.
