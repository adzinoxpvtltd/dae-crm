# Phase 5 AI security and privacy

## What leaves the server (only after the owner configures a provider and someone presses an AI button)
| Feature | Sent | Never sent |
|---|---|---|
| Draft a message | Message type, language, the placeholder names, and the staff member's optional wording wish (max 300 characters) | Client name, phone, email, amounts, dates, notes, payments |
| Summarise insights (owner/admin) | Insight titles, explanations, periods and limitations: **business totals and client counts** | Client names, record ids, individual records |

The wording wish is free text. The chosen client's name, business and contact values, emails, links and long numbers are removed first, but **other people's names or other private details typed there would be sent**. The field says so on screen.

The provider's own retention terms apply. This report makes no compliance claim.

## Controls
- Key read only on the server; not present in the browser bundle (checked in the build output).
- AI is off unless both `AI_PROVIDER` and `AI_API_KEY` are set. HTTPS required; redirects refused.
- No tools are given to the model; it cannot act. Output is plain text, never HTML, never executed.
- Answers are validated: exact shape, length, required placeholders, no digits, links or addresses in drafts; summaries may only cite known insights and, per priority, figures from that insight.
- Provider error bodies are not shown or logged; only an error category.
- Permissions checked on the server in every page and action. Staff see only their assigned or created clients.
- Per-user and monthly limits.

## Independent audit
A separate agent read the code: 0 High, 3 Medium, 8 Low. No unauthorised access path was found.

| # | Finding | Result |
|---|---|---|
| M1 | Dismiss silenced the backup warning for good | Fixed: hidden for that week only |
| M2 | Received money differed from the dashboard after archiving a client | Fixed: same rule as dashboard |
| M3 | Only one automated reminder while the oldest month stayed unpaid | Fixed: proposes again 7 days after the last sent one |
| L4 | Failed item could not be dismissed | Fixed |
| L5 | "Without payment" wording could be false after part payment | Fixed |
| L6 | Payment before the reminder counted as after it | Fixed |
| L7 | Client details could be typed into the wording box | Reduced (see above) |
| L8 | Web addresses without `http` passed validation | Fixed |
| L9 | Summary numbers checked too loosely | Tightened; see limits below |
| L10 | Failed log writes were silent | Fixed; multi-instance limit remains |
| L11 | Duplicate list keys for two notes | Fixed |

The fixes were checked by tests and a browser pass, not re-audited by the agent.

## Remaining risks
- A summary can still state a wrong direction or relationship using correct figures, or spell a number in words. It is labelled "AI interpretation, check against the figures".
- A draft can be poorly worded or contain an unwanted promise. A person must read it.
- Limits and one-at-a-time locks are per server instance.
