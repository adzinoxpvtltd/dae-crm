# Motion performance report

Production builds of the code before and after this work, run side by side on this Windows machine; Chromium via Playwright; login page; 9 alternating runs each, medians. "Slow" means 150 ms latency, 1.6 Mbit/s and 4× CPU slowdown.

| Case | LCP before → after | Blocking time | CLS | Transferred | Video plays |
|---|---|---|---|---|---|
| Desktop 1440, slow | 1232 → **1524 ms** | 222 → 226 ms | 0 → 0 | 267 → 384 KB | yes |
| Desktop 1440, fast | 92 → 92 ms | 0 → 0 | 0 → 0 | 267 → 384 KB | yes |
| Mobile 390, slow | 1048 → 1044 ms | 174 → 174 ms | 0 → 0 | 267 → 268 KB | no |

**Cost:** desktop visitors download about 117 KB more and, on a slow connection, LCP is about 0.3 s later (still under the 2.5 s "good" line). The later LCP is the decorative picture being counted as the largest element; the headline itself paints as before.

A first version measured 3.0 s LCP because the video was counted when its first frame arrived; giving it the poster immediately fixed this.

Signed-in pages were not timed under a production build (no real Google credentials here); their change is CSS only. Video decoding cost on battery was not measured. Lighthouse and INP were not measured.
