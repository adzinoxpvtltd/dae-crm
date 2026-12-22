# Final product readiness — READY WITH LIMITATIONS

| Area | Assessment |
|---|---|
| Product quality | consistent design in both themes; sizes 360–1920 px without overflow |
| Functional completeness | core workflows pass on demo data; no in-app restore |
| Security | no critical finding; one High open by owner decision |
| Performance | unchanged in Phase 4; login LCP about 1.3 s under throttling |
| Accessibility | basic checks pass; no screen reader test |
| Responsive | 19 routes × 7 sizes pass in Chromium |

## Before going live
1. Run one full cycle against a **copy** of the real Google Sheet (add client, payment, reminder, backup). Nothing was tested against real Sheets.
2. Look for clients showing no due date and retype those cells as YYYY-MM-DD.
3. Set `SESSION_SECRET`, Google credentials and Upstash/KV on the host.
4. Download a backup first and keep downloading regularly.
5. Phases 1–4 are not pushed to GitHub or deployed.

## Open risks
- **High:** staff can change due dates, which changes billed amounts.
- **Medium:** account lockout by anyone who knows the email; per-instance locks and limits; no automatic backup; Sheets quota.
- **Low:** token not revoked on logout; no `script-src` CSP; GST lines print without a GSTIN if a rate is set; tax invoice lacks HSN/SAC and place of supply (ask your accountant); on-screen receipt has no GST split.

No critical blocker was found in what was tested.
