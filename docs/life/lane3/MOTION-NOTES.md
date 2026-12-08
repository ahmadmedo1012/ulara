# LANE 3 — MOTION-NOTES.md — what the references teach, mapped to ULARA tokens

Method: the doctrine is *study the SYSTEM, never the assets* — for each reference we
studied the published interaction system (timing feel, choreography order, restraint
rules, what moves and what never does) against ULARA's three springs
(G/S/L — `styles/tokens/life-contract.css`) and the world easings. No assets, paths,
fonts or code were copied; every implementation in this lane is original ULARA work
built only on the contract tokens. Live CSS probing of the marketing sites from this
sandbox was partial (bundle-minified); notes below record the system-level findings
and the mapping decisions, and extend `docs/world/lane3/REFERENCE-NOTES.md`.

## Stripe — pointer-aware response, product visuals that show real UI
1. **Press/toggle feedback lands in <100ms** — the response layer never waits. → ULARA:
   presses use S; nothing in the response tier exceeds `--life-spring-snappy-dur`.
2. **Gradient/visual that follows the pointer on FINE pointers only.** → ULARA:
   `pointerLife` is hard-gated to `(hover:hover) and (pointer:fine)`; learning surfaces
   stay work-focused, so we shipped no tilt this round (restraint).
3. **Docs/dashboard pages are deliberately quieter than the marketing pages.** → ULARA:
   the three-tier doctrine's "restraint by context" — student work areas = response +
   light narrative; exam = response only.
4. **Numbers and charts animate once, from real data.** → the meters' draw law
   (keyframe supplies only the empty start; the end is the element's own real value).
5. **State changes are continuous (progress bars drain, they don't step).** → exam time
   rail + player fills ride continuous scaleX with an easing token.

## Linear — micro-interaction precision, sliding indicators, keyboard-first
1. **One physical language everywhere** — identical hover/press/select grammar across
   every surface. → ULARA: the same S spring on choice rows, qmap dots; press grammar
   reuses the world's tactile recipes rather than inventing new ones.
2. **Indicators SLIDE to the new selection** (never cross-fade in place). → queued as
   the section/lesson nav sliding indicator (remaining — needs the primitives'
   measurement passthrough, REQUESTS.md).
3. **Keyboard-triggered UI never staggers.** → the exam paper (keyboard-heavy) gets
   zero entrance choreography by law.
4. **Instant, quiet confirmations** — a save state that appears without drama. → the
   existing `oex-save-in` chip kept as the autosave seat.
5. **Nothing decorates a dense table.** → grading/admin stay response-only.

## Vercel — restraint, page transitions, copy-and-state feedback
1. **The page IS the transition budget** — one enter, one exit, nothing else moves.
   → route motion stays lane 1's `WorldRouteTransitions`; lanes add surface-local
   motion only.
2. **State feedback (copied → saved) is brief and self-dismissing.** → toasts stay the
   one seat; no extra confirm animations added.
3. **Skeleton → content with zero layout jump.** → the dashboard's r395 reserved seats
   are the pattern; our entrances ride transform/opacity only (CLS 0).
4. **Restraint as identity: fewer, slower, meaningful loops.** → ambient groups per
   viewport on learning surfaces: **0**.
5. **Honest loading** — shimmer, not spinners. → skeletons/shimmer untouched; no
   infinite decorative spinners added.

## Apple product pages — scroll narrative and depth
1. Text never parallaxes; media does (≤ `--life-parallax-*`). → no parallax shipped on
   learning surfaces (concentration rule).
2. One hero idea per page, everything else supports it. → the dashboard's ONE resume
   hero; sections support with stagger.
3. Progress/rings draw once to the real value. → the RulerGauge/CourseBar draw law.
4. Reduced motion = a complete static page, never a broken one. → contract tokens
   collapse to 1ms; content identical.

## Headspace — breathing shapes, friendly slow easing
1. Ambient motion is SLOW (9–26s band) and meaningful, never decorative-per-element.
   → `ambientLoop` exists in the engine but zero ambient groups shipped in lane 3 —
   learning surfaces concentrate.
2. Illustrations can live via phase-shifted depth layers (never in sync). → reserved
   for lane 2's illustrations landing in empty states (REQUESTS).
3. Friendly = gentle settle, not bounce. → G for entrances; L only for rare arrivals.
4. Empty states can turn toward the CTA on hover/focus. → queued behind lane 2's
   illustration API.

## Things 3 / Apple Fitness / Arc — native spring feel, progress that draws
1. Checkmarks DRAW when a task completes; lists settle after. → exam check-pop (L);
   lesson-completion draw moment queued (remaining).
2. Sheets/menus scale 0.96→1 from their trigger. → contract `--life-scale-from`
   reserved; overlays stay lane 1's.
3. Momentum belongs to gestures (scrub/swipe), springs to state. → player scrub snaps;
   playback eases.
4. Timers ease continuously, never tick-step. → exam time rail law.

## Khan Academy / Coursera — progress, continue-learning, calm density
1. The continue-learning card is the hero; the next action is ONE tap away. → the
   dashboard hero + today's rows cascade (the «next actions» wave).
2. Progress instruments are quiet, honest, and never celebrate fake values. → the draw
   law + the honest-empty registers kept intact.
3. Dense course lists stay calm: entrance once, then silence. → seen-once reveals.

## Notion — instant, quiet interaction
1. Latency hides in response, not in animation: first interaction never waits.
   → choreography never blocks interaction; fills `both` never delay pointer targets.
2. Motion confirms; it never introduces. → every animation in this lane answers an
   action or an arrival that already happened.

## Mapping table

| Reference system | ULARA token/law |
| --- | --- |
| <100ms response | S (375ms settle, stiff k380) + instant tints |
| entrance settle | G (570ms, k170, 0% overshoot) |
| rare arrival/celebration | L (600ms, k240, 12.7% overshoot, small amplitude) |
| stagger | `--life-stagger` 48ms, capped 480ms, varied per group role |
| ambient | 9–26s band via `ambientLoop` — **unused in lane 3** (0 groups) |
| parallax | `--life-parallax-*` — unused on learning surfaces |
| pointer-aware | `pointerLife` fine-pointer gate — unused this round |
