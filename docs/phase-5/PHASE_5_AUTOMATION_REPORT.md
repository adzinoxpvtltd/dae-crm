# Phase 5 automations

No scheduler exists, so nothing runs in the background. A check happens when `/automations` is opened or "Run now" is pressed.

| Automation | Trigger | Condition | Possible result |
|---|---|---|---|
| Overdue reminders | Payment overdue | Overdue, no live reminder for that due date | After approval: a **Pending** reminder |
| Due-soon reminders | Reminder due | Due within 3 days, no reminder | After approval: a Pending reminder |
| Welcome | New client | Added in the last 3 days | Link to a draft |
| Payment confirmation | Payment recorded | Valid payment in the last 2 days | Link to a draft |
| Approvals waiting | Approval pending | Pending for a day or more | Link to the reminder |
| Backup status | Backup status | No download recorded in 7 days | Link to Backup |

States: Draft (never switched on), Disabled, Active, Running, Completed, Failed, Awaiting approval.

## Safeguards
- Off until a manager switches each one on. Owner and admin only, checked on the server.
- Approval creates a reminder that is Pending even for the owner; sending still needs the normal approval and a person pressing Send in WhatsApp.
- Duplicate protection: one stable key per event; approved or dismissed keys are never proposed again; decisions are re-checked against the records one at a time.
- Retry limit: after 3 failed attempts an item is refused.
- A run cannot start while the same one started less than 2 minutes ago and has not finished.
- At most 50 open items per automation. No automation triggers another, so there are no loops.
- History: switch on/off, run, failure, approval, dismissal are written to the audit log immediately.

## Limits
- The one-at-a-time lock holds per server instance. Two instances approving the same item in the same second could create two Pending reminders; the approver would see both.
- A dismissed item cannot be brought back from the screen.
- "Running" is only visible from a second tab, because a run takes well under a second.
