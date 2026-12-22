# Phase 3 QA report

## Commands
| Command | Result |
|---|---|
| npm run typecheck | pass |
| npm test | pass (32 passed) |
| npm run test:db | pass |
| npm run build | pass |
| ESLint | not configured in this project |

## Browser and responsive
10 routes at 1440, 1280, 768, 390 and 360px: no page overflow, one heading each. Functional results are in the functional validation report. The only console error seen was an existing 404 on the login page. Labels, activity ordering and settings hint edits made after the browser run are covered by typecheck and build only.

## Accessibility
Native details and dialog elements and labelled controls are used. Screen reader, contrast tool and reduced-motion runs were not done.

## Known issues
- Settings: after "Reset terms", a false "not saved" warning can appear.
- Staff can change a client's due dates, which can change what has been billed (existing rule).
- GST lines print whenever a GST rate is set, even with no GSTIN entered.
- No backup restore exists; backups are manual.
- Not tested: Safari, Firefox, real phone, Vercel, real Google Sheets.