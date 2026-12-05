# LATEST-DESIGN QUEUE

Marker: `LATEST-DESIGN-QUEUE`. One row per installed skill. Format:
`skill | domain | scope | SHA | evidence`

Tick after the commit that lands the skill's work is pushed.

## B1 foundations

[x] frontend-design | type/palette | whole product | 5d2c1ec3 | base.css `font-synthesis:none`; 2 families + r393 contrast verified
[x] design-system | tokens | tokens/* | 3323580b | 3 layers + build-drift gate verified; no new seat needed
[x] web-design-guidelines | shell/controls | components.css | 78b8c37e | `.btn` got `touch-action:manipulation`; tap-highlight/overscroll/color-scheme verified
[x] taste-skill | landing | styles/landing | 3323580b | house rules 1-5 met by seat contract + clip audit; art direction BLOCKED-BY-LAW
[x] hallmark | copy/tells | whole UI | 3323580b | 5 slop tells checked: caps Latin-only, meta dots real sets, r374 voice stricter
[x] impeccable | QA | primitives | 3323580b | contrast/state/rhythm audit pass; font-synthesis fix shared
[x] canvas-design | print/OG | public/og | 3323580b | composition rules applied to OG plate; N/A medium recorded
[x] brand-guidelines | brand | shared/brand | 3323580b | logo gate = single source; clearance + token colour verified
[x] theme-factory | themes | tokens/* | 3323580b | light+dark twin blocks + measured re-keys (r393) verified
[x] ui-styling | controls | components.css | 3323580b | one `.btn` variant system; no fork; raw literal gates green
[x] shadcn-theming | colour | tokens/* | 3323580b | OKLCH mixes already used for AA borders; Tailwind recipe blocked
[x] shadcn-theming-components | composition | primitives/overlays | 3323580b | variant props + overlay ownership + honest Pill verified
[x] sheleg-design | scroll | motion/landing | 3323580b | rhythm method taken; locked packs BLOCKED-BY-LAW
[x] banner-design | OG | public/og | 3323580b | one message/2 formats/legible thumb: no defect
[x] web-artifacts-builder | N/A medium | OG/PDF | 3323580b | principles applied to self-contained PDF+OG; scaffolding blocked

## B2 motion

[x] animate | motion | motion.css | 754ae54a | ten-standard review: purpose/tool/curve/interruption all pass
[x] choreograph | sequence | introGate/sheetConductor | 754ae54a | one entrance per container; no stagger on menus; interruption safe
[x] apple-design | gestures | overlays/sheetGeometry | 754ae54a | track 1:1 + velocity dismiss verified; vibrancy BLOCKED-BY-LAW
[x] gestures | gestures | sheet,toast | 754ae54a | data-drag-phase rules + touch-action map verified; .btn added
[x] animation-performance | perf | styles/* | 754ae54a | will-change x5, no transition:all, transform written on dragged node
[x] review-animations | review | motion layer | 754ae54a | 10 standards run: no block-level finding
[x] improve-animations | audit | whole app | 754ae54a | P1 empty; P2 480ms hover roll + P3 fb-shot recorded as owner decisions
[x] find-animation-opportunities | search | shell/dashboards | 754ae54a | 2 candidates both blocked by r374 motion-silence/stat-snap law
[x] remove-animations | subtraction | high-frequency UI | 754ae54a | no menu/tab/palette entrance motion exists; zero lawful deletions
[x] animation-vocabulary | naming | motion.css | 754ae54a | seats use canonical terms; no misleading names
[x] learn-taste | rules | branch docs | 754ae54a | no rule invented; addendum route kept for owner
[x] pick-ui-library | deps | package.json | 754ae54a | zero additions; overlay/chart logic already owned in-repo
[x] prototype | N/A | variants | 754ae54a | picker page not built (would need baselines); existing variants reviewed
[x] fix-layout-shift | CLS | landing plates | af78fa1a | PlanPlate got width/height 760x740; duo stages reserve via aspect-ratio
[x] mobile-native | platform | index.html, base/layout | 754ae54a | 100dvh x17, safe-area x20, hover gated, 16px input floor verified
[x] emil-design-eng | craft | primitives/components | 754ae54a | press layer, popover origin, transition-vs-keyframe split verified
[x] ask-emil | routing | B2 skills | 754ae54a | router used to place all 27 skills on real surfaces
[x] 60fps-animation | perf | styles/* | 754ae54a | no layout-property animation; mask/clip reveals; static shadow swap
[x] micro-interaction | recipes | controls/toasts | 754ae54a | CSS equivalents of the motion recipes; no motion/react added
[x] page-transition-animation | routes | App/motion.css | 754ae54a | View Transitions declined with r393 evidence; keyed crossfade ships
[x] svg-animation | svg | brand art | 754ae54a | stroke-dasharray x10 draw-ons, no SMIL, token-driven
[x] lottie-animation | N/A medium | illustrations | 754ae54a | no Lottie asset/runtime; SVG+CSS path confirmed; runtime blocked by bundle law
[x] glassmorphism | material | chrome/overlays | 754ae54a | blur confined to chrome with token ground + @supports; liquid glass blocked
[x] accessible-animation | a11y | all motion | 754ae54a | 77 RM blocks/46 sheets, tiered 80ms cross-fade, JS engines gated
[x] ascii-animation | N/A aesthetic | mono seats | 754ae54a | tabular-nums discipline applied; ASCII layer blocked by identity
[x] oil-motion-effect | motion review | motion.css | 754ae54a | four-question filter passes; no cheap defaults
[x] better-motion | values | tokens | 754ae54a | durations/distances inside the skill bands; press = state wash

## B3 scroll

[x] gsap-core | runtime | package.json | 2e543ab5 | GSAP absent by decision: bundle law + native equivalents; matchMedia gate exists
[x] gsap-timeline | sequence | introGate/sheetExit | 2e543ab5 | conductor timestamps = timeline model; reverse-on-interrupt present
[x] gsap-scrolltrigger | scroll | landing/r369.css | 2e543ab5 | native animation-timeline:view() x4 preferred over ScrollTrigger; no install
[x] gsap-plugins | plugins | drag/split | 2e543ab5 | drag owned by pointer events; word mask = mask-word-rise; no install
[x] gsap-utils | helpers | sheetGeometry/tokens | 2e543ab5 | clamp/mapRange live with the sheet maths; no second source of truth
[x] gsap-react | react | lib/motion | 2e543ab5 | effect+cleanup only, no tween in render; components/motion wraps seats
[x] gsap-performance | perf | conductor | 2e543ab5 | single rAF clock, sleeps idle, no layout reads in loop
[x] gsap-frameworks | frameworks | vite/react | 2e543ab5 | init/dispose contract satisfied; no new chunk
[x] gsap-web | recipes | motion.css | 2e543ab5 | every recipe has a native seat (mask/wipe/rise/marquee)
[x] lenis | scroll engine | sheetLenis.ts | 2e543ab5 | audited vs author checklist: one clock, RM-off, coarse gate, attribute state
[x] frontend-atlas | recipes | landing/shell | 2e543ab5 | animation-timeline/text-wrap/@supports in use; @starting-style+@property recorded as addendum
[x] react-view-transitions | routes | App.tsx | 2e543ab5 | VT declined with r393 evidence; keyed crossfade fallback ships

## B4 react/web

[x] react-best-practices | react | frontend/src | 2e543ab5 | 139 lazy boundaries, key-by-id on reordering lists, hook lint at error
[x] composition-patterns | composition | primitives/overlays | 2e543ab5 | compound + owner-state + honest Pill verified
[x] vercel-optimize | bundle | bundle gate | 2e543ab5 | zero JS added; ceiling untouched; fonts self-hosted; no 3rd-party tags
[x] writing-guidelines | copy | product surfaces | 2e543ab5 | r374 voice law is stricter; one-term-per-concept enforced

## B5 mobile (installed later — applied in this pass)

[x] expo-native-ui | mobile UI | apps/mobile | 894ca98b | borderCurve landed; shadow migration BLOCKED-BY-LAW (design-law test); insets/image/list verified
[x] expo-ui | mobile controls | apps/mobile | 894ca98b | @expo/ui install frozen (lockfile law); one-sheet ownership + FlashList verified
[x] expo-overview | router | apps/mobile | 894ca98b | expo 58.1 / RN 0.88 / prebuilt routed to native-ui+ui+web-to-native
[x] expo-web-to-native | idioms | apps/mobile | 894ca98b | 0 window/document/relative-fetch; storage + units + navigation false-friends clear
[x] react-native-skills | perf rules | apps/mobile | 894ca98b | js-hoist-intl fix landed; 0 TouchableOpacity/RN Image/falsy-&&; FlashList x28
[x] react-native-best-practices | perf | apps/mobile | 894ca98b | list virtualization + type-only barrels verified; one per-row Intl allocation removed

## B6 repo skills

[x] oil-ui | visual direction | landing/auth/shell | 033e35af | one direction carried; 3-direction generator BLOCKED-BY-LAW (identity)
[x] ui-ux-pro-max | design sweep | whole product | 033e35af | responsive/a11y/interaction/type domains pass; no defect
[x] better-interface | ranked report | branch surfaces | 033e35af | 3 fixed (CLS, tap delay, faux weight), 1 accepted (.fb-shot)
[x] better-ui | polish | components/icons | 033e35af | one radius family, 1px optical nudges, 3 shadow steps, Lucide-only
[x] better-layout | layout/RTL | styles/* | 033e35af | 0 physical margin/padding; 2 physical `left` verified intentional
[x] better-typography | type | fonts/tokens/base | 033e35af | font-synthesis:none landed; balance/pretty, 72ch caps, 1.35 floor
[x] better-colors | colour | tokens | 033e35af | semantic seats + r393 measured pairs; strict gate green
[x] better-accessibility | a11y | whole app | 033e35af | skip-link, focus sweep, FormField aria, 77 RM blocks, zoom open, axe 24 cells
[x] better-writing | copy | product copy | 033e35af | action-first errors, mascot only in empty states, r374 terms
[x] interface-review | branch review | branch diff | 033e35af | no regression: additive declarations + 2 img attrs; gates green
[x] explain-interface | explain | toast drag | 033e35af | track/release/dismiss walkthrough written from shipped code
[x] state-machine | N/A surface | states | 033e35af | coverage already in r305/r308 belts; throwaway page not built
[x] break | N/A surface | stress | 033e35af | long Arabic/390px/RM/dark cells already measured; page not built
[x] variant | variant decision | plate + controls | 033e35af | one dimensional fix, no picker; alternatives rejected with reason
[x] build-design | design→code | plan plate | 033e35af | asset canvas dimensions only; no paint change
[x] upskill | process study | this session | 033e35af | 3 proposals left for the owner (queue hook, size-gate hook, audit battery)
[x] afk | away mode | branch | 033e35af | branch-only work; FINAL.md is the report; owner decisions recorded
[x] ulara-repo-ops | ops | branch | 033e35af | stash-across-checkout, gates green, no ceilings/baselines/secrets touched

Total skills: 82
