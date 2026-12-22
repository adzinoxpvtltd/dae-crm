# Phase 5 implementation report

## Delivered
| Area | What works |
|---|---|
| Intelligence page `/intelligence` | Business insights, financial view, follow-ups, client view, message drafts, AI activity |
| Insights | Collections vs same days last month, overdue concentration, three-month collection rate, new clients, active share, reminder follow-through, approval backlog. Each shows data, period, method, limitations and next step, and appears only with enough records |
| Financial view | Billed vs received, status breakdown, method split, latest invoices, same-day duplicate and voided-payment flags |
| Client view | Balances, payment history count, risk indicators with evidence, linked timeline |
| Messages | 6 types, English and Hinglish, templates always; AI wording optional. Reminders go only through the approval flow |
| Automations `/automations` | 6 rules with on/off, run now, approval, dismiss, history |
| Dashboard | Optional "Observations" list; non-important items can be hidden for the day |
| AI layer | Provider interface, Anthropic adapter, validation, limits, usage log |
| Navigation and activity | Menu entries, breadcrumbs, "AI & automation" activity category |

## Not delivered or reduced
- No live AI provider was configured or called.
- No forecasts, and no trend of retention over time (status history is not stored).
- "Service update" messages start from a template with a blank for the update.
- No background scheduler and no automatic notifications from automations.
- No cancel button on a running AI request; it ends at the timeout.
- One provider adapter only.
- Usage limits are set by server variables, not from the Settings screen.

## Unchanged
Database schema, authentication, roles, money calculations, invoices, GST, void/restore, reminder approval.
