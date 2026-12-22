# Phase 1 QA report

Browser tests ran in Chromium on made-up data (`tests/fixtures/demo-data`).

## Checks
| Check | Before Phase 1 | After |
|---|---|---|
| typecheck | pass | pass |
| unit tests | 32/32 | 32/32 |
| database mock check | pass | pass |
| production build | pass | pass |

## Browser
| Area | Result | Status |
|---|---|---|
| 19 signed-in pages at 320, 375, 768, 1024, 1440px | no page overflow, one h1, no console errors | Verified (measured) |
| Shell screenshots at 1440, 1024, 768, 375px | reviewed | Verified |
| Sidebar arrows, collapse, rail tooltip at 600px height | worked | Verified |
| Quick actions menu with arrows and Escape | worked | Verified |
| Drawer: open, Tab stays inside, Escape, focus return, scroll lock, close on navigation and on widening | worked | Verified |
| Notifications: opens, New marker clears on second open, fits 375px, closes when focus leaves | worked | Verified |
| Search on phone and staff scope | staff see only their own clients and permitted pages | Verified |
| Theme switch and browser bar colour | worked | Verified |
| Staff navigation | no Reports, Team, Settings or Backup | Verified |
| Reduced motion | covered by the global rule; checked in the previous round, not re-run | Not verified this round |
| Notification error and retry state | code reviewed only | Not verified |
| Screen reader | not run | Not verified |
| Safari, Firefox, real phone, Vercel, real Google Sheets | not available | Blocked |

## Review
A second agent reviewed the shell code and reported 8 issues (rail link names, drawer on rotation, menu and notification focus, tooltip on scroll, search arrows). All were fixed; most were re-tested above.

## Known issues
- The blue and violet logo sits beside a champagne accent; the brand asset was not recoloured.
- Opening search or notifications reads the Google Sheet and counts toward its per-minute limit.
