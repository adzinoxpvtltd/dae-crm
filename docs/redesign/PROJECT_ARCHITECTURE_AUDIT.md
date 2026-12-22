# Architecture audit (Phase 0)

Baseline: commit `c425f5f`. typecheck, unit tests (32/32), database mock check and production build pass.

## Layers
| Layer | Files | Notes |
|---|---|---|
| Data | `lib/sheets.ts`, `lib/db.ts`, `lib/schema.ts` | Google Sheets; batched reads per request, 4 s tab cache. MOCK mode for local use only |
| Money | `lib/finance.ts`, `lib/gst.ts`, `lib/invoice.ts`, `lib/invoice-number.ts` | **Sensitive: not changed by the redesign** (invoice colours only) |
| Security | `lib/auth.ts`, `lib/permissions.ts`, `lib/rate-limit.ts`, `lib/reset-token.ts`, `lib/secret.ts` | **Sensitive: not changed** |
| Mutations | `app/**/actions.ts` | Server Actions, each checks the user and role |
| UI | `app/**/page.tsx` (server), `components/*` | Client components only where interaction needs them |

## Shared pieces
`components/AppShell.tsx` (navigation), `components/ui.tsx` (headers, cards, tables, badges, fields), `app/globals.css` (tokens), `components/Charts.tsx`, `components/Motion.tsx`, `components/ActionForm.tsx`.

## Server and client boundary
Pages fetch data and check permission on the server. Client components receive plain values only. No credential, password hash or secret is passed to the browser.

## Documentation versus code
README statements about a missing Settings page, the refund text location and the invoice logo are out of date; the code is the reference.

## Known risks that a redesign does not fix
Sheets quota (60 reads a minute), row-number race on delete, manual backups, no error monitoring.
