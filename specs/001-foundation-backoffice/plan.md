# IMPLEMENTATION PLAN — Lane 1: Foundation + Shell + Back-office

## Architecture

The plan rides the phase structure of the brief. Each phase = slice(s) = commit(s) = push(es). The world layer (`frontend/src/styles/world/`) is the capstone of the existing cascade; world-aliases.css (already landed) re-keys legacy tokens.

```
main.tsx chain (final state):
layers.css → fonts.css → tokens.generated.css → tokens.css
→ world-contract.css → world-aliases.css        (tokens, unlayered)
→ motion.css → base.css → components.css → layout.css → patterns.css
→ graphics-system.css → plates.css → notifications.css → student.css
→ polish.css → world/index.css                  (the new capstone)
→ icons.css → system-graphics.css
```

world/index.css imports (in order): world/theme.css, world/controls.css, world/surfaces.css, world/shell.css, world/data.css, world/backoffice.css, world/design-page.css.

Deleted (lane-1 owned, superseded): styles/unified-parity.css, styles/shared-design-system.css, styles/shared/ds-admin-owner.css, styles/shared/ds-research.css, styles/shared/r359-grammar.css, styles/shared/indicators.css (recipes folded into world/* where still consumed).

## Phases → Slices

### P1 Foundation
- [x] S1: contract file byte-for-byte + push (DONE — commit 4b25c76e)
- [x] S2: world-aliases.css re-key + import chain (DONE — commit 46c68d15)
- [ ] S3: world/theme.css — document base, ONE focus ring, selection, scrollbar, body type scale, RTL, forced-colors
- [ ] S4: world/controls.css — tactile buttons (all variants × sizes × states), inputs/select/textarea/checkbox/radio/toggle/segmented/tabs/chips, links
- [ ] S5: world/surfaces.css — cards, list rows, badges, avatars, tooltips, skeletons, toasts, dialogs/sheets/drawers, accordions, progress, pagination + empty/loading/error states
- [ ] S6: delete superseded sheets; verify build + fixture shots
- Push after S6.

### P2 Shell & Motion
- [ ] S7: world/shell.css — topbar, sidebar, bottom nav, More sheet, command palette, notifications entry, theme switch; collision-free 280→2560; safe areas
- [ ] S8: motion — lib/motion rebuilt on contract durations/easings; route transitions (fade+rise, View Transitions where supported); skeleton→content; reduced-motion twins
- [ ] S9: scroll model — native on touch; any smoothing fine-pointer only; scrollbars contract-styled
- Push after S9.

### P3 Data Display
- [ ] S10: world/data.css + ul-chart.css + chartTheme.ts — calm academic chart language, direct labels, AA, responsive marks, accessible tables, empty/loading/error states
- [ ] S11: table component restyle (cards <640px, sticky key column), stat tiles, FilterBar
- Push after S11.

### P4 Back-office Pages
- [ ] S12: composition families in world/backoffice.css (.w-page/.w-head/.w-stat-grid/.w-list); PageHeader/SectionHeader unification
- [ ] S13: admin family sweep (dashboard, teachers, courses, governance, extra)
- [ ] S14: owner family sweep (14 pages)
- [ ] S15: institutional family sweep (16 pages)
- [ ] S16: quality family sweep
- [ ] Fresh-eyes review round 1 per family; fix to ≥ 9/10.
- Push per family.

### P5 Style Guide + Settings
- [ ] S17: /__design rebuilt (tokens, type scale, components × states, motion samples, light/dark, RTL toggle)
- [ ] S18: SettingsPage on the new composition
- Push.

### P6 Gates & Convergence
- [ ] S19: rewrite gate configs that describe the look (stylelint config additions for world/*; check-* scripts updated) WITHOUT regenerating pixel baselines; GATE-NOTES.md lists all moved gates
- [ ] S20: DESIGN.md + AGENTS.md design sections rewritten; CONTRACT-CHANGES.md (additive extensions, if any); REQUESTS.md (needs outside lane)
- [ ] S21: full sweep 280/320/360/390/430/768/1024/1280/1440/1920/2560 × light/dark × 200% text × reduced motion; measurements recorded
- [ ] S22: tasks.md all checked; converge; FINAL.md; PR

## Verification Per Slice

Build (`vite build`) + `node scripts/lane1-shot.mjs` health (no hscroll, 0 console errors) + fresh-eyes review at family boundaries. Behaviour tests at P4 end and P6.

## Out of Scope

backend/**, api/**, apps/mobile/**, landing/auth/error pages, student/teacher/community pages, andrew/*, --a-* tokens, pixel baselines.
