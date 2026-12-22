# Phase 4 — Security audit

Method: source review by a security agent, then browser and HTTP checks on demo data as anonymous, staff, admin and owner. This is not a certification and no production system was tested. `npm audit --omit=dev`: 0 vulnerabilities.

## Verified sound
- Anonymous: protected pages redirect to login; backup, export, invoice, search and notification APIs return 401.
- Staff: reports, team, settings, backup redirect; another staff member's client and receipt are "not found"; backup and export APIs 403; invoice APIs 404.
- Admin: settings and backup blocked (403 for the API).
- From code: every non-public server action checks the user and role; Sheets writes use RAW; CSV export and backup neutralise formulas and omit password hashes; reset tokens expire and are single-use.

## Findings
| Severity | Finding | Status |
|---|---|---|
| High | Staff can change `dueDate`, which drives billing; the log records only the client name | **Open — owner chose to leave it** |
| Medium | Staff could remove another person's link by direct action call | Fixed (code review and typecheck; not exercised in browser) |
| Medium | Anyone who knows an email can lock that account, including the owner, for 15 minutes; the lock message shows the account exists | Open |
| Medium | Without Upstash/KV, rate limits are per server instance | Open — set Upstash/KV in production |
| Low | Unlimited current-password guesses | Fixed (limit not load-tested) |
| Low | `/login?notice=...` showed any text as a success message | Fixed, verified in browser |
| Low | Logout does not revoke the token; reactivating a user revives tokens (up to 8 h) | Open |
| Low | Staff can replace an approved message when marking Sent | Open (the screen allows it deliberately) |
| Hardening | No CSP | Partly fixed; there is no `script-src` policy |
