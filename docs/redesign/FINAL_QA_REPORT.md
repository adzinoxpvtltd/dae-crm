# Final QA report (22 Dec 2026)

All browser testing ran on made-up data (`tests/fixtures/demo-data`), never on the real sheet.

## Checks
| Check | Result | Status |
|---|---|---|
| `npm run typecheck` | pass | Verified |
| `npm test` | 32 of 32 | Verified |
| `npm run test:db` | pass | Verified |
| `npm run build` | pass | Verified |
| Dependencies | unchanged | Verified |

Test runs used a short drive path: on this computer the folder path is too long for the esbuild binary.

## Browser (Chromium)
| Area | What was checked | Status |
|---|---|---|
| 22 pages at 1440, 1280, 768, 375 px | no page overflow, one h1, no console errors | Verified (measured) |
| 1440 and 375 px | screenshots reviewed for the main pages | Verified |
| 1280 and 768 px | measured only; some tables scroll inside their panel | Not verified by eye |
| Light theme | dashboard, clients, payments, client, login reviewed | Verified |
| Contrast of text tokens | dark 6.9:1 or better, light 5.7:1 or better | Verified (computed) |
| Add client with payment, edit, void, restore, invoice PDF | worked | Verified |
| Staff request, owner approval, WhatsApp link, mark sent | worked (WhatsApp itself not opened) | Verified |
| CSV check and import, backup and CSV exports | worked | Verified |
| Command search, user menu, Escape | worked | Verified |
| Staff and admin restrictions | pages redirect, APIs return 403/404, search lists only own clients | Verified |
| Reduced motion | no running animations | Verified |
| Sidebar collapse and tooltip | worked | Verified |
| Forgot and reset password submission | pages render; flow not run | Not verified |
| Print, PWA install, offline page | not run | Not verified |
| Screen reader, keyboard-only pass, loading and error screens | not run | Not verified |
| Real Google Sheets, Vercel, real phone, speed scores | not available | Blocked |

## Security regression
Server actions, `lib/auth.ts`, `lib/permissions.ts` and money calculations were not edited. One read-only endpoint was added (`/api/search`); it needs a session and filters with `canViewClient`. Verified for staff scope.
