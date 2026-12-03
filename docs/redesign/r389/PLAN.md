# r389 PLAN — Graphics mastery (Benchmark-side-channel free)

## Goal
Full side‑by‑side study (reference vs ULARA, 12 dimensions), then an original ULARA graphic system better, more coherent, newer and more precise than the reference.

## Phase milestones
- **M1** Tokens + primitives: extend shared/design-tokens.json (if additive) and generate tokens.css; add --pattern-*, --grad-*, shape tokens, duotone palette; verify with tokens/build.mjs --check.
- **M2** Landing graphic system: add section-ground layers, depth planes, gradient recipes, background wash tokens, soft pattern library to r369 + new sheets; component artists (DuotoneScene, illustrations, plates) adopt the new seats.
- **M3** Icon/glyph system: 58‑glyph duotone treatment, icon containers, state semantics; update Icon.tsx/Icon.CSS if needed; parity for dark/light and RTL.
- **M4** Data viz / infographic language: reusable calm academic charts/progress visuals; define data-ink ratio seats; first chart component.
- **M5** Motion & choreography: purposeful reveal/parallax motion for sections; reduced-motion-safe; add graphic motion tokens if needed.
- **M6** Integration & lock‑in: rebase on origin/main, run full gate (bundle, design, e2e), ensure zero‑trace; publish final graphic system assets and section-ownership map.

## Lanes & ownership (bindings from HANDOFF.md)
Lead thread: study §5, PLAN/QUEUE, graphic-system tokens + primitives, integration to main, /__design, DESIGN.md, milestones.
- **Sub-agent A** — SHAPES·PATTERNS·BACKGROUNDS·ILLUSTRATION: landing sections, public pages, section dividers, organic/geometric shapes, pattern/texture library, gradient recipes, mascot/plate illustrations, OG images, favicons, loaders, 404 art.
- **Sub-agent B** — SYSTEM GRAPHICS: 58-glyph icon system, charts/dataviz, empty/error art, avatars/badges/emblems, role-page headers, dark-mode parity, apps/mobile art/tokens parity (UI/art components only).

## Hard rules (binding, from HANDOFF.md)
- Identity stays: warm paper `#FBF6EC`, indigo ink `#1E1A3C`, amber `#F29A1F`, royal `#2540D9`/`#8AA0FF` info/links only; Baloo Bhaijaan 2 + Readex Pro; 22px radii; pill buttons; duotone icons; academic tone; mascot only in empty/error states.
- The reference site is a measuring stick only: measure, never copy/trace name/paths/text/images. Notes live in /tmp — never in the repo. zero-trace must stay green.
- Never touch: the reserved identity-guard branch (never edit or rename it), tags, releases, backend/**, .github/workflows/**, other agents' branches.
- shared/design-tokens.json additive only; generated files regenerated, never merged.
- Rebase on r389/graphics-mastery (sub-agents) / origin/main (lead) before every milestone; push origin HEAD:main (FF only). Red production ⇒ fix-forward or revert in minutes.

## Zero-trace guard
- Do not record reference name, paths, or images in repo.
- Do not alter backend, workflows, or other agents' branches.
- All asset/token changes must pass the CI design gates (check-icons, check-colors --strict, check-raw-css --strict, check-motion-tokens, tokens/build.mjs --check, verify-parity-export).

## Acceptance
Milestone M1–M6 completed → every gate green → last commit is `git push origin HEAD:main` (FF only).
