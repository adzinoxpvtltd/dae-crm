# Phase 5 architecture

## Compatibility assessment (done before any code)
| Area | Found | Decision |
|---|---|---|
| Data store | Google Sheets, 7 tabs | No schema change. Automation on/off uses `Settings` keys; AI usage and automation history use `AuditLog`. |
| Auth and roles | owner / admin / staff; `canViewClient` | Reused. Every new page and action checks on the server. |
| Money | `lib/finance.ts` | Reused for every figure. No money logic was added or changed. |
| Reminders | request, approve, send by hand | Reused. Nothing new can send. |
| Scheduler / queue | none | Automations are checked on page view or "Run now". No background jobs are claimed. |
| AI provider | none configured | Optional adapter, off by default. |
| Phase 4 blockers | none critical | One High item stays open by the owner's choice: staff can change a client's due date. |

## Modules
| File | Role | Touches network or writes? |
|---|---|---|
| `lib/intel/insights.ts` | Insights, follow-ups, client view, record flags | No. Pure functions. |
| `lib/intel/automations.ts` | Automation rules and states | No. Pure functions that return proposals. |
| `lib/intel/data.ts` | Records the signed-in user may see | Reads |
| `lib/intel/run.ts` | Evaluates a rule, drops handled items | Reads |
| `lib/intel/usage.ts` | Usage, limits, cost estimate from the log | No |
| `lib/intel/ai/config.ts` | Server environment to settings | No |
| `lib/intel/ai/provider.ts` | `AiProvider` interface and the Anthropic adapter | Network |
| `lib/intel/ai/tasks.ts` | Prompts and validation of answers | No |
| `lib/intel/ai/service.ts` | Limits, call, logging | Network and log |
| `app/(app)/intelligence/*` | Page and actions | |
| `app/(app)/automations/*` | Page and actions | Creates only Pending reminders, after approval |

Routes added: `/intelligence` (all roles, content filtered by role), `/automations` (owner and admin).

## What is what on screen
- "Verified CRM records": values read directly from records.
- "Calculated from CRM records": deterministic calculations, with method and limitations.
- "AI-generated" / "AI interpretation": model output that passed validation.
- "Awaiting approval": automation proposals.
- Predictions: **none are made**. There is no documented forecasting method for this data.

## Dependencies
No package was added. The adapter uses `fetch`. Anthropic's official TypeScript SDK is the usual route; adopting it later only changes `provider.ts`.
