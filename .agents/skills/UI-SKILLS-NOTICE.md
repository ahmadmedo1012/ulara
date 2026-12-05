# UI / Design skill library — provenance

Installed 2026-12-05 into `.agents/skills/`. All packs are installed verbatim from their
upstream repositories (kept under their original MIT / Apache-2.0 terms).

| Upstream repo | Skills installed | Licence |
|---|---|---|
| `anthropics/skills` | frontend-design, canvas-design, theme-factory, brand-guidelines, web-artifacts-builder | Apache-2.0 |
| `emilkowalski/skills` | animate, animation-performance, animation-vocabulary, apple-design, choreograph, emil-design-eng, find-animation-opportunities, fix-layout-shift, gestures, improve-animations, learn-taste, mobile-native, pick-ui-library, prototype, remove-animations, review-animations, ask-emil | MIT |
| `greensock/gsap-skills` | gsap-core, gsap-timeline, gsap-scrolltrigger, gsap-plugins, gsap-utils, gsap-react, gsap-performance, gsap-frameworks | Official GSAP skills |
| `darkroomengineering/lenis` | lenis | MIT |
| `flash-hero/GOATED-UI-SKILL` | frontend-atlas (474 Awwwards-grade recipes: ScrollTrigger + Lenis, scroll-driven CSS, view transitions, WebGL) | MIT |
| `ssheleg/sheleg-design-skill` | sheleg-design (locked style packs, tokens, cinematic scroll) | MIT |
| `FrancoisChastel/shadcn-theming` | shadcn-theming, shadcn-theming-components (OKLCH brand themes, WCAG 2.2 AA) | MIT |
| `Leonxlnx/taste-skill` | taste-skill (art direction, reference imagery, browser check) | MIT |
| `Nutlope/hallmark` | hallmark (anti-AI-slop review) | MIT |
| `pbakaus/impeccable` | impeccable (design vocabulary + deterministic QA) | Apache-2.0 |
| `vercel-labs/agent-skills` | web-design-guidelines, react-view-transitions, composition-patterns, react-best-practices, writing-guidelines, vercel-optimize | See upstream |
| `iart-ai/web-animation-skills` | 60fps-animation, accessible-animation, glassmorphism, gsap-web, lottie-animation, micro-interaction, page-transition-animation, svg-animation, ascii-animation | MIT |
| `nextlevelbuilder/ui-ux-pro-max-skill` | ui-styling, design-system, banner-design (ui-ux-pro-max already present) | MIT |

Pre-existing project skills (`better-*`, oil-ui, oil-motion-effect, ui-ux-pro-max, afk,
build-design, interface-review, …) are unchanged.

## Kept local only (not committed)

The repo size gate forbids tracked files >500 KB, so the heavy binaries of three packs are
kept out of git (they stay on the installing machine and are listed here for traceability):

- `taste-skill/assets/**` — ~66 photo WebPs/JPGs (2400px), layout/scene/moment demo imagery,
  product-render PNGs, `photos.json` index, `scripts/consistency.mjs` (1.0 MB reference script).
- `impeccable/scripts/data/font-index.json` (1.1 MB) and `impeccable/scripts/live-browser.js` (0.57 MB).
- `hallmark/references/themes/**` (50 preview images), `hallmark/scripts/photos.json`.
- `canvas-design/canvas-fonts/**`, `ui-styling/canvas-fonts/**` (54 font files each).
- `oil-ui/assets/**` (readme showcase WebPs, Instrument Serif font).
- `ui-ux-pro-max/data/{phosphor-icons-upstream.json,google-fonts.csv,google-font-licenses.json}`.

Every `SKILL.md` and every `references/*.md` text file IS committed — the methods stay usable
on a fresh clone; only the demo photography/fonts are local.
