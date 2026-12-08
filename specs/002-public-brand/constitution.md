# ULARA World Rebuild — Lane 2 Constitution

**Scope**: PUBLIC SITE + BRAND (branch `world/2-public-brand`, agent 2 of 4). The other
lanes (1 foundation/shell/back-office, 3 learning products, 4 mobile) are NOT in scope.

## Core Principles

### I. One design contract
`frontend/src/styles/tokens/world-contract.css` is byte-identical in all lanes; lane 2
imports it from `landing.css`. Lane 2 NEVER renames or edits contract names; proposals go
to `docs/world/lane2/REQUESTS.md` (lane 1 evolves the contract).

### II. World-class on every device (NON-NEGOTIABLE)
Zero visible mistakes from 280 px to 2560 px, light + dark, Arabic RTL, 200 % text.
Tactile press feedback on every interactive element; every state change animates on the
contract motion family; reduced motion = instant equivalents; AA contrast; one focus
ring (`--w-ring`); CLS ≤ 0.05; native touch scrolling (no JS smooth-scroll on coarse
pointers); p95 frame ≤ 24 ms on public pages under 4× CPU throttle.

### III. Original work only (NON-NEGOTIABLE)
Never copy another site's images, SVG paths, illustrations, icons, fonts, text or code.
Study systems (structure, proportions, motion curves), rebuild as original ULARA work.
No fake logos, testimonials or invented numbers: any number is real data (hermetic
fixtures, real repo facts) or clearly marked sample.

### IV. Behaviour stays green (NON-NEGOTIABLE)
Login/roles/sessions, routing, form submission keep working. Behaviour tests stay green;
tests that only assert the old look AND live in lane 2 files are rewritten to the new
surface, keeping the behavioural assertions (funnel counts 5+5, header primary «ابدأ»,
menu sections-only, 404 way-back, warm-up of both auth boundaries).

### V. Lane discipline
`git diff --name-only origin/main...HEAD` before every push stays inside lane 2 files
(§2 of the brief). Shared gate files, baselines, `DESIGN.md`, `CHANGELOG.md`, lockfiles,
OpenAPI, workflows, `backend/**`, `api/**`, Prisma, `apps/mobile/**` are never touched.
Moved gates are listed in `docs/world/lane2/GATE-NOTES.md`. Needs outside the lane go to
`docs/world/lane2/REQUESTS.md`. No secrets in any file/commit/log/PR.

## Additional Constraints

- Arabic-first copy, academic and calm; buttons say what happens; no game vocabulary;
  numerals through the Arabic formatter «٧٨٫٤٪»; no letter-spacing on Arabic; no orphans.
- Fonts: self-hosted IBM Plex Sans Arabic (body), Reem Kufi (display), Amiri (editorial).
- Amber is a fill (ink text on it) or signal, never small text on paper; royal blue only
  for links/info; `--w-shape-*` only for decorative flat shapes.
- Backgrounds form ONE continuous ground system: seamless joins, no cut edges, ornaments
  enter/leave by one rule, never clipped at any width.
- Product previews are REAL HTML/CSS components rendering REAL ULARA screens from the
  hermetic fixtures inside window/device frames — never fake screenshots.

## Workflow

Conventional commits; branch must `vite build` at every push; rebase hourly on
`origin/main` (`--force-with-lease` only on own branch); never push to `main`; ONE ready
PR at the end, never merged by lane 2. Planning artifacts under `specs/002-public-brand/`,
evidence under `docs/world/lane2/`. Finished = tasks.md zero unchecked boxes + converge
report Converged + two fresh-eyes review rounds ≥ 9/10 per page family + `FINAL.md`.

**Version**: 1.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08
