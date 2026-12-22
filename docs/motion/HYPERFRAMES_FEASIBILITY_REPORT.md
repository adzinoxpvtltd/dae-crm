# HyperFrames feasibility report (23 Dec 2026)

## What it is
HeyGen's open-source (Apache-2.0) framework that renders HTML/CSS/JS animation timelines into deterministic video (MP4, WebM, MOV, GIF) using headless Chrome and FFmpeg. It is not an animation library for interactive UI.
Sources: https://github.com/heygen-com/hyperframes , https://hyperframes.heygen.com/developers/overview , https://hyperframes.heygen.com/guides/rendering.md

## Two ways into a web app
| Option | How | Assessment |
|---|---|---|
| **A. Pre-rendered video (recommended)** | render on a developer machine, ship MP4/WebM + poster, play with `<video>` | no runtime dependency; lazy-loadable; easy static fallback; file size must be controlled |
| B. `@hyperframes/player` | web component that runs the composition live in a sandboxed iframe | adds a player, `@hyperframes/core`, an iframe and a timeline library at runtime; browser matrix, reduced-motion and React guidance are not documented |

## Compatibility
| Item | Needed | This machine / project |
|---|---|---|
| Node | 22.19+ | 22.23.4 |
| FFmpeg | yes | present |
| Headless Chrome | yes | not yet checked for HyperFrames |
| CLI version (npm) | 0.10.63, about 28.5 MB unpacked before dependencies | not installed |
| Windows rendering | not explicitly documented | to be proven by a test render |

## Where it fits in this CRM
- **Login background:** yes. One short silent loop, desktop only, after the page is usable.
- **Brand introduction / onboarding:** possible, but the app has no onboarding flow today.
- **AI Command Center, Automation Center:** these modules do not exist. Motion will not be built for them, and no placeholder screens will be invented.
- **Operational pages** (dashboard, clients, payments and the rest): no. They keep CSS motion.

## Existing motion
No Motion/Framer Motion is installed. The app uses CSS keyframes and a small `components/Motion.tsx`. Adding a second engine is not justified.

## Not documented by HyperFrames
Player size and browser support, reduced-motion behaviour, React/Next.js integration.

## Decision
Option A for the login loop only. Rendering needs the `hyperframes` npm package (and possibly a headless Chrome) downloaded to a temporary folder outside the project.

## Outcome
The download was approved and Option A was built. `hyperframes` 0.10.63 was installed in a temporary folder outside the project (80 packages); rendering also fetched chrome-headless-shell. Windows rendering works: 300 frames in about 15 s with hardware GPU. Telemetry was switched off with `DO_NOT_TRACK` and `HYPERFRAMES_NO_TELEMETRY`.
