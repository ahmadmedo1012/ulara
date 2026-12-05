# apple-design — applied

Scope: sheet gestures + momentum (`components/overlays`, `lib/motion/sheetGeometry.ts`).
Method: response (no latency) → direct manipulation → momentum → interruptibility → materials.

Findings
1. Response: sheets mount their transform before paint; no transition on the track phase
   (`touch-action: none` + pointermove writes). Satisfied.
2. Momentum: release velocity feeds the dismiss decision in `sheetExit.ts` (distance + velocity
   threshold), not distance alone. Satisfied.
3. Materials: the sheet scrim uses the house elevation tokens, not a translucency stack — Apple's
   vibrancy conflicts with the paper identity: BLOCKED-BY-LAW (AUTHORITY.md, no new material).
4. Reduced motion: the RM belt collapses the durations to 0 and keeps an 80ms cross-fade.

Status: 1-2 satisfied, 3 recorded as law conflict, 4 verified.
