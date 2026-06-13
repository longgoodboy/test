# Owner 2 Phase 1 Preview Board

Preview board nay dung de review nhanh asset direction cua Buddy 2D phase 1.

## Buddy duoc chot

- Buddy chinh: `chasam`
- Render mode: `live2d`
- Preview icon: `/buddies/chasam/icon.png`
- Reward skin preview: `/buddies/skinchasam/140maneki/icon.png`

## State board

| State | Preview asset | Expression | Motion | Context |
| --- | --- | --- | --- | --- |
| `idle` | `/buddies/chasam/011chasham.model3.json` | `regoff` | `taiki` | `room` |
| `focus` | `/buddies/chasam/011chasham.model3.json` | `regoff` | `taiki` | `focus` |
| `happy` | `/buddies/chasam/011chasham.model3.json` | `niyari` | `taiki` | `break` |
| `sleepy` | `/buddies/chasam/011chasham.model3.json` | `nho` | `taiki` | low energy override |
| `excited` | `/buddies/chasam/011chasham.model3.json` | `niyari` | `gsku` | `progress` / `reward` |

## Background board

| Background key | Label | Render mode | Note |
| --- | --- | --- | --- |
| `css:room-backgrounds/sunny` | `Sunny Room` | `css-scene` | background 2D dau tien cua phase 1 |

## Reward preview board

| Reward visual | Preview asset | Note |
| --- | --- | --- |
| `Classic Chasam` | `/buddies/chasam/icon.png` | base preview |
| `Maneki Gift` | `/buddies/skinchasam/140maneki/icon.png` | reward skin preview |

## Review checklist

- [ ] State nao cung co ten ro rang va context ro rang
- [ ] Buddy preview va reward preview khop voi room thuc te
- [ ] Background dau tien da duoc chot de unblock UI
- [ ] Owner 1 co the doc board nay va noi vao UI ma khong can doan them
