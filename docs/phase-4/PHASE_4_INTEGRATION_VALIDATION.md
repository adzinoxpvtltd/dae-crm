# Phase 4 — Integration validation

| Integration | What was checked | Result | Not checked |
|---|---|---|---|
| Google Sheets | code review of reads, writes, locks, RAW input; in-memory mock tests | hand-typed cell and row-shift bugs fixed | **the real Sheet**: auth errors, quota, network failure |
| WhatsApp | click-to-chat link in browser | `wa.me/91…` with encoded message; nothing sent automatically | opening WhatsApp itself |
| Notifications | code review of per-user filtering; anonymous call 401 | sound | read-state behaviour was not re-tested |
| PWA (production build) | service worker ready, manifest, 3 icons, offline reload | installable manifest; offline shows an offline page only; caches only that page and the logo | install on a real phone, update flow |
| Backup | download, contents, load into isolated folder | pass | no restore button exists; passwords are not in backups, so a restore needs new passwords |

Limits: locks and caches are per server instance, so two instances can still race. No automatic backups exist; download one regularly.
