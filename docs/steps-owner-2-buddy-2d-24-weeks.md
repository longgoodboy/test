# Owner 2 Steps - Buddy 2D and Frontend

Last reviewed from source: 2026-06-15.

This is the execution checklist for Owner 2.

## Immediate checklist

- [ ] Open `/buddy-room` with a logged-in user.
- [ ] Verify active Buddy loads from `/buddies/active`.
- [ ] Verify fallback still works if API is unavailable.
- [ ] Verify `chasam` Live2D/2D assets load from `frontend/public/buddies/chasam`.
- [ ] Verify room backgrounds load from `frontend/public/2d_backgrounds`.
- [ ] Verify newsfeed panel handles loading, ready, empty and error states.
- [ ] Fix visible mojibake strings in Buddy UI or seed data.
- [ ] Test mobile layout.

## Component checklist

| Component | Check |
| --- | --- |
| `BuddyRoomPage.tsx` | orchestrates data/state and passes props clearly |
| `BuddyRoom.jsx` | layout does not hide core study actions |
| `BuddyScene.jsx` | visual state is stable and asset-safe |
| `Live2DBuddyCanvas.tsx` | handles missing model/core gracefully |
| `BuddyNewsfeedPanel.tsx` | has loading/error/empty/retry/collapse behavior |
| `owner2Buddy2DContract.ts` | documents states, paths, anchors and mapping |

## Integration steps

1. Confirm API payloads from `buddiesApi`, `dashboardApi` and `newsfeedApi`.
2. Map app contexts to Buddy states.
3. Add or update fallback dialogue copy.
4. Test with fresh user and existing user.
5. Test with backend running and backend stopped.
6. Document any new asset in `owner2-phase1-asset-contract.md`.

## Suggested state mapping

| Context | Buddy state |
| --- | --- |
| first load | idle |
| dashboard good streak | happy |
| starting focus | focus |
| quiz submitted high score | happy |
| quiz submitted low score | thinking |
| no activity yet | calm |
| feed item selected | thinking |
| reward claimed | happy |
| API error | calm |

## Handoff rule

Any new visual state must include:

- state name
- intended context
- asset path or fallback asset
- expected dimensions/anchor behavior
- empty/error fallback
