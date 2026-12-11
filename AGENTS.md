# AGENTS.md — Ulara repo guide (humans and AI agents)

Ulara (أُلارا) is an Arabic-first, RTL University Operating System: one Express + TypeScript +
Prisma service that also serves the built React 18 + Vite SPA, on Vercel (`fra1`) with Neon
PostgreSQL. **Code wins over docs**: on any conflict, fix the doc in the same change.
Long-form text (full repo map, lost-doc paths, bundle history, landing seat map, sandbox
fleet notes): `docs/engineering/AGENTS-REFERENCE.md`. Section numbers below match it.

## 1. Repo map

| path | what lives there |
|---|---|
| `frontend/` | `@ulara/frontend` React 18 + Vite SPA: `src/App.tsx`, `src/pages/`, `src/components/landing/sections/`, `src/styles/`, `tests/` (vitest, Playwright e2e/audit/r305) |
| `backend/` | Express + TS + Prisma: `src/app.ts`, `src/http/routes/`, `src/modules/`, `src/lib/`, `prisma/` |
| `apps/mobile/` | Expo (React Native) app, own lockfile: `apps/mobile/README.md` |
| `scripts/` | `verify.sh` (the ONE gate set), bundle/design/token gates, `gates/`, `deadcode/`, `brand/zero-trace.sh` |
| `shared/` | `design-tokens.json` (source of generated tokens), `brand/`, `testAccounts.ts` |
| `docs/` | Arabic topic files, `api/openapi.json` (generated), `engineering/`, `design/` (`voice-law.md` + `tooling.md` — where the `a0b9def0` docs fold moved the retired redesign tree's knowledge; its live tools moved to `scripts/audit/{web,voice}`), `redesign/r342/OWNERSHIP.md` (the standing ownership anchor — the sole surviving round file, restored by `f07b4a92`). Current round state: `STATE.md`; round history since 1.0: `CHANGELOG.md` |
| `.github/workflows/` | CI, size gate, mobile, APK/IPA, deploy, smoke, deadcode, pixel, sweep, quality |

Sources of truth (read, don't guess): endpoints → `backend/src/app.ts` + `http/routes/`
(contract: `docs/api/openapi.json`); models → `backend/prisma/schema.prisma`; env →
`backend/src/env.ts`; tokens → `frontend/src/styles/tokens/tokens.css` +
`shared/design-tokens.json`; routes → `frontend/src/lib/routes.ts`; commands → the
`package.json` files; deploy → `vercel.json` + `deploy.yml`.

## 2. Commands

npm only. Node `>=20 <25`. Workspaces: `backend`, `frontend`.

```bash
npm install && npm run dev        # backend :4000
npm run dev:web                   # vite :5173, /api proxied to :4000
npm run lint && npm run typecheck # no database needed
npm test                          # vitest both sides, no DB
cd frontend && TZ=UTC npx vitest run src/lib/foo.test.ts [-t "case"]
cd frontend && npx playwright test tests/e2e/<file>.ts
bash scripts/verify.sh            # full gate set = what CI runs
bash scripts/verify.sh --fast     # tsc + vitest + bundle + CSS ratchet + a11y
bash scripts/verify.sh --specs r305-shell-ds   # scope e2e by spec stem
# NEVER run root `npm run build` without a live DATABASE_URL (it migrates + seeds)
```

Mobile: `cd apps/mobile && npm run typecheck && npx jest && npm run contract-check`.

## 3. Gates and ceilings

CI mirrors the local gates (all runners `ubuntu-24.04`):

- **Bundle**: `scripts/check-bundle-size.mjs`, gz, all `dist/assets/*.js` including async
  chunks. Read the numbers from that file, never from prose.
- **Design gates**: `check-icons.sh`, `check-colors.sh --strict`, `check-raw-css.sh --strict`,
  `check-motion-tokens.sh`, `check-life.mjs` (the LIFE doctrine: ambient band 9–26s,
  WAAPI easings must be tokens, RM twins, ambient census), `check-csp-hash.sh` (update the
  hash in `backend/src/app.ts` when `frontend/index.html` changes), `tokens/build.mjs --check`,
  `verify-parity-export.mjs`.
- **Ratchets**: stylelint/CSS counts (`scripts/gates/`), knip + jscpd (`scripts/deadcode/`),
  size gate (`scripts/gates/size-gate.sh`). They only move down, with a measured reason.
- **E2E and contract tests are LAW**: reconcile the markup, never the test.
- Visual conformance rides the pixel-exact E2E belts and `tests/audit/`; the old
  conformance tree once described here never existed. Test counts are measured, never copied.

## 4. Ownership

Binding: `docs/redesign/r342/OWNERSHIP.md`. The per-round HANDOFF tree retired in the `a0b9def0` docs fold and no successor approval or request channel is named yet (owner decision). Own ONLY
the files your task names. `.github/workflows`, ceilings, baselines and `scripts/` gates
belong to the integrator; the round HANDOFF request channel retired in the `a0b9def0` docs fold and no successor channel is named yet (owner decision), so gate-change requests wait for the owner's named route. A ceiling or baseline
moves only with a measured reason in the commit message. `apps/mobile/**` belongs to the
mobile track. The historical landing seat map is in the reference file.

## 5. Adding a section / page / screen / route

- **Landing section**: `sections/X.tsx` + `styles/landing/x.css`, seat + import in
  `pages/LandingPage.tsx`, pin geometry/a11y in the e2e belts; stay inside the bundle ceiling.
- **App page**: `pages/X.tsx` + route in `App.tsx`; prefer lazy routes (entry chunk weight);
  light and dark, RTL and a11y are contract; `check-csp-hash.sh` stays green.
- **Mobile screen**: `apps/mobile/README.md`. CI builds the APK and IPA; ship JS and native
  changes in a new binary.
- **Backend route**: `backend/src/http/routes/*.ts`, envelope and error-code conventions
  (`BACKEND.md`); decision logic in pure DB-free functions; schema change = edit
  `schema.prisma`, `npm run db:migrate`, commit the migration, regenerate openapi.

## 6. CSS layers and tokens (WORLD v1 — lane 1 canon)

- **The world contract is the source of truth**:
  `frontend/src/styles/tokens/world-contract.css` (byte-identical across the
  four world lanes; only lane 1 may extend it, additively, and lists every
  addition in `docs/world/lane1/CONTRACT-CHANGES.md`).
- `tokens/world-aliases.css` re-keys EVERY legacy token name onto the
  contract — new work uses `--w-*` names directly; never introduce raw
  colours outside the contract file.
- **Motion is a contract too (LIFE v1)**: `tokens/life-contract.css` — `--life-*` springs
  (sampled `linear()`, gentle/snappy/lively + settle durations), stagger/rise/scale,
  parallax/tilt/magnet limits, ambient band, shimmer, route/shared durations, with its
  reduced-motion twins. The engine is `frontend/src/lib/life/` (`life.ts`, `useLife.ts`,
  `flip.ts`, `shared.ts`); mobile mirrors it in `apps/mobile/src/brand/life.ts`. Never
  hand-roll a duration or a curve: use the token, and only `transform`/`opacity`.
- Order: `layers.css` → `fonts.css` → `tokens.generated.css` → `tokens.css`
  → `tokens/world-contract.css` → `tokens/life-contract.css` → `tokens/world-aliases.css` → `motion.css`
  → `base.css` → `components.css` → `layout.css` → `patterns.css`
  → per-feature sheets → `polish.css` → **`styles/world/index.css` (the
  capstone — the last word on shared surfaces)**.
- No raw colors, type, radius, spacing or motion values outside the token sheets.
  `tokens.css` wins over `DESIGN.md`.
- Icons: Lucide only, via `Icon.tsx`. Arabic-first: letter-spacing 0, Arabic line-height
  floor `max(dsLh, 1.35×fs)`.
- A measured color delta goes in a section-scoped CSS var in that section's sheet; never
  mutate a global token ad hoc.

## 7. Never do

- Never raise a ceiling, weaken an assertion or test, lower a ratchet, or add
  `continue-on-error`.
- Never write the retired reference site's name anywhere (files, prose, commits); the
  zero-trace gate enforces it. Reproducing its presentation techniques in our own code, with
  our own Arabic content and brand, is allowed; verbatim reuse of its source is not.
- Never commit secrets, print `.git/config` or remote URLs, or force-push.
- Never run root `build`, `db:seed` or migrations against production.
- Never report test or conformance numbers you did not measure; never self-close audit rows.
- No cosmetic renames of routes, fields or models (API contract).
- Never write into `node_modules`.

## 8. Environment and workflow

- One worktree per task, branch `wip/<task-id>`; commit and push after every completed
  sub-step; continue a dead agent's branch instead of redoing landed work.
- Own dev server per task on port 53NN with `--strictPort`; never a shared one.
- `verify.sh` is heavy: only lead, lander or medic runs it. Others mirror single gates.
- Playwright browsers live in `~/.cache/ms-playwright`; a missing WebKit is reported as
  RESIDUAL, never faked.
- No `gh` CLI; use the GitHub API with `curl` and a token header.
- Commits: `type(rNNN): subject` (feat|fix|chore|docs).
