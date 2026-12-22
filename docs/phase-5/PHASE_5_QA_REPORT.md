# Phase 5 QA

## Commands (final run)
| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` | 51 of 51 pass (32 existing, 19 new) |
| `npm run test:db` | pass |
| `npm run build` | pass |
| `npm audit` | 0 vulnerabilities |

No lint or end-to-end suite exists in the project.

## Browser (Chromium, demo data, local dev server)
- Owner: insights, finance, follow-ups, drafts (valid, invalid, rate limit, timeout), summary, automations (switch on, run, approve, dismiss), activity filter.
- Two tabs approving the same item at once: one reminder created, the other refused.
- Admin: draft, summary, submit a reminder.
- Staff: redirected from `/automations`; no finance or insights; only own clients listed; a forged client id was refused and its client view did not open.
- AI off: state shown, templates work, other main pages answer 200.
- No horizontal overflow on `/dashboard`, `/intelligence`, `/automations` and a client view at 360, 390, 768, 1024, 1440 and 1920 px in both themes.

The layout, staff and timeout checks ran before the audit fixes; after the fixes a shorter pass (admin drafts, summary, reminder, automations, AI off) was run.

## Found in testing and fixed
- Automation decisions and history appeared one step late, because the log was written after the response. Now written before it.
- Breadcrumb said "Details" on the new pages.

Console: a hydration warning appeared during screenshot runs; its only difference was a `caret-color` style that the screenshot tool injects. A `/favicon.ico` 404 also appears.

## Not tested
Real Google Sheets, Vercel, a real AI provider, Safari, Firefox, real phones, screen readers, full keyboard pass of the new pages, load and performance.
