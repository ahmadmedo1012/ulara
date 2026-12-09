# DECISIONS — lane 2 (life round). Five lines each.

## D1 · Contract files extracted programmatically, not retyped
The brief demands byte-for-byte contract files. Retyping `linear()` spring
tables invites one-character drift (a first manual pass actually produced an
Arabic comma inside the gentle spring). A Python extractor cuts the four code
blocks out of the round brief and writes them directly; verification prints
byte counts and scans for non-ASCII punctuation. Cost: 10 minutes. Saves:
silent physics corruption.

## D2 · Keep the pinned reveal grammar, upgrade its curves
`[data-w2-reveal]`→`data-w2-in` is pinned by tests and watched by reveal
probes. Replacing the engine would break the contract for zero visible gain.
Decision: the grammar stays; the CSS transitions re-seat onto
`--life-spring-gentle` and the stagger math moves to `--life-stagger`
(70ms fixed → 48ms contract step). The engine gains only a MutationObserver
late-admission (async content joins the same once-seen-never-hidden queue) —
grammar and semantics unchanged.

## D3 · Ambient gating via a `data-life-on` attribute, not rAF loops
CSS keyframe loops cannot observe visibility. Decision: one small IO per
surface (hero art, product window, each illustration, auth panel, plates
patterns) toggles `data-life-on`; CSS starts/pauses loops on that attribute.
Base state of every loop = its finished, meaningful frame, so no-JS and RM
show the composition, never a void. No ambient rAF loops were added anywhere
(the contract engine's `ambientLoop` remains available for future JS-driven
scenes).

## D4 · Demo loops ride custom-property durations, not raw times
The motion-tokens gate bans raw `ms/s` in transition/animation declarations
and only whitelists canonical token files. Loop lengths (9s toast, 8s
lecture, 26/19/14s drift) live in custom-property definitions
(`--demo-loop`, `--drift-*`), which the gate audits at definition sites.
The result passes the gate without weakening it, and the loop band stays
inside the contract's 9–26s ambient rule.

## D5 · Fresh-eyes rounds ran as quantitative forensics, not vibes
Five review rounds. Round 1 flagged a "dark hero is light" defect that was a
capture-methodology artifact (the landing deliberately mounts no ThemeToggle —
test-pinned r162; dark keys on `html[data-theme=dark]`); re-capture with the
attribute measured ground RGB(20,17,38) = canon #141126. Round 3 caught a REAL
CLS defect (plates gallery cold-load 910→1200px reflow) — killed with
`inline-size: 100%` + `width/height` on the OG image, verified cold=settled.
Final gate: all dimensions ≥9 (the last 8.5 was a capture-start problem,
fixed by recording from first paint).

## D6 · The window-body bottom fade bottoms out at 45% alpha
Round 2 added a fade mask to stop orphan cut digits at the window frame edge.
Round 3 flagged the reading hazard (a row at scroll-end would half-vanish).
Decision: fade bottoms at `rgba(0,0,0,0.45)` over 22px — content dims, never
disappears (worst-case contrast ≈2.8:1), and the mask is documented as a
safety net: no current screen overflows the body (verified 5 tabs × 3
viewports), so nothing is ever faded in practice.

## D7 · Where the lane stopped on purpose
Pre-existing world-round layout that reviewers flagged (404 static
composition density, auth-390 bottom edge, hero fold band, form-card side,
«مرحبا بعودتك» without tanween — an owner ruling documented in source) is
NOT re-touched: it is either another lane's sheet or a scored-approved owner
decision. Each is recorded in GATE-NOTES/REQUESTS with the suggested owner.
