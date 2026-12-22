# Implementation plan

| Step | Owner | Files |
|---|---|---|
| Tokens, typography, primitives | Lead | `app/globals.css`, `app/layout.tsx`, `components/ui.tsx` |
| Shell, command search, user menu | Lead | `components/AppShell.tsx`, new `CommandSearch`, `app/api/search` |
| Dashboard, charts, invoice colours | Lead | `app/(app)/dashboard`, `components/Charts.tsx`, `lib/invoice.ts` |
| Client pages | Agent | `app/(app)/clients/**`, `ClientForm`, `ImportForm`, `FirstPaymentToggle` |
| Payment pages | Agent | `app/(app)/payments/**`, `PaymentFields`, `Terms` |
| Operations and admin pages | Agent | reminders, reports, team, activity, settings, account, backup |
| Authentication and system pages | Agent | login, forgot, reset, not-found, error, offline |
| Integration, QA, reports | Lead | all |

Rules: agents edit only their own files, use shared tokens (no hex values), and do not change actions or `lib/`.
Motion uses CSS and small React helpers; no animation library is added (no bundle cost, no version risk).
