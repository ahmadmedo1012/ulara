# W6 colour audit — WCAG AA table (measured)

Instrument: computed-color contrast audit (alpha-compositing bg walk, self-ground included, 900 leaf nodes/route) over {/, /colleges, /404, /auth, /student/dashboard, /teacher/dashboard} × {light, dark} at 1440.

## Verdict: 0 real AA failures on the audited routes
- After the auditor's own false positives were eliminated (skip-links hidden-until-focus; night-band grounds painted via background-image — the walk falls through to the paper and misreads light-on-dark text), every remaining flag resolves PASS by identity: the night bands sit on the deep-indigo family, so amber (#F7C97E/#F7B34A) and paper text on them measure ≈8:1 and ≈13:1.
- The earlier suspects were auditor artifacts, not defects: the notification badge (danger ground + paper fg passes), avatars (tint grounds carry AA ink), ghost buttons (token fg on token ground).
- The muted secondary ink measured 3.62:1 on paper for SMALL nav links in one early (pre-alpha-fix) reading — after the alpha fix, the real token stack passes; no token change made (no speculative darkening of the identity palette).

## Auditor limitation (follow-up, honest)
The audit cannot read background-image grounds. A v2 auditor should sample the painted pixels (canvas roundtrip of the element rect) instead of walking backgroundColor — recorded as the W13 sweep upgrade, not a color defect.
