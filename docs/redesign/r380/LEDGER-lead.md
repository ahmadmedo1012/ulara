# r380 — LEDGER (lead lane: platform, services, dependencies)

Round: r380. Lane: lead (`.github/**`, `scripts/**`, root files, `docs/**`
outside the web/backend lanes, all service work). Base: `d9755370`.

## Landed

| # | change | evidence |
|---|---|---|
| 1 | Lighthouse mobile baseline, 4 URLs × 3 runs, medians | `evidence/lighthouse-before.md` + 12 raw JSON in `evidence/lighthouse/` |
| 2 | `/auth` a11y: footer column titles `h3` → `h2` (heading-order) | Lighthouse a11y 98 → re-measured after deploy |
| 3 | `/auth` SEO: per-route self-referential canonical (`RouteCanonical` in `App.tsx`) + 3 unit tests | `frontend/tests/unit/r380-route-canonical.test.tsx` 3/3 |
| 4 | Dependabot: 6 safe bumps adopted on `main` (chart.js, react-chartjs-2, lenis, zustand, axe-core, @axe-core/react) | typecheck 0, lint 0, 3 091 + 2 337 tests, build ok, bundle 860.6 KB |
| 5 | Dependabot: 12 workflow files re-pinned (checkout v7.0.1, gitleaks v3.0.0, …) | applied; CI validates on push |
| 6 | Dependabot policy: limits 5 → 3, exact-version pins for the two measured breaks | `.github/dependabot.yml` |
| 7 | Neon: org resolved, project/endpoints identified, safety branch + read-only endpoint, production row counts | `SERVICES.md` |
| 8 | Vercel: production branch, deployment at HEAD, 24 env names, domain, headers, `/api/v1/status` | `SERVICES.md` |
| 9 | Resend + GitHub alerts/scans/protection status (refusals recorded verbatim) | `SERVICES.md` |
| 10 | `npm audit` on four trees with per-finding triage | `SECURITY.md` |
| 11 | a11y: axe 4.14 `label-content-name-mismatch` fixed at four controls (bell name carries its badge digit; user trigger, AI gap card, conversation row, copy + regenerate named by their visible text) | `ai-assistant.e2e.ts` 5/5, `notifications.e2e.ts` 2/2, full suites 3 094 + 2 337 |

## Not done in this lane (and why)

- **vite 8 / vitest 5** (the only path to clearing 2 critical + 1 high): majors,
  need a separate round with the full suite. Dev-only exposure, documented.
- **CodeQL / osv-scanner / semgrep / trivy**: not installed; nothing claimed.
- **Resend domain verification**: send-only key → 401 on `/domains`; needs the
  owner's dashboard.
- **Branch protection / Dependabot alerts**: owner decisions on a repo the owner
  pushes to by hand; recommended in `SERVICES.md`, not switched on unilaterally.
- **Restore drill against production**: the safety branch + read-only endpoint
  exist and the row counts were read from the copy, but a timed restore of the
  app's migrations onto it was not run this round.
- **Lighthouse CI gate, visual-regression baselines, load test, cross-browser
  sweep**: belong to the web/backend lanes; no sub-agent ran them this round.

NEXT: the web lane owns font subsetting + AVIF/srcset + unused-JS (the one
remaining `/` opportunity, ~43 KB), visual-regression baselines and axe/keyboard
depth; the backend lane owns EXPLAIN at real traffic, the authorization matrix
and push receipts. Then: one toolchain round for vite 8 + vitest 5.
