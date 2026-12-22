# Phase 1 design system: Obsidian Luxury

## Tokens (`app/globals.css`)
| Semantic token | Dark | Light (ivory) |
|---|---|---|
| `--background` | #080a0d | #f5f1e9 |
| `--surface` / `--sidebar` | #101318 | #fbf8f2 |
| `--surface-elevated` | #15191f | #fffdf9 |
| `--surface-card` | #191e25 | #fffdf9 |
| `--surface-interactive` | #1b2028 | #eee8dc |
| `--border` / `--border-strong` | #292d34 / #363b45 | #e3dccd / #bcb3a1 |
| `--foreground` / `-secondary` / `-muted` | #f2f0eb / #a6a7aa / #747980 | #1c1a17 / #5e5a52 / #8d877b |
| `--accent` / `-hover` / `-muted` | #d6c09a / #e8d6b6 / #9f865d | #72592f / #8a6f43 / #5c4724 |
| `--success` / `--warning` / `--danger` / `--information` | #7cc4a0 / #e0ad62 / #ee8a83 / #8fb0cf | #1d6b47 / #855209 / #ab2f2a / #2c5679 |

Also `--header`, `--overlay`, `--focus-ring`. Each theme sets the base values; semantic names follow.
`--foreground-muted` is for decoration only: as text on panels it fails AA contrast.

## Type
Manrope (interface) and Fraunces (page titles, headline figures), self-hosted at build by `next/font`. Money uses tabular numerals. Smallest shell text is 11px.

## Components
| Component | Role |
|---|---|
| `AppShell` | sidebar, rail tooltip, header, bottom bar |
| `Drawer` | phone and tablet menu on native `<dialog>` |
| `Menu` | header dropdowns with arrow, Home, End and Escape |
| `CommandSearch` | `/` or Ctrl+K |
| `NotificationBell`, `ThemeToggle`, `Breadcrumbs` | header |
| `ConfirmForm`, `Toast`, `ui.tsx` | dialogs, feedback, headers, tables, badges, fields, skeletons |

A separate `components/ui/` folder was not created: `components/ui.tsx` already owns that import path and a second copy would duplicate it.

## Motion (CSS only, no library)
Route and panel entrance 0.28 to 0.45s, sidebar pill 0.4s, menus 0.18s, drawer 0.32s, theme cross-fade 0.22s where the browser supports view transitions. The ambient light is now still. Everything stops under reduced motion.

## Responsive
| Width | Shell |
|---|---|
| 1024px and up | sidebar (248px) or rail (76px), header with search, New, bell, theme, account |
| 768 to 1023px | header plus bottom bar and drawer |
| below 768px | current page name in the header, icon search, 44px controls, safe-area padding |
