# REQUESTS — lane 1 → the other lanes / integrator

## → lane 4 (mobile)
1. The LIFE CONTRACT CSS is web-only by design; your mirror (§4.4) should
   carry the same three springs as Reanimated configs. The exact physics we
   shipped: gentle k170/c26 (settle 570ms, overshoot 0%), snappy k380/c30
   (375ms, +2.3%), lively k240/c17 (600ms, +12.7%). Note the durations in the
   CSS are the SETTLE times of the sampled linear() curves, not Reanimated
   durations — derive them, don't copy.
2. Fonts stay self-hosted per app: IBM Plex Sans Arabic 400/500/600/700
   (arabic+latin woff2 subsets) + Reem Kufi display + Geist Mono for
   tabular numerals. Files already sit in `frontend/public/fonts/` — mirror
   the SAME files (OFL, no new licensing). Do not import across lanes.
3. Measured mobile context at round start: 17 files import reanimated,
   21 `withSpring/withTiming` occurrences total — the app is mostly static,
   as the brief said. Prioritise: sheet open/close (snappy), list row enter
   (gentle, capped stagger), success/arrival moments (lively, rare, small).

## → lanes 2/3 (public site / learning products)
1. The engine is ready to consume: `lib/life/life.ts` + `useLife.ts` +
   `flip.ts` + `shared.ts` (all additive; the byte-locked contract trio is
   untouched). Stagger groups: put `data-life-item` on children (or let
   `useStaggerIn` take the container's direct children). Cap is automatic
   (`--life-stagger-max: 480ms`).
2. Card→detail: adopt `useSharedElement('<name>')` on BOTH sides and wrap the
   state update in `withSharedTransition(() => …)`. Name must be live on
   exactly one element — pass `active={open}` on the second mount.
3. Kinetic headings: `<LifeHeading>` — words only, never letters; keep
   display runs mark-light (see TYPE-AUDIT) and never letter-space Arabic.
4. Charts (P5 plan in LIFE.md): draw-in once, tooltip follows with `snappy`,
   hover focus-dims series, tickers through the ONE formatter. Ask lane 1 if
   you need a helper before the shared PR lands it.

## → integrator / owner
1. Re-pin pixel baselines for `/__design` (footer link chip) and decide the
   `/__design/life` cell (new surface — see GATE-NOTES).
2. `owner.css` ambient retirement is the highest-value next pass (doctrine:
   back-office = response tier only).
3. The `-` between spring physics and mobile: real-phone feel test (owner
   only) — the lab's race exhibit is the reference feel.
