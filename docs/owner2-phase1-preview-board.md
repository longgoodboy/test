# Owner 2 Preview Board

Last reviewed from source: 2026-06-15.

This file is a review checklist for Buddy 2D visuals.

## Current Buddy

Main Buddy:

```text
chasam
```

Preview path:

```text
/buddies/chasam/icon.png
```

Live2D model path:

```text
/buddies/chasam/011chasham.model3.json
```

Skin path:

```text
/buddies/skinchasam/140maneki/140maneki.model3.json
```

## Current room backgrounds

Preview these in Buddy Room:

```text
/2d_backgrounds/cozy_study_room.png
/2d_backgrounds/calm night study room.png
/2d_backgrounds/bright plant-themed study room.png
/2d_backgrounds/a dreamy space-themed study room.png
```

## States to review

| State | Review in UI |
| --- | --- |
| idle | default room load |
| happy | reward/positive result |
| focus | start study/focus context |
| thinking | quiz review or newsfeed item |
| calm | fallback/error/no activity |

## Review checklist

- [ ] Buddy renders in `/buddy-room`.
- [ ] Buddy does not cover primary controls.
- [ ] Background fills the expected area.
- [ ] Text remains readable over background.
- [ ] Live2D fallback is acceptable if model fails.
- [ ] Mobile layout does not crop important parts.
- [ ] Newsfeed panel can collapse/hide without breaking the room.
- [ ] State changes feel connected to the user action.

## Notes

Any new preview item should be added to `owner2-phase1-asset-contract.md` and wired through `owner2Buddy2DContract.ts`.
