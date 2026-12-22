# Phase 4 — Performance report

**Environment:** this Windows machine, `next build` + `next start`, Chromium via Playwright, 390×844, 150 ms latency, 1.6 Mbit/s down, 4× CPU slowdown, login page (the only page a production build can serve without real Google credentials).

## Before and after, measured side by side (10 alternating runs each, medians)
| Metric | Before Phase 4 | After Phase 4 |
|---|---|---|
| LCP | 1278 ms | 1312 ms |
| CLS | 0 | 0 |
| Total blocking time | 485 ms | 489 ms |
| Load event | 2019 ms | 2000 ms |
| Transferred | 259 KB | 260 KB |

**No measurable change.** Phase 4 did not improve speed and did not make it worse.

Absolute timings move with machine load: an earlier run of the same old code gave a blocking time near 225 ms. Compare only figures taken side by side.

Build output: client JS 286 → 284 KB gzip (all chunks), CSS 14 KB. A first version of the tab icon added 24 KB per visit; it was replaced by a 2 KB file.

## Not measured
Lighthouse (not installed), INP, signed-in pages under a production build, real Google Sheets latency.

## Remaining bottlenecks
Google Sheets API (about 60 reads per minute per user, whole tabs read each time); it will be the first limit as data grows. The audit log grows without pruning.
