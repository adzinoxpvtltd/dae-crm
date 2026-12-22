# Phase 4 — File changelog

| File | Change | Reason |
|---|---|---|
| `lib/db.ts` | parse hand-typed money and dates; `rows` lock; delete guard; `withPaymentLock` | data integrity |
| `app/(app)/payments/actions.ts` | edit and restore run under the payment lock; limit only checked when amount rises | overpayment race, blocked edits |
| `app/(app)/clients/actions.ts` | resume/close date check; only writer or manager removes a link | wrong billing, permission gap |
| `app/(app)/account/actions.ts` | limit current-password attempts (8 per 15 min) | guessing |
| `app/(app)/reminders/[id]/page.tsx` | stale reminder warning | wrong amount sent |
| `app/(app)/error.tsx` (new) | page-level error boundary | keep navigation |
| `app/globals.css` | input border and hover rules | contrast, error visibility |
| `app/layout.tsx`, `public/icons/favicon-48.png` (new, 2 KB) | tab icon | 404 |
| `components/ActionForm.tsx` | error summary lists messages | hidden errors |
| `components/ConfirmForm.tsx` | pending state, close after submit | double submit, stuck dialog |
| `components/Toast.tsx` | signed-out pages show only the app's own notice | spoofed messages by link |
| `components/WhatsAppSender.tsx` | confirm before marking Sent | accidental tap |
| `components/Charts.tsx` | bar opacity | contrast |
| `components/ui.tsx` | removed unused `StatCard` | dead code |
| `next.config.ts` | Content-Security-Policy (`frame-ancestors`, `object-src`, `base-uri`) | hardening |
| `tests/db-mock.check.ts` | checks for typed cells and delete guard | regression cover |
| `docs/phase-4/` | reports and screenshots | documentation |

Deleted files: none. Dependency changes: none.
