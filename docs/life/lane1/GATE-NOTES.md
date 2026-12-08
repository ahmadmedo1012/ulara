# GATE-NOTES — lane 1 (life round)

## Gate outcomes on this branch (all run at the final push)
- `check:motion-tokens` — PASS after two lane-1-owned gate updates:
  (1) `styles/tokens/life-contract.css` joined the wholesale allowlist — it is
  a token-definition foundation exactly like `world-contract.css` (the raw
  `linear()` curves ARE the definitions); (2) the named-easing check now
  strips `var(--life-*)` references first, because the three spring tokens
  ARE timing functions. No other gate text changed.
- `check:raw-css` — PASS (0 findings). Lab inline spacing was moved into
  `life-lab.css` seats (`--w-s*` tokens) instead of inline literals.
- `check:colors` — non-blocking report only; no new violations.
- `check:life` (NEW gate, `npm run check:life`) — PASS. First ambient census:
  owner.css 4×, icons.css 2×, landing/r369.css 2×, components.css 1×,
  illustrations.css 1×, polish.css 1×, student/map-live.css 1×.
  **owner.css is the doctrine outlier** (back-office = response tier only):
  its 4 named-ambient loops are the first retirement candidates. NOT touched
  this round — visual retunes there belong to a dedicated pass with pixel
  baselines re-pinned.
- stylelint — clean on all new sheets.
- vitest — full frontend suite green after the type-gate and route-titles
  updates (the lab sheet's headings ride rungs and weights ≤ 600;
  `/__design/life` is pinned in route-titles coverage with its usePageTitle).

## Pixel baselines
No PNGs were regenerated (rule respected). Expected altered cells, for the
integrator to re-pin on merge:
- `/__design` — footer gained one link chip (مختبر الحياة ←). Everything else
  on the specimen sheet is untouched.
- `/__design/life` — NEW surface (not in the baseline inventory; add or
  consciously exclude it from `AUDIT_ROUTES`).
- No global stylesheet pre-existing seats were restyled; route transitions
  gained directional seats only under the `data-w-route-dir` attribute the
  old CSS never set, so the no-JS/old-path choreography is pixel-identical.

## Honest blockages encountered
- `route-titles-coverage` + `r324-type-gate` initially failed on the new lab
  sheet — fixed by compliance (rung sizes, ≤600 weights, title registration),
  not by allowlist edits.
- Race-filmstrip capture took three attempts; final evidence is the measured
  rAF trajectory sample set (numbers in FINAL.md) — software-raster fps is
  meaningless here, so kinematics were recorded instead of claimed fps.

## Vercel preview (measured via API, honest)
The project's Git integration has NOT created any deployment for
`life/1-engine-type-shell`: a scan of the 100 most recent deployments
(`/v6/deployments?projectId=…`) shows `main` ✓ and `design/*` ✓ but zero
`life/*` builds. The integrator/owner must extend the Vercel Git branch
scope for the life lanes or deploy the branch manually; until then the
branch preview cannot be reviewed in the cloud. Local verification (vite
build + 3319 vitest tests + headless stills at 1440/390 light/dark +
measured spring kinematics) stands in its place.
