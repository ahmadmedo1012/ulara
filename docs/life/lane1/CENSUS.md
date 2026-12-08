# CENSUS — motion inventory of `frontend/src` at round start

Measured with `rg` over `frontend/src` (and `apps/mobile/src` for context) at
`origin/main` = `3b0b4ac` before any life work. Method: per-pattern aggregate
counts (`rg -c | awk sum`) + file-level reads of the canonical seats.
Numbers are mechanical counts — caveats noted inline.

## Raw counts

| Pattern (scope) | Count | Notes |
|---|---|---|
| CSS files | 60+ | split by page/domain per the D11 page-scoped plan |
| `transition:` declarations (css) | 353 | the response-tier backbone |
| `@keyframes` blocks (css) | 178 | many single-purpose seats |
| `animation:` declarations (css) | 204 | |
| `var(--motion-*)` usages (css) | 307 | semantic ladder compliance is real |
| `var(--w-dur-*/--w-ease-*)` usages (css) | 200 | world contract easing/duration rungs |
| `cubic-bezier` literals (css) | 22 | canonical source = tokens.css; rest are legacy seats to re-token |
| `cubic-bezier` literals (ts/tsx) | 3 | `lib/reveals.ts` (doc comment), `lib/motion/tokens.ts` (TIMING_SHAPE regex), one legacy seat |
| `linear()` easings (css, excl. `linear-gradient`) | **0** | life-contract.css introduces the first real spring curves |
| `linear-gradient` (css) | 93 | separate concern, not motion |
| `.animate(` calls (ts/tsx) | 3 | `lib/motion/sheetExit.ts`, and now `lib/life/life.ts` |
| `IntersectionObserver` (ts/tsx) | 53 files | the reveal belt is widely adopted |
| `requestAnimationFrame` (ts/tsx) | 50 files | cursor layer, sheet conductor, etc. |
| `prefers-reduced-motion` (css) | 150 | RM twins exist broadly at the CSS level |

## Classification by LIFE tier (what already lives)

**Response (exists, strong):** tactile press recipes from the world contract;
focus-ring bloom; the `.btn[data-loading]` + `.spinner` loading contract in
`motion.css`; hover/lift rungs; `Sheet` conductor with geometry + exit physics
(`lib/motion/sheetConductor.ts`, `sheetExit.ts`, `sheetGeometry.ts`,
`sheetLenis.ts`); `RouteProgress` bar; `CountIn` (components/motion/CountIn.tsx)
— the shared count-up reveal with RM instant-resolve.

**Narrative (exists, partial):** route transitions via
`lib/motion/worldTransitions.ts` — View Transitions API where supported +
class fallback (old fades, new rises); the `.reveal-up/.reveal-card/.reveal-d-N`
house belt (`hooks/useReveal.ts`, `lib/reveals.ts`) with r339 fling/jump
hardening; landing has its own measured reveal register (r369).

**Ambient (exists, must be audited for budget):** cursor layer
(`components/motion/cursor.css`), the r369 marquee, ambient token family in
`tokens.css` (seconds-form rungs), `motion-media.ts` media-query bridge.
No politeness governor (visibility/offscreen pause) outside per-seat logic.

**Data display:** chart.js via `lib/chartTheme.ts` (world-paper palette);
no draw-in choreography; `StatStrip/Sparkline/ProgressRing` primitives exist
(Ledger.tsx) — static values, count-up only where CountIn was adopted.

**Mobile context (lane 4's problem, recorded here for the mirror):** 17 files
import `react-native-reanimated`; 21 `withSpring/withTiming` occurrences total.
Confirms the brief's "mostly static" reading at low resolution.

## Gap list vs the LIFE doctrine (what this lane adds)

1. No spring physics anywhere (0 `linear()` easings before this round) —
   the three-spring language (gentle/snappy/lively) is net-new.
2. No stagger contract with a cap (`--life-stagger*`) — existing staggers are
   ad-hoc per-seat delays (80ms steps in the reveal belt).
3. No polite ambient governor — `ambientLoop()` adds offscreen + hidden-tab +
   RM pausing in one place.
4. No shared-element API — `worldTransitions.ts` cross-fades the whole main;
   per-element continuity is missing.
5. No FLIP list helper — rows pop on reorder.
6. Charts don't draw in; numbers count only where CountIn was adopted.
7. Pointer-awareness: cursor layer exists, but no tilt/magnet vocabulary for
   primary CTAs on fine pointers.
