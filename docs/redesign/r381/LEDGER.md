# r381 — ledger

Every line carries a SHA, run id or measured number.

| # | item | evidence |
|---|---|---|
| 1 | Item 9: TEXT_CLIPPED at 320px on the notifications row (10 findings, 5 roles, one cause: the trailing control squeezed the text column to 51px). Control now drops under the text at 400px and below (`notifications.css`) | before: run `46470757767` artifacts (p4-sweep-full-*); after: local sweep cell `/student/alerts` @320 light shows 0 TEXT_CLIPPED, 58 notification unit tests pass; CI run id added on push |
| 2 | Student dashboard: 8 independent reads start together, attempt IDs remain dependent | local c=1 +8ms RTT median 171.8 to 131.7 ms, p95 212 to 172.3 ms, 21 SQL statements unchanged; 116 tests pass. c=20 p99 target remains open, see evidence/dashboard.md |
| 3 | Lighthouse report upload repaired | run 46476059092 succeeded but hidden-directory default excluded .lighthouseci, so no artifact was uploaded. Set include-hidden-files: true; rerun after push |
| 4 | Deadcode ratchet: unused exports 18 to 0, unused file 1 to 0, unused devDependency 1 to 0, unused types 212 to 210 | Removed unused geometry/math helpers and stale testimonial registry, redundant exports; registered existing r325 flow tests in knip (7 helpers were false positives), removed redundant frontend tsx (root keeps it); 140 affected tests pass, tsc clean, jscpd unchanged 242 |
| 5 | Push UX coverage + CSP | Keyboard, zoom, reduced-motion and forced-colors probes now run on web/probe/workflow-affecting pushes via a changed-path job; existing weekly/dispatch coverage preserved including slow-3G. Slow-3G remains off push because local landing measured 12,547 ms versus its 12,000 ms gate, a measured performance blocker, not a rebaseline. Added frame-ancestors self and form-action self to Vercel and Express, pinned with test. Source scan found no native cross-origin form submissions; framing agrees with existing SAMEORIGIN. Inline styles remain necessary (React style props), not removed without a nonce migration |
