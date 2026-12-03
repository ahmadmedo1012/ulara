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

## ULARA Graphic System spec (the single source of truth)
All of this is ORIGINAL ULARA construction — warm paper × indigo ink × amber signal, every paint resolves through r369 tokens. The live catalogue is `/__design` §15b «النظام الرسومي — r389»; the implemented seats live in `frontend/src/styles/graphics-system.css` (wired into `main.tsx` after `patterns.css`). This spec and that sheet must never disagree — change both together.

### 1. Shape system
- **Corner ladder (≤5 rungs):** `--shape-r-chip` (full pill) · `--shape-r-card` (`--r-lg`) · `--shape-r-frame` (`--r-xl`) · `--shape-r-plate` (`--r-2xl`, the 22px house radius). No other radii may appear in graphics.
- **4 signature organic shapes (original, parametric, RTL-safe):** `--shape-blob-a` / `--shape-blob-b` (two continuous-corner blobs, `border-radius` 8-value), `--shape-arch` (top arch, mirrored via logical `border-start-*-radius`), `--shape-lens` (the pointed lens `100% 0 100% 0`), `--shape-octagram` (16-point clip polygon derived from the house corner ladder). Each is a token + a `.gfx-shape-*` seat. Directional shapes mirror under RTL; non-directional do not.
- **Section-edge / divider set (≤4 constructions, sub-pixel-safe):** `.gfx-divider-ruled` (1px hairline with 12%/88% fade), `.gfx-divider-wave` (sine thread, `--sp-12` period), `.gfx-divider-curve` (wide arc, `--sp-13` period). Height token `--shape-divider-h` = `clamp(--sp-10, 6vw, --sp-11)`. All use `background-repeat: repeat-x` on exact-size tiles — no seam at 280→2560px.

### 2. Pattern & texture library (5 original tiles, `--pattern-*`)
Each is a token with `--pattern-size-*` tile dims, a documented opacity seat, a dark variant (re-authored on `[data-theme='dark']` via the colour tokens the tile reads), a `forced-colors` kill-switch, and proven seamless tiling at DPR 1/2/3:
1. `--pattern-paper` — ruled paper, one hairline every `--sp-6` (24px), 7% ink.
2. `--pattern-dot` — 1px dot lattice on a `--sp-5` (20px) square.
3. `--pattern-hatch` — two mirrored 45° hairlines (±45°), `--sp-4` period.
4. `--pattern-wave` — original sine thread, `--sp-12`×`--sp-8` tile.
5. `--pattern-arabesque` — an 8-point octagram lattice (`conic-gradient` from 45°) derived from the house corner ladder, gold-tinted, `--sp-12` square tile.
Opacity seats: `--pattern-opacity` 0.10 (fill), `--pattern-opacity-soft` 0.055 (line/texture), `--pattern-opacity-paper` 0.50 (ruled-paper ground). All ≤ 0.16 effective over copy so text keeps AA. Utilities: `.gfx-pattern-paper|-ruled|-dot|-dots|-hatch|-wave|-arabesque|-geo`.

### 3. Gradient / light / elevation system
- **OKLCH-interpolated gradients (`--grad-*`):** `--grad-hero-warm`, `--grad-hero-veil`, five section bands (`--grad-band-violet|teal|coral|sky|leaf`), `--grad-ink-veil`, `--grad-amber-wash`, `--grad-night-depth`. Every stop mixes through `color-mix(in oklch, …)` — no sRGB banding; a noise/dither floor rides the paper grain pattern where a wash is large.
- **Glow / halo / spotlight (`--glow-*`/`--halo-*`/`--spot-*`):** `--glow-amber`, `--halo-lavender`, `--spot-royal` — `radial-gradient(closest-side, …)` recipes used only as blurred pseudo-element fields (`.gfx-blob`, `.w369-hero::after`), never behind body text at AA-relevant contrast.
- **Elevation (≤3 shadows + accent, ONE light direction — top-inline-start, warm):** `--gfx-shadow-1|2|3` plus `--gfx-shadow-accent`. Dark theme re-authors the same three with the `--bg` light field (not inverted).

### 4. Colour system
Warm paper `#FBF6EC`-family ground · indigo ink `#1E1A3C` · amber `#F29A1F` signal (achievements/reward ONLY) · royal `#2540D9`/`#8AA0FF` for info/links only. Tint/bg + ink/deep pairs are the token families `--c-{peach,lavender,mint,sky,sand,rose}-{bg,deep,ink}`; decoration colours must be a ramp step (`color-mix(in oklch, var(--c-*) N%, …)`), never a literal. All graphic contrast over text verified ≥ AA. Dark counterparts derive from the ink-side tokens — designed, not inverted.

### 5. Illustration & icon rules
One stroke-weight family, one duotone fill logic (light plate + ink/amber secondary), one scale relationship to text (art ≤ ~1.2× its headline block), consistent shadow/depth direction matching the elevation light. Icons: Lucide only via `Icon.tsx`, boxes ∈ {16,20,24,32}, one optical grid, duotone seats `.icon-duo`/`.icon-chip`/`.icon-container`. Mascot (مِداد, the ink-drop scholar) ONLY inside empty/error state art (`EmptyStateArt`) — never on marketing surfaces. State art = `EmptyStateArt` (empty/error/offline); data graphics = `ULChart` (calm academic bar+trend, RTL-aware, hairline grid).

### 6. Motion graphics law
Durations/easings from motion tokens ONLY (`--gfx-t-reveal` = `--t-slow`, `--gfx-ease` = `--ease`). Every graphic effect carries a `prefers-reduced-motion` equivalent (`.gfx-reveal` → `transition: none`) and a `forced-colors` kill-switch. Compositor-only properties (opacity/transform/filter) for reveals — no layout-shifting motion.

### 7. Craft laws
Pixel snapping; hairline = 1px with fade edges (no half-pixel seams); clip-safe shadows/rings (never `overflow:hidden` on a shadowed/ringed box to hide a defect); backgrounds seamless 280→2560px; patterns tile at DPR 1/2/3; SVG = single `viewBox`, `currentColor`/token fills, no hard-coded hex outside tokens, svgo-optimised under a per-asset budget; no raster where vector works; explicit dimensions (no CLS); RTL mirrors directional graphics; every decorative layer `aria-hidden`/pseudo-element; no `letter-spacing` on Arabic.

## Acceptance
Milestone M1–M6 completed → every gate green → last commit is `git push origin HEAD:main` (FF only).
