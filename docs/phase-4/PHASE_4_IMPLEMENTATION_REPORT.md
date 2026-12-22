# Phase 4 — Implementation report (23 Dec 2026)

Method: four read-only specialist audits (security; data and integrations; accessibility, UX and code quality; independent final audit of the changes), with all fixes, testing and measurement done in one coordinating session. The other roles in the brief were covered inside these.

## Inventory
- **Routes:** dashboard; clients (list, new, import, detail, edit); payments (list, new, edit, receipt); reminders (list, detail); reports; team (list, member); activity; settings; account; backup; login, forgot-password, reset-password.
- **API:** backup, export/[type], invoice/client/[id], invoice/payment/[id], notifications, search, templates/clients.
- **Server actions:** account (1), clients (12), clients/import (1), payments (4), reminders (5), settings (2), team (4), login/logout (2), forgot (1), reset (1). Each form in the UI submits to one of these.
- **Data operations (`lib/db.ts`):** users, clients, notes, payments, reminders, audit, settings.
- **Components:** 28 files plus `components/clients/`. **Libraries:** auth, permissions, finance, gst, invoice, invoice-number, import, csv, sheets, settings, rate-limit, reset-token, validation, utils and others.
- **Integrations:** Google Sheets, WhatsApp click-to-chat, in-app notifications, PWA, optional Upstash/KV rate limiting, backup ZIP.
- **Roles:** owner, admin, staff (`lib/permissions.ts`).

## Work done
**Data integrity**
- A date typed by hand into the Sheet as `12-05-2026` was billed from year 12 (over 100 months). It is now read as DD-MM-YYYY; an impossible date bills nothing and shows as empty.
- `15,000` or `₹15000` typed in the Sheet was read as 0. It is now read as 15000.
- Payment edit and restore now check the balance inside the same queue as new payments.
- Cell updates and client deletion share a lock, so deleting rows cannot shift a write onto another record (within one server instance).
- A client holding the latest invoice number can no longer be deleted (the number would be issued again). Archive instead.
- Editing a payment's reference or notes is no longer blocked when the client's balance is now zero.
- Resume/close can no longer be dated before the pause began.

**Security:** see the security audit.

**UX and accessibility**
- Form errors are now named in the summary (add-link and edit forms previously highlighted nothing).
- Confirm dialogs show "Working...", ignore repeat clicks and close afterwards.
- "Mark as Sent" asks for confirmation.
- Stale reminders (due date changed or paid since writing) show a warning.
- Input borders are visible in both themes and stay red on hover when invalid; "Expected" chart bars are stronger.
- A page error now keeps the sidebar (`app/(app)/error.tsx`).
- Browser tab icon added (`/favicon.ico` returned 404).

**Cleanup:** unused `StatCard` component removed.

## Behaviour changes to know about
1. If any client in your real Sheet now shows **no due date**, the cell held something unreadable. Type it as YYYY-MM-DD.
2. Deleting the most recently invoiced client is refused.

## Not changed, on purpose
Financial formulas, database schema, API contracts, role definitions, environment files, design identity. Staff can still change a client's due date (owner's decision on 22 Dec to leave it).
