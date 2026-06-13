# Theme System

## Overview

The frontend uses a centralized theme token system built on:

- CSS variables in [frontend/src/styles.css](/D:/Ai%20team%2010/C2-App-010/frontend/src/styles.css)
- semantic Tailwind colors in [frontend/tailwind.config.cjs](/D:/Ai%20team%2010/C2-App-010/frontend/tailwind.config.cjs)
- `ThemeProvider` in [frontend/src/theme/ThemeProvider.tsx](/D:/Ai%20team%2010/C2-App-010/frontend/src/theme/ThemeProvider.tsx)
- `ThemeToggle` in [frontend/src/components/ThemeToggle.tsx](/D:/Ai%20team%2010/C2-App-010/frontend/src/components/ThemeToggle.tsx)

Supported theme preferences:

- `light`
- `dark`
- `system`

The user's preference is stored in `localStorage` under `buddy-study-theme`.

## Core Tokens

Main UI tokens:

- `--background`
- `--foreground`
- `--card`
- `--card-foreground`
- `--muted`
- `--muted-foreground`
- `--border`
- `--input`
- `--primary`
- `--primary-foreground`
- `--accent`
- `--accent-foreground`
- `--overlay`
- `--ring`

Buddy Room tokens:

- `--room-shell-start`
- `--room-shell-end`
- `--room-panel`
- `--room-panel-border`
- `--room-panel-foreground`
- `--room-control`
- `--room-control-hover`
- `--room-floor`
- `--room-floor-opacity`
- `--room-shadow-opacity`
- `--room-bubble`
- `--room-bubble-foreground`
- `--room-bubble-badge`
- `--room-bubble-badge-foreground`
- `--room-bubble-tail-border`

## Tailwind Usage

Prefer semantic classes instead of hard-coded colors:

- `bg-background`
- `text-foreground`
- `bg-card`
- `text-card-foreground`
- `border-border`
- `bg-muted`
- `text-muted-foreground`
- `bg-primary`
- `text-primary-foreground`

Examples:

```tsx
<div className="border border-border bg-card text-card-foreground" />
<button className="bg-primary text-primary-foreground" />
<p className="text-muted-foreground" />
```

Avoid adding new classes like:

- `bg-white`
- `text-black`
- `text-white`
- `border-slate-200`
- `bg-slate-50`

## Adding Or Updating Tokens

1. Update the light token values in `:root` inside [frontend/src/styles.css](/D:/Ai%20team%2010/C2-App-010/frontend/src/styles.css).
2. Update the dark token values in `html[data-resolved-theme="dark"]`.
3. If the token should be available in Tailwind utility classes, add it in [frontend/tailwind.config.cjs](/D:/Ai%20team%2010/C2-App-010/frontend/tailwind.config.cjs).
4. Replace hard-coded classes in components with semantic classes.
5. Run `npm --prefix frontend run build`.

## Adding A New Themed Component

Use semantic classes first:

```tsx
<section className="rounded-2xl border border-border bg-card text-card-foreground">
  <p className="text-muted-foreground">Subtitle</p>
  <button className="bg-primary text-primary-foreground">Action</button>
</section>
```

If the component needs special visuals, add a dedicated CSS variable instead of hard-coding light/dark values directly inside the component.

## Buddy Room Notes

Buddy Room visuals are also theme-aware now:

- background shell
- floor
- overlay panels
- action controls
- mood/chat bubble surfaces
- light intensity tuning
- shadow strength

If you need to tune Buddy Room readability, start with the `--room-*` tokens and the scene theme config in [frontend/src/components/buddy/BuddyScene.jsx](/D:/Ai%20team%2010/C2-App-010/frontend/src/components/buddy/BuddyScene.jsx).
