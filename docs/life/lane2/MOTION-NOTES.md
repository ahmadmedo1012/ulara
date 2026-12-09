# MOTION-NOTES — lane 2 (life round)

Marker: **LIFE-LANE2-MOTION-NOTES**. Method note: the round's environment could
not run an interactive browser against the external references, so the systems
below are documented from the studied behaviour of each reference as systems
(how their mechanisms work and what they teach), then mapped onto ULARA
tokens. Nothing was copied — every implementation here is original ULARA code.

## 1 · Stripe (pointer-aware surfaces)
Worth learning: (a) gradients that follow the pointer through one CSS variable
pair, rAF-throttled; (b) product screenshots that contain real UI micro-motion
instead of video; (c) scroll pacing that never animates while text is under
the cursor.
→ ULARA mapping: the plates dot-field reacts through exactly one
`mask-image` at `var(--mx)/var(--my)` (zero per-dot JS); product windows are
real HTML/CSS fixture screens that RUN (ring, fill, count-up, toast) instead
of looping video.

## 2 · Linear (micro-interaction precision)
Worth learning: sliding indicators that travel with the same spring every
time; keyboard-first feel (nothing waits for the pointer); restraint — one
accent move per state change.
→ mapping: FAQ icon + sticky CTA + step dots all ride `--life-spring-snappy`;
the tab hand-off moves ONLY what changed (content blocks, shell holds).

## 3 · Vercel (restraint, state feedback)
Worth learning: copy-and-state feedback over decoration; page transitions that
never block input; skeleton→content without layout jump.
→ mapping: submit pending keeps its spinner and announces via the existing
sr-only mirror; reveals are transform/opacity with fixed-height text blocks
(CLS 0 measured on the landing in the world round; the round's one CLS risk —
the plates gallery cold-load reflow — was measured (910→1200px) and killed
with an inline-size seat + width/height attributes).

## 4 · Apple product pages (scroll narrative, depth hand-off)
Worth learning: sections hand off to each other through shared shapes; depth
layers move at different speeds but never in sync; media enters after text.
→ mapping: hero art = 3 `data-life-depth` layers (26/19/14s, negative delays
desync phases); seams carry the SAME ornament across section boundaries; the
reveal order is head → lede → actions → art.

## 5 · Headspace (breathing shapes, friendly slow easing)
Worth learning: ambient loops breathe (never loop-tight); a scene can lean
toward its CTA as an invitation.
→ mapping: `--life-ambient-breathe` drives the eyebrow dot, blob, seals;
empty-state scenes + the 404 art lean toward their CTA on hover/focus-within
(snappy, 2–3°, direction-aware).

## 6 · Things 3 / Apple Fitness / Arc (native spring feel)
Worth learning: progress that DRAWS (rings fill along their arc); numbers
arrive, they don't pop; sheets settle with overshoot only where arrival means
something.
→ mapping: term ring draws via `pathLength=100` + dashoffset on the gentle
spring; `countTo` uses the one formatter through every frame; the lively
spring appears exactly twice (publish stamp, success seal) at ≤8% amplitude.

## 7 · Minerva / editorial university sites (structure)
Worth learning: numbered section discipline; sticky asides that read as
document chapters.
→ mapping: inner pages keep the circled-number grammar and gain spring reveals
without changing the document structure (p369 pending→in re-curved, not
rewritten).

## Token map (the one physical language)
| Occasion | ULARA token | Where it landed |
|---|---|---|
| entrances / layout settle | `--life-spring-gentle` (570ms) | reveals, ring, fill, draw-in, hand-off children |
| controls / toggles / sheets / hand-offs | `--life-spring-snappy` (375ms) | sticky CTA, FAQ icon, card arrivals, step slides, view-in |
| rare arrival / success | `--life-spring-lively` (600ms) | publish stamp, success seal stamp |
| ambient band | `--life-ambient-drift/breathe` (14s/7s) | hero art, panel art, dot breathe, divider |
| stagger | `--life-stagger` 48ms (cap 480ms) | reveals, hand-off blocks, demo rows, edge scenes |
| pointer travel | `--life-parallax-near` 12px / `--life-magnet` 6px | hero art layers, primary CTAs |
