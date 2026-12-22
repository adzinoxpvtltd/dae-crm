# Phase 5 file changes

## New
- `lib/intel/insights.ts`, `automations.ts`, `data.ts`, `run.ts`, `usage.ts`
- `lib/intel/ai/config.ts`, `errors.ts`, `provider.ts`, `tasks.ts`, `service.ts`
- `app/(app)/intelligence/page.tsx`, `panels.tsx`, `actions.ts`
- `app/(app)/automations/page.tsx`, `actions.ts`
- `components/Observations.tsx`
- `tests/intel.test.ts`
- `docs/phase-5/` (9 reports)

## Changed
| File | Change |
|---|---|
| `lib/db.ts` | `withLock` exported; new `auditNow`; `audit` uses it |
| `components/AppShell.tsx` | two menu entries |
| `components/Breadcrumbs.tsx` | two labels |
| `app/(app)/dashboard/page.tsx` | Observations section |
| `app/(app)/activity/page.tsx`, `labels.ts` | AI & automation category and labels |
| `app/globals.css` | entrance motion for the two pages |
| `.env.example` | optional AI variables, commented out |

No dependency added, no schema change, no CSV data or `.env.local` change.
