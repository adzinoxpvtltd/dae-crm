# Phase 2 QA report

Chromium, local development server, made-up data.

## Checks
| Check | Result |
|---|---|
| typecheck | pass |
| unit tests | 32/32 pass |
| database mock check | pass |
| production build | pass |

## Browser
| Area | Status |
|---|---|
| 11 pages at 1920, 1440, 1280, 1024, 768, 390, 360px: no page overflow, one heading | Verified |
| Create and edit client, unsaved-change warning | Verified |
| CSV check with one good and one bad row, import, search finds the client | Verified |
| Client search with no result | Verified |
| Add, edit, void, restore payment; double click | Verified |
| Invoice PDF download and both pages viewed | Verified |
| Receipt and its print view | Screen verified; print view captured, not printed on paper |
| Staff cannot see an unassigned client, receipt, invoice or export | Verified |
| Drag and drop of a CSV file | Not verified (file chosen with the picker) |
| Reduced motion, screen reader | Not verified |
| Safari, Firefox, real phone, Vercel, real Google Sheets | Blocked (not available) |

The only console error seen was a 404 on the login page that was also present before Phase 2.

## Known issues
- A voided receipt with extremely long void reason, payer name and reference together could overlap the refund box on page 1 (not reproduced).
- The unsaved-change warning does not cover browser Back/Forward.
- Export CSV on Payments filters by date range only.
- If the audit write fails after an import, an error is shown although clients were saved (older behaviour).
- On Windows, `npm test` can fail from this very long folder path; it passes from a short drive mapping.