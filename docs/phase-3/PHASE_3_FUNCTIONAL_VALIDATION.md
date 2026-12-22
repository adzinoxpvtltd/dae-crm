# Phase 3 functional validation

Run in Chromium against the app with made-up data held in memory.

| Area | What was done | Result |
|---|---|---|
| Reminders | staff requested, owner approved with an edited message, owner rejected another | edited message kept; statuses changed |
| Reports | reversed dates; December 2026 range; CSV download | warning shown; CSV valid total 73,000 equals the screen |
| Team | added a member; dismissed then accepted the status confirmation; tried signing in | dismiss changed nothing; deactivated member could not sign in |
| Activity | opened details; searched for nothing; staff view | details shown; empty state; staff see only their own |
| Settings | changed business name, saved, reloaded | value persisted for the running app |
| Account | weak password, then a valid one; signed in again | new password works |
| Backup | downloaded the ZIP and opened it | 7 CSV files and a README, no corrupt entry, no password hashes |
| Staff access | reports, team, settings, backup, other clients' reminders, export and backup APIs | redirected, not found or 403 |

## Not verified
- WhatsApp link contents after approval (the button was present; the opened address was not captured). The generation code is unchanged.
- The weak-password attempt was stopped without an app message, apparently by the browser's own length check.
- Password reset by a manager, reset link, "Mark as sent".
- Persistence in real Google Sheets.
- Restore: the CRM has no restore function, so none was tested.