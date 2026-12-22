# Motion architecture

| Layer | Technology | Used for |
|---|---|---|
| A. Cinematic | HyperFrames, pre-rendered to video | sign-in panel only |
| B. Component | existing React helpers (`components/Motion.tsx`: number count, scroll reveal) | dashboard numbers and panels |
| C. CSS | `app/globals.css` | page, module, dialog, drawer, toast, row, chart and hover motion |

No Motion or Framer Motion library exists in this project, and none was added. Layer B stays the small in-house helper; dialogs, drawers, dropdowns and page transitions are CSS.

## Loading rule for layer A (`components/LoginMotion.tsx`)
The still picture is a CSS background (desktop, dark theme). The video is fetched only when **all** hold: width ≥ 1024 px, dark theme, motion not reduced, no data saver or 2g/3g, more than 4 CPU cores, at least 4 GB device memory. It starts 600 ms after page load, pauses when off screen or in a hidden tab, and has a Pause button whose choice is remembered.

## Module treatment (first appearance of cards)
| Module | Motion |
|---|---|
| Dashboard | cards rise |
| Clients, Team | slide in from the side |
| Payments, Reports | ledger wipe |
| Reminders, Activity | drop into place |
| Settings, Account, Backup | quiet fade |
| All page headers | one champagne hairline draws in |

All run once, 0.3–0.6 s, never block clicks, and are switched off by reduced motion and printing.

## Not built
"AI Command Center" and "Automation Center" do not exist in this CRM, and there is no onboarding or brand-introduction flow. No placeholder screens were invented.

## Re-rendering
Source: `motion/login/index.html` (800×960, 10 s, 30 fps, CSS animations, pure black background).

    npx hyperframes@0.10.63 render motion/login --output login.mp4 --quality high --fps 30
    ffmpeg -i login.mp4 -an -c:v libvpx-vp9 -b:v 0 -crf 40 public/motion/login-loop.webm
    ffmpeg -i login.mp4 -an -c:v libx264 -crf 28 -pix_fmt yuv420p -movflags +faststart public/motion/login-loop.mp4
    ffmpeg -ss 4 -i login.mp4 -frames:v 1 -q:v 5 public/motion/login-poster.jpg
