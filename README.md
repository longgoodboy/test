# Study Learn

Study Learn la ung dung hoc tap gamification voi Buddy 2D/3D, quiz, tien do va khong gian tuong tac trong Buddy Room.

## Tech Stack

- Frontend: React, TypeScript, Vite
- 3D: Three.js, React Three Fiber, VRM, VRMA
- DevOps: Docker, Docker Compose, GitHub Actions

## Cau Truc

```text
frontend/       ung dung React
docs/           tai lieu du an
eval/           evaluation artifacts
presentation/   demo materials
```

## Chay Frontend Local

```powershell
npm install --prefix frontend
npm run dev
```

Frontend mac dinh chay tai:

```text
http://localhost:5173
```

## Docker Compose

```powershell
docker compose up --build
```

## Bien Moi Truong

File env mau cho frontend nam o:

```text
frontend/.env.example
```

## Blender Buddy Generation

Project co the tu tao buddy 3D bang Blender Python, khong can tai model ngoai.

### Kiem Tra Blender

```powershell
blender --version
```

### Script Tao Model

```text
scripts/blender/create_lumi.py
scripts/blender/create_tree.py
scripts/blender/create_owly.py
```

### Lenh Chay

```powershell
blender --background --python scripts/blender/create_lumi.py
blender --background --python scripts/blender/create_tree.py
blender --background --python scripts/blender/create_owly.py
```

### Output GLB

```text
frontend/public/models/lumi_generated.glb
frontend/public/models/tree_generated.glb
frontend/public/models/owly_generated.glb
```

## Tai Lieu

- [Architecture](./docs/architecture.md)
- [Product Brief](./docs/product-brief.md)
- [Roadmap](./docs/roadmap.md)
- [Worklog](./WORKLOG.md)
