# Owner 2 Plan - Buddy 2D and Frontend

Last reviewed from source: 2026-06-15.

## Ownership

Owner 2 owns the Buddy-facing frontend experience:

- Buddy Room UI
- 2D Buddy visual behavior
- Live2D/2D asset integration
- Buddy dialogue presentation
- newsfeed panel presentation
- reward/room visual progression
- responsive and visual polish for Buddy surfaces

Owner 2 does not own:

- backend auth
- database schema
- quiz scoring
- generated quiz algorithm
- deployment secrets
- VRM/VRMA low-level 3D engine internals, unless coordinating with Owner 3

## Current source of truth

Important files:

- `frontend/src/pages/BuddyRoomPage.tsx`
- `frontend/src/components/buddy/BuddyRoom.jsx`
- `frontend/src/components/buddy/BuddyScene.jsx`
- `frontend/src/components/buddy/Live2DBuddyCanvas.tsx`
- `frontend/src/components/buddy/BuddyNewsfeedPanel.tsx`
- `frontend/src/components/buddy/BuddyDialogueCard.tsx`
- `frontend/src/components/buddy/BuddyStatusPanel.tsx`
- `frontend/src/components/buddy/BuddyStatsPanel.tsx`
- `frontend/src/components/buddy/owner2Buddy2DContract.ts`
- `frontend/public/buddies/chasam`
- `frontend/public/2d_backgrounds`

## Current status

Already present:

- Buddy Room page
- Buddy visual components
- Live2D canvas component
- main 2D Buddy contract file
- newsfeed panel component
- room preference localStorage hook
- active Buddy hook with API/local fallback
- several 2D backgrounds

Needs cleanup/improvement:

- copy/seed text contains mojibake in some places
- some state is localStorage fallback and should be coordinated with backend before treating it as persistent
- newsfeed is available, but feed-to-learning action is not complete
- Buddy emotion/state is mostly UI-level and needs backend event persistence later

## Phase plan

### Phase A - Stabilize current Buddy Room

- verify Buddy Room loads after login
- verify active Buddy comes from API when token exists
- clean broken display text surfaced in Buddy components
- document asset paths and supported states
- make empty/loading/error states polished

### Phase B - Connect visual state to real actions

- define frontend state names for focus, quiz, reward, idle and error
- map backend events to Buddy mood/dialogue
- keep fallback dialogue templates in frontend
- show mission/reward outcomes clearly in room

### Phase C - Newsfeed learning layer

- keep newsfeed panel stable with loading, ready, empty, error and hidden/collapsed states
- add click behavior that can start a vocabulary/review/quiz action
- coordinate feed item payload with backend
- keep the panel subordinate to the study loop

### Phase D - Room progression

- show unlocked backgrounds/items from backend data
- avoid local-only unlocks for anything product-critical
- keep visual reward state testable and reversible

## Definition of done

- Buddy Room works on desktop and mobile
- visual state is connected to a real user action or clear fallback
- no new asset path is undocumented
- no UI copy depends on broken mojibake strings
- feature can be tested with a fresh account
