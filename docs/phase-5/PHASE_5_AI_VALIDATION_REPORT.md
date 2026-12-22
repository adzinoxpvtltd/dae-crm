# Phase 5 AI validation

**Real AI quality has not been validated. No provider was configured and no real request was made.**

What was tested is the handling around the model, using fake responses in unit tests and a local stand-in server in the browser.

| Case | How | Result |
|---|---|---|
| Valid answer | unit, browser | shown as "AI-generated, review it" |
| Invented amount or link | unit, browser | discarded, template shown |
| Unknown insight id or figure | unit, browser | discarded |
| Extra fields, wrong type, too long, not JSON, empty | unit | discarded |
| Refusal, max tokens | unit | error category, nothing shown |
| Rate limit | unit, browser | one retry, then message and template |
| Timeout | unit, browser (4 s test budget) | message and template |
| Network down, 400, 401 | unit | clear error, no retry for 400/401 |
| Not configured | unit, browser | stated on screen, no AI buttons, templates work |

Request format (model `claude-opus-5-6`, `anthropic-version: 2026-10-21`, JSON schema output, server-side fallback) follows the current documentation but **has not been accepted by the real API yet**.

## Before switching on
1. Set the variables in a test environment, press "Draft with AI" for each type in both languages, and read the results.
2. Try a summary and compare every sentence with the cards.
3. Check the token numbers against the provider's console.
4. Set a spend limit at the provider.
