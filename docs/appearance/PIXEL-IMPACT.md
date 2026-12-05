# Pixel impact — web/appearance-total

Baselines regenerate ONLY on the pinned CI renderer (pixel-baseline.yml). Expected movers from each slice, with reasons:

## Slice 1 (r397 W11+W4+W9) — commit of this file's birth
- `landing-390/1280-{light,dark}` — the hero quick-index gained the station-number ornament (٠١–٠٤ tinted plates) inside `.w369-hero-facts`; layout otherwise untouched.
- `student-dashboard-390-light/dark` — week strip visible labels switch to the short weekday forms (`WEEKDAY_NAMES_AR_SHORT`); 1280 rows unaffected (cells wide enough).
- 404/500 are NOT in the 12-page pixel set (delta tool covers them: 3.6–10.7% perceptible, by design).
- No other pixel set page is touched by this slice.

## Slice 1 baselines regenerated (CI pixel-baseline run 47547426150, pinned renderer, head 038dc373)
- 4 movers committed: `landing-{390,1280}-{light,dark}` — exactly the predicted set (the hero station ornament). student-dashboard did NOT move on the pinned renderer (short weekday forms fit without changing the composed cell grid at 390 on CI's frozen clock) — recorded, not forced.
