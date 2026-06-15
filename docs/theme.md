# Theme and UI Notes

Last reviewed from source: 2026-06-15.

## Current frontend styling

The frontend uses:

- React 19
- Tailwind CSS
- custom global CSS in `frontend/src/styles.css`
- theme context in `frontend/src/theme/ThemeProvider.tsx`
- `ThemeToggle` and `useThemeMode`
- `lucide-react` icons
- app-level layout in `frontend/src/layouts/AppLayout.tsx`

## Product feeling

Study Learn should feel like:

- playful enough for a learning companion
- focused enough for daily study
- clear enough for dashboard/progress scanning
- warm and motivating, not noisy

## Current UI areas

| Area | Source |
| --- | --- |
| App shell/nav | `frontend/src/layouts/AppLayout.tsx` |
| Auth | `frontend/src/pages/AuthPage.tsx` |
| Dashboard | `frontend/src/pages/DashboardPage.tsx` |
| Buddy Room | `frontend/src/pages/BuddyRoomPage.tsx`, `frontend/src/components/buddy/*` |
| Buddy 3D | `frontend/src/pages/Buddy3DPage.tsx`, `Buddy3DStage.tsx`, `BuddyVRM.jsx` |
| Quiz | `QuizPage.tsx`, `QuizResultPage.tsx` |
| Progress | `ProgressPage.tsx` |
| Rewards | `RewardsPage.tsx` |

## UI principles

- Keep navigation predictable across desktop and mobile.
- Use cards for repeated content, not for every section.
- Let Buddy/room visuals carry emotion; keep learning controls clear.
- Keep dashboard/progress numbers scannable.
- Use icons with labels for navigation and major actions.
- Keep reward visuals tied to actual progress.

## Current asset style

2D Buddy assets:

- main Live2D/2D source is under `frontend/public/buddies/chasam`
- alternate buddy portraits live under `frontend/public/buddies/*.jpg`
- 2D room backgrounds live under `frontend/public/2d_backgrounds`

3D Buddy assets:

- VRM models live under `frontend/public/vrm-models`
- VRMA/FBX actions live under `frontend/public/animations`
- 3D backgrounds live under `frontend/public/backgrounds`
- props live under `frontend/public/props`

## Known polish risks

- Some text in seed data/source is mojibake and can surface in UI.
- Buddy 3D has many model/action paths; new assets should be tested on `/buddy-3d` and `/buddy-room`.
- Some Buddy settings use localStorage fallback. UI should make persistence behavior clear during development.
