# Clarify — 011-public-living (self-answered per round brief; owner unavailable)

1. **May the reveal grammar change?** No — `data-w2-reveal`/`data-w2-in` is
   pinned by tests + reveal probes. Decision: keep grammar, upgrade curves and
   stagger math only (70 ms fixed step → `--life-stagger` 48 ms, capped).
2. **Count-up on which numbers?** Only fixture-mirrored numbers already on the
   page (student KPIs, admin stats, exam question counter) — all marked
   «بيانات تجريبية». Hero trust row counts too (same fixture source, same
   label). No new numbers anywhere.
3. **Ambient groups per viewport?** Hero art drift = 1; product-window demo
   loop = 2 when both visible — they never overlap a viewport by design
   (windows sit below the fold). Seams/ornaments stay static under drift.
4. **Pointer effects on touch?** None — `pointerLife` gates on
   `(hover:hover) and (pointer:fine)`; parallax uses the same gate.
5. **New dependencies?** None. Contract engine + CSS only; GSAP/lenis needs not
   demonstrated.
6. **Auth submit morph** — pure UI state around the existing submit path; the
   form's promise/aria contract untouched (loading state already exists in
   AuthPage; it gains a visible morph).
7. **/colleges setAttribute crash** — world round retracted it as a
   census-harness artifact; re-verified not reproducible; not tracked again.
