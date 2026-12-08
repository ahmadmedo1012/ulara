# SPEC: Foundation + Shell + Back-office (Lane 1)

## Problem Statement

The current ULARA web look is rejected: 15 cross-cutting visual defects across the shared foundation (no radius system, no neutral discipline, WCAG failures, shell chrome collisions, dead zones, truncation) average 4.2/10 across the 8 back-office surfaces. Lanes 2–4 depend on this foundation; every day it stays broken, their work inherits the breakage.

## Goals & Success Criteria

1. The world contract v1 (`frontend/src/styles/tokens/world-contract.css`) is the single source of truth for colour, radius, spacing, type, elevation, motion, and press recipes — byte-identical across all four lanes.
2. Every legacy token name resolves to a contract value (world-aliases.css), so lanes 2/3 CSS recolours automatically on merge.
3. Primitives (Button, inputs, chips, cards, rows, badges, toasts, dialogs, sheets, accordions, progress, pagination) are TACTILE: press recipes from `--w-press-*`, hover 1px lift on fine pointers, press travel 2px, spring release, all states animate, one global focus ring, AA contrast both themes.
4. Shell (topbar, sidebar, bottom bar, More sheet, command palette, notifications, theme switch) is consistent, collision-free from 280–2560px, dark-mode correct, safe-area aware.
5. Data display: one calm academic chart language, responsive table (cards below 640px, sticky key column), stat tiles, filters.
6. Back-office families (admin, quality, owner, institutional): work-area-first screens, calm density, consistent composition, real states (loading/empty/error), long Arabic strings safe.
7. `/__design` rebuilt as the living style guide (tokens, type, every component × state, motion samples, light/dark, RTL).
8. Fresh-eyes review ≥ 9/10 on every surface; zero horizontal scroll; zero console errors; CLS ≤ 0.05; builds green.

## Non-Goals

- Rewriting backend, API, Prisma, mobile app, or pages owned by lanes 2/3/4.
- New features; behaviour stays identical (routing, forms, exams, roles).
- Regenerating pixel baselines / ratchet JSON (integrator re-pins post-merge — see GATE-NOTES.md).

## Key Scenarios

- An OWNER opens /owner on a 390px phone in dark mode: stat tiles readable, no truncation, bottom nav safe-area correct, no overlap.
- An ADMIN opens /admin/teachers at 2560px: content column has a max measure, tables sticky-header, no dead zones.
- A QUALITY reviewer switches theme: every surface flips via contract tokens, no flash, transitions instant under reduced motion.
- Any lane-2/3 component still using `var(--accent)` renders amber automatically after merge.

## Technical Context

- Entry chain: layers.css → fonts.css → tokens.generated.css → tokens.css → world-contract.css → world-aliases.css → motion.css → base.css → components.css → layout.css → patterns.css → …
- world-aliases.css is UNLAYERED (must beat every @layer).
- Dark hook: `:root[data-theme="dark"]` (matches ThemeToggle's `data-theme` attribute).
- Fonts: IBM Plex Sans Arabic (body), Baloo Bhaijaan 2 / Readex Pro if referenced by other lanes; keep families, retune sizes to the contract scale.
- Fixture-driven review: `node scripts/lane1-shot.mjs` (hermetic mock API, seeded roles).

## Acceptance Criteria

- [ ] `frontend/src/styles/tokens/world-contract.css` byte-identical to the brief
- [ ] world-aliases.css maps every legacy token; no raw hex introduced
- [ ] .btn/.card/.input/.chip families restyled to contract; props/exports/classnames unchanged
- [ ] Shell collision-free 280→2560, light+dark, RTL
- [ ] Charts/tables/stat tiles/filters in the contract language
- [ ] admin/quality/owner/institutional pages pass review ≥ 9/10
- [ ] /__design showcases the whole system
- [ ] DESIGN.md + AGENTS.md design sections rewritten for the contract
- [ ] GATE-NOTES.md lists every moved gate/baseline
- [ ] Build green at every push; behaviour tests green
