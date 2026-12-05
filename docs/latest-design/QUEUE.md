# LATEST-DESIGN QUEUE

Marker: `LATEST-DESIGN-QUEUE`. One row per installed skill. Format:
`[ ] skill | domain | scope | SHA | evidence`

Tick after the commit that lands the skill's work is pushed.

## B1 foundations

[x] frontend-design | type/palette | whole product | PENDING | base.css `font-synthesis:none`; 2 families + r393 contrast verified
[x] design-system | tokens | tokens/* | PENDING | 3 layers + build-drift gate verified; no new seat needed
[x] web-design-guidelines | shell/controls | components.css | PENDING | `.btn` got `touch-action:manipulation`; tap-highlight/overscroll/color-scheme verified
[x] taste-skill | landing | styles/landing | PENDING | house rules 1-5 met by seat contract + clip audit; art direction BLOCKED-BY-LAW
[x] hallmark | copy/tells | whole UI | PENDING | 5 slop tells checked: caps Latin-only, meta dots real sets, r374 voice stricter
[x] impeccable | QA | primitives | PENDING | contrast/state/rhythm audit pass; font-synthesis fix shared
[x] canvas-design | print/OG | public/og | PENDING | composition rules applied to OG plate; N/A medium recorded
[x] brand-guidelines | brand | shared/brand | PENDING | logo gate = single source; clearance + token colour verified
[x] theme-factory | themes | tokens/* | PENDING | light+dark twin blocks + measured re-keys (r393) verified
[x] ui-styling | controls | components.css | PENDING | one `.btn` variant system; no fork; raw literal gates green
[x] shadcn-theming | colour | tokens/* | PENDING | OKLCH mixes already used for AA borders; Tailwind recipe blocked
[x] shadcn-theming-components | composition | primitives/overlays | PENDING | variant props + overlay ownership + honest Pill verified
[x] sheleg-design | scroll | motion/landing | PENDING | rhythm method taken; locked packs BLOCKED-BY-LAW
[x] banner-design | OG | public/og | PENDING | one message/2 formats/legible thumb: no defect
[x] web-artifacts-builder | N/A medium | OG/PDF | PENDING | principles applied to self-contained PDF+OG; scaffolding blocked

## B2 motion

[x] animate | motion | motion.css | PENDING | ten-standard review: purpose/tool/curve/interruption all pass
[x] choreograph | sequence | introGate/sheetConductor | PENDING | one entrance per container; no stagger on menus; interruption safe
[x] apple-design | gestures | overlays/sheetGeometry | PENDING | track 1:1 + velocity dismiss verified; vibrancy BLOCKED-BY-LAW
[x] gestures | gestures | sheet,toast | PENDING | data-drag-phase rules + touch-action map verified; .btn added
[x] animation-performance | perf | styles/* | PENDING | will-change x5, no transition:all, transform written on dragged node
[x] review-animations | review | motion layer | PENDING | 10 standards run: no block-level finding
[x] improve-animations | audit | whole app | PENDING | P1 empty; P2 480ms hover roll + P3 fb-shot recorded as owner decisions
[x] find-animation-opportunities | search | shell/dashboards | PENDING | 2 candidates both blocked by r374 motion-silence/stat-snap law
[x] remove-animations | subtraction | high-frequency UI | PENDING | no menu/tab/palette entrance motion exists; zero lawful deletions
[x] animation-vocabulary | naming | motion.css | PENDING | seats use canonical terms; no misleading names
[x] learn-taste | rules | branch docs | PENDING | no rule invented; addendum route kept for owner
[x] pick-ui-library | deps | package.json | PENDING | zero additions; overlay/chart logic already owned in-repo
[x] prototype | N/A | variants | PENDING | picker page not built (would need baselines); existing variants reviewed
[x] fix-layout-shift | CLS | landing plates | PENDING | PlanPlate got width/height 760x740; duo stages reserve via aspect-ratio
[x] mobile-native | platform | index.html, base/layout | PENDING | 100dvh x17, safe-area x20, hover gated, 16px input floor verified
[x] emil-design-eng | craft | primitives/components | PENDING | press layer, popover origin, transition-vs-keyframe split verified
[x] ask-emil | routing | B2 skills | PENDING | router used to place all 27 skills on real surfaces
[x] 60fps-animation | perf | styles/* | PENDING | no layout-property animation; mask/clip reveals; static shadow swap
[x] micro-interaction | recipes | controls/toasts | PENDING | CSS equivalents of the motion recipes; no motion/react added
[x] page-transition-animation | routes | App/motion.css | PENDING | View Transitions declined with r393 evidence; keyed crossfade ships
[x] svg-animation | svg | brand art | PENDING | stroke-dasharray x10 draw-ons, no SMIL, token-driven
[x] lottie-animation | N/A medium | illustrations | PENDING | no Lottie asset/runtime; SVG+CSS path confirmed; runtime blocked by bundle law
[x] glassmorphism | material | chrome/overlays | PENDING | blur confined to chrome with token ground + @supports; liquid glass blocked
[x] accessible-animation | a11y | all motion | PENDING | 77 RM blocks/46 sheets, tiered 80ms cross-fade, JS engines gated
[x] ascii-animation | N/A aesthetic | mono seats | PENDING | tabular-nums discipline applied; ASCII layer blocked by identity
[x] oil-motion-effect | motion review | motion.css | PENDING | four-question filter passes; no cheap defaults
[x] better-motion | values | tokens | PENDING | durations/distances inside the skill bands; press = state wash

## B3 scroll

[x] gsap-core | runtime | package.json | PENDING | GSAP absent by decision: bundle law + native equivalents; matchMedia gate exists
[x] gsap-timeline | sequence | introGate/sheetExit | PENDING | conductor timestamps = timeline model; reverse-on-interrupt present
[x] gsap-scrolltrigger | scroll | landing/r369.css | PENDING | native animation-timeline:view() x4 preferred over ScrollTrigger; no install
[x] gsap-plugins | plugins | drag/split | PENDING | drag owned by pointer events; word mask = mask-word-rise; no install
[x] gsap-utils | helpers | sheetGeometry/tokens | PENDING | clamp/mapRange live with the sheet maths; no second source of truth
[x] gsap-react | react | lib/motion | PENDING | effect+cleanup only, no tween in render; components/motion wraps seats
[x] gsap-performance | perf | conductor | PENDING | single rAF clock, sleeps idle, no layout reads in loop
[x] gsap-frameworks | frameworks | vite/react | PENDING | init/dispose contract satisfied; no new chunk
[x] gsap-web | recipes | motion.css | PENDING | every recipe has a native seat (mask/wipe/rise/marquee)
[x] lenis | scroll engine | sheetLenis.ts | PENDING | audited vs author checklist: one clock, RM-off, coarse gate, attribute state
[x] frontend-atlas | recipes | landing/shell | PENDING | animation-timeline/text-wrap/@supports in use; @starting-style+@property recorded as addendum
[x] react-view-transitions | routes | App.tsx | PENDING | VT declined with r393 evidence; keyed crossfade fallback ships

## B4 react/web

[x] react-best-practices | react | frontend/src | PENDING | 139 lazy boundaries, key-by-id on reordering lists, hook lint at error
[x] composition-patterns | composition | primitives/overlays | PENDING | compound + owner-state + honest Pill verified
[x] vercel-optimize | bundle | bundle gate | PENDING | zero JS added; ceiling untouched; fonts self-hosted; no 3rd-party tags
[x] writing-guidelines | copy | product surfaces | PENDING | r374 voice law is stricter; one-term-per-concept enforced

## B5 mobile (absent)

_No expo/react-native skill is installed in `.agents/skills` — B5 is empty by inventory (recorded, not skipped)._

## B6 repo skills

[ ] oil-ui |  | 
[ ] ui-ux-pro-max |  | 
[ ] better-interface |  | 
[ ] better-ui |  | 
[ ] better-layout |  | 
[ ] better-typography |  | 
[ ] better-colors |  | 
[ ] better-accessibility |  | 
[ ] better-writing |  | 
[ ] interface-review |  | 
[ ] explain-interface |  | 
[ ] state-machine |  | 
[ ] break |  | 
[ ] variant |  | 
[ ] build-design |  | 
[ ] upskill |  | 
[ ] afk |  | 
[ ] ulara-repo-ops |  | 

Total skills: 76
