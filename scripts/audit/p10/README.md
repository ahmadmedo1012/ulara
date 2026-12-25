# P10 browser slow-network lab

Build the frontend only (`npm run build -w frontend`). Start the route-docs mirror with the absolute build directory and leave it running while collecting evidence:

```sh
node scripts/audit/r437-route-docs-server.mjs 4173 "$PWD/frontend/dist"
```

From the repository root, with the lockfile-matched Playwright Chromium installed:

```sh
node --test scripts/audit/p10/register-preload.test.mjs
ULARA_E2E_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/audit/p4/probe-throttle.ts --report /tmp/p4
ULARA_E2E_BASE_URL=http://127.0.0.1:4173 npx tsx scripts/audit/p10/probe-network.ts /tmp/p10
```

For a shorter run, pass exact fixture paths after the P10 report directory, for example `/auth/register`. For A/B, use separate clean builds and alternate cold runs with one probe active at a time on the same host. Store the two builds' git revisions beside the catalogs. Do not point the P10 probe at a deployed site.

The browser is Chromium, mobile-sized at 390 px, with fresh contexts, loopback HTTP/1.1 and gzip, 400 ms / 400 kbps down / 100 kbps up / CPU 4× before navigation. API responses are fulfilled by synthetic role fixtures in the browser; the profile measures static delivery and client work, not a real API, authentication restoration on a real account, or production CDN latency. The probe reports a visible heading time separately from the observed browser LCP candidate and session-window CLS through the marked observation time. A boot plate can be an LCP candidate. Resource entries record fetch initiators, timing and bytes; the `longtask` entries are timing observations, not a CPU stack trace. The course-list cell also times user-agent action dispatch to the visible course-detail heading, separately from document navigation, with any matching Event Timing entries. These synthetic observations do not establish field LCP, INP or CLS percentiles, nor device/emulator/simulator performance.

The original P4 12-second budget remains unchanged. This broader supplemental run fails on navigation or fixture errors, bad status, or a missing visible heading; it is not a new production gate. The registration test guards the canonical rewrite, shared alias document and preload seats without introducing a timing threshold that depends on the test host.
