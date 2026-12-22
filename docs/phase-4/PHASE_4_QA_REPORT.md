# Phase 4 — QA report

## Commands
| Command | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` | 32 / 32 pass |
| `npm run test:db` | pass |
| `npm run build` | pass |
| `npm audit --omit=dev` | 0 vulnerabilities |
| ESLint | not run (not configured) |
| End-to-end suite | none in the project; browser workflows were scripted by hand |

## Workflows (dev server, synthetic demo data held in memory)
| Workflow | Result |
|---|---|
| A: create, edit, persist, search a client | pass |
| B: payment, INV number, 6,000 balance, PDF, overpay refused, void, restore | pass |
| C: reminder, WhatsApp link (number and name), confirm, mark Sent; approval dialog | pass; message was not actually sent |
| D: report total equals exported CSV (₹89,000) | pass |
| E: owner, admin, staff, anonymous access | pass (see security audit) |
| F: settings persist, reset-terms dialog closes, wrong current password refused | pass; a successful password change was last tested in Phase 3 |
| G: backup ZIP (7 CSVs + README, no hashes); files loaded into an isolated folder: 13 clients, 11 payments, ₹89,000, no orphans or duplicate invoice numbers | pass |
| H: wrong password, logout, protected page after logout, forgot-password page | pass; no email/reset-link round trip |

19 routes × 7 sizes (1920 to 360 px): no horizontal overflow, one h1 each. Console: one `/favicon.ico` 404 (fixed). Production login page: no errors.

## Accessibility
Automated DOM checks: no unlabelled visible control; 1,393 text elements per theme met contrast (text over gradients was skipped). Keyboard: skip link first; search opens with Ctrl+K, arrows, Enter; Esc closes. Reduced motion: no long animation on the login page. No axe run and **no screen reader test**.

## Not verified
Real Google Sheets and its rate limits, Vercel, Safari, Firefox, real phones, screen readers, the new error screen being triggered, concurrent edit/restore, keyboard double-submit in dialogs, the stale-reminder warning in the browser, link removal by a non-writer.

## Known issues
- After "Reset terms" a false "not saved" warning can appear (from Phase 2/3; not rechecked).
- Unsaved-changes warning does not cover browser Back/Forward.
- Very long voided-receipt text could overlap the refund box.
- Payments CSV export filters by date range only.
- Import: if the activity log write fails, an error is shown although rows were saved.
