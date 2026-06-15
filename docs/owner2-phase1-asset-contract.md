# Owner 2 Asset Contract

Last reviewed from source: 2026-06-15.

This file documents Buddy 2D assets that the frontend can rely on.

## Main 2D Buddy

Current main 2D Buddy:

```text
chasam
```

Primary source folders:

```text
frontend/public/buddies/chasam
frontend/public/buddies/skinchasam/140maneki
```

Important files currently present:

```text
frontend/public/buddies/chasam/011chasham.model3.json
frontend/public/buddies/chasam/011chasham.moc3
frontend/public/buddies/chasam/icon.png
frontend/public/buddies/chasam/animations/gsku.motion3.json
frontend/public/buddies/chasam/animations/taiki.motion3.json
frontend/public/buddies/chasam/expressions/*.exp3.json
frontend/public/buddies/skinchasam/140maneki/140maneki.model3.json
frontend/public/buddies/skinchasam/140maneki/icon.png
```

Frontend source of truth:

```text
frontend/src/components/buddy/owner2Buddy2DContract.ts
frontend/src/components/buddy/Live2DBuddyCanvas.tsx
```

## Buddy state names

Recommended state names for frontend code:

| State | Use |
| --- | --- |
| `idle` | default room state |
| `happy` | reward, good quiz, completed task |
| `focus` | focus/study action |
| `thinking` | quiz review, newsfeed learning, low score |
| `calm` | error fallback, no activity, rest state |

New states should be added only if:

- there is a clear product context
- the asset exists or has a documented fallback
- `owner2Buddy2DContract.ts` is updated

## 2D backgrounds

Current 2D background folder:

```text
frontend/public/2d_backgrounds
```

Current files:

```text
a dreamy space-themed study room.png
bright plant-themed study room.png
calm night study room.png
cozy_study_room.png
```

## Asset rules

- Public paths should be referenced from `/buddies/...` or `/2d_backgrounds/...`.
- Do not hardcode absolute local disk paths.
- Keep filenames stable once referenced in code.
- If a file has spaces, test it in the browser before shipping.
- Add a fallback image/state for any optional asset.

## Handoff checklist

Before Owner 2 hands an asset to another owner:

- [ ] asset exists under `frontend/public`
- [ ] public URL path is documented
- [ ] intended state/context is documented
- [ ] component using it has a fallback
- [ ] mobile and desktop rendering were checked
