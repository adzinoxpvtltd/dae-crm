# Motion QA report

`npm run typecheck`, `npm test` (32/32), `npm run test:db` and `npm run build` pass.

| Check | Result |
|---|---|
| Desktop 1440 and laptop 1280 | video plays |
| Tablet 768, mobile 390 | no video, no motion files fetched |
| Reduced motion | still picture only; no running animation on Payments |
| Simulated 4-core device | still picture only |
| Light theme | background hidden, video never fetched (the 13 KB poster was requested once in the test) |
| Pause → reload → play | choice remembered |
| Theme switch, hidden tab | video pauses and resumes |
| 12 signed-in routes at 4 sizes | no visible card left faded or clipped, no horizontal overflow |
| Sidebar navigation during entrances, refresh, login, logout | work |
| Console on the pages re-checked | no errors |

**Not tested:** Safari, Firefox, real phones or low-end hardware (low power was simulated), screen readers, AI loading states (no AI feature exists), an off-screen pause by scrolling (the panel stays on screen on desktop).

Recordings: `login-recording.webm`, `module-motion-recording.webm` (demo data only). Screenshot: `login-dark-motion.png`.
