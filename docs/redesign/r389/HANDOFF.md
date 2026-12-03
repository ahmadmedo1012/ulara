# r389 — «الإتقان الرسومي» (graphics mastery) — HANDOFF

Round lead: local graphics/visual-systems agent. Branch `r389/graphics-mastery`.
Goal: full side-by-side study (reference vs ULARA, 12 dimensions), then an original
ULARA graphic system better, more coherent, newer and more precise than the reference.

## Lanes
- **Lead (this thread):** study §5, PLAN/QUEUE, graphic-system tokens + primitives,
  integration to main, `/__design`, DESIGN.md, milestones.
- **Sub-agent A — SHAPES·PATTERNS·BACKGROUNDS·ILLUSTRATION:** landing sections,
  public pages, section dividers, organic/geometric shapes, pattern/texture library,
  gradient recipes, mascot/plate illustrations, OG images, favicons, loaders, 404 art.
- **Sub-agent B — SYSTEM GRAPHICS:** 58-glyph icon system, charts/dataviz, empty/error
  art, avatars/badges/emblems, role-page headers, shell graphics, dark-mode parity,
  apps/mobile art/tokens parity (UI/art components only).

## Hard rules (binding)
- Identity stays: warm paper `#FBF6EC`, indigo ink `#1E1A3C`, amber `#F29A1F`,
  royal `#2540D9`/`#8AA0FF` info/links only; Baloo Bhaijaan 2 + Readex Pro; 22px radii;
  pill buttons; duotone icons; academic tone; mascot only in empty/error states.
- The reference site is a measuring stick only: measure, never copy/trace
  name/paths/text/images. Notes live in `/tmp/r389-ref/` — never in the repo.
  zero-trace must stay green.
- Never touch: the reserved identity-guard branch (never edit or
  rename it), tags, releases, `backend/**`,
  `.github/workflows/**`, other agents' branches.
- `shared/design-tokens.json` additive only; generated files regenerated, never merged.
- Rebase on `r389/graphics-mastery` (sub-agents) / `origin/main` (lead) before every
  slice; push after every slice; small commits `type(r389): ...`.

## Integration rule (lead, §0.4)
At each milestone M1–M6: rebase on origin/main → milestone gates green →
`git push origin HEAD:main` (FF only). Red production ⇒ fix-forward or revert in minutes.

## Status
- [x] Branch created from origin/main `b47f1658` (2026-12-03 02:35 Libya), pushed.
- [x] Phase 1 study initial pass (12 dimensions, desktop+mobile hero+dark hero) — notes in `/tmp/r389-ref/STUDY.md` (not committed). Gaps: full mobile scroll, 2560/1440, reduced-motion, authenticated surfaces, asset-weight audit.
- [x] PLAN.md + QUEUE.md + TOOLING.md + SKILLS-USED.md scaffolded.
- [x] M1 graphic-system seats landed (lead) — r389 branch @ 60309db5
- [ ] M2 landing wiring (A in flight) … M6 lock-in.
