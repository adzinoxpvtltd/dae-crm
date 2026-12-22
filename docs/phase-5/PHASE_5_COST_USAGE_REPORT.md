# Phase 5 cost and usage

## What is recorded per AI request
Time, user, feature (`draft` or `summary`), ok or error category, model, input and output tokens **as reported by the provider**, duration, and an estimated cost only if prices are configured. No prompts, answers or client details.

## Limits and controls
| Control | Default | Variable |
|---|---|---|
| Requests per user per day (IST) | 20 | `AI_DAILY_LIMIT_PER_USER` |
| Requests per month, all users | 500 | `AI_MONTHLY_LIMIT` |
| Time budget, both attempts together | 30 s (max 60) | `AI_TIMEOUT_MS` |
| Retries | 1, only for 429 / 5xx / network | fixed |
| Input size | 12,000 characters; staff wording wish 300 | fixed |
| Output | 4,000 (draft) or 6,000 (summary) tokens max | fixed |
| Caching | none: requests are few and not repeated | |

Cost estimate: set `AI_PRICE_INPUT_PER_MTOK` and `AI_PRICE_OUTPUT_PER_MTOK` (USD). At the time of writing the list price of the default model `claude-opus-5-6` is $4 / $20 per million tokens; check current pricing before relying on it. A fallback to another model after a refusal is billed at that model's rate, which the estimate does not account for.

A cheaper model can be chosen with `AI_MODEL` (for example `claude-haiku-5-5`). Output quality has not been compared.

## Limits of these controls
- The limits count entries in the audit log. On several server instances, requests made at the same moment can overshoot slightly. Set a spend limit at the provider as the hard cap.
- A request that times out may still be billed by the provider although no token count is received.
- **No real provider has been called.** Token numbers seen in testing came from a local stand-in and are not real usage.
