# Route inventory

Generated from the source tree. Access is read from the guard each file calls; row-level checks (`canViewClient`) come on top.

| URL | File | Access |
|---|---|---|
| `/account` | `app/(app)/account/page.tsx` | any signed-in user |
| `/activity` | `app/(app)/activity/page.tsx` | any signed-in user |
| `/backup` | `app/(app)/backup/page.tsx` | owner |
| `/clients/[id]/edit` | `app/(app)/clients/[id]/edit/page.tsx` | any signed-in user |
| `/clients/[id]` | `app/(app)/clients/[id]/page.tsx` | any signed-in user |
| `/clients/import` | `app/(app)/clients/import/page.tsx` | owner, admin |
| `/clients/new` | `app/(app)/clients/new/page.tsx` | any signed-in user |
| `/clients` | `app/(app)/clients/page.tsx` | any signed-in user |
| `/dashboard` | `app/(app)/dashboard/page.tsx` | any signed-in user |
| `/payments/[id]/edit` | `app/(app)/payments/[id]/edit/page.tsx` | owner, admin |
| `/payments/[id]/receipt` | `app/(app)/payments/[id]/receipt/page.tsx` | any signed-in user |
| `/payments/new` | `app/(app)/payments/new/page.tsx` | any signed-in user |
| `/payments` | `app/(app)/payments/page.tsx` | any signed-in user |
| `/reminders/[id]` | `app/(app)/reminders/[id]/page.tsx` | any signed-in user |
| `/reminders` | `app/(app)/reminders/page.tsx` | any signed-in user |
| `/reports` | `app/(app)/reports/page.tsx` | owner, admin |
| `/settings` | `app/(app)/settings/page.tsx` | owner |
| `/team/[id]` | `app/(app)/team/[id]/page.tsx` | owner, admin |
| `/team` | `app/(app)/team/page.tsx` | owner, admin |
| `/forgot-password` | `app/forgot-password/page.tsx` | public |
| `/login` | `app/login/page.tsx` | public (redirects if signed in) |
| `/` | `app/page.tsx` | public (redirects if signed in) |
| `/reset-password` | `app/reset-password/page.tsx` | public |
| `/api/backup` | `app/api/backup/route.ts` | owner |
| `/api/export/[type]` | `app/api/export/[type]/route.ts` | checked in handler |
| `/api/invoice/client/[id]` | `app/api/invoice/client/[id]/route.ts` | checked in handler |
| `/api/invoice/payment/[id]` | `app/api/invoice/payment/[id]/route.ts` | checked in handler |
| `/api/notifications` | `app/api/notifications/route.ts` | checked in handler |
| `/api/templates/clients` | `app/api/templates/clients/route.ts` | checked in handler |
