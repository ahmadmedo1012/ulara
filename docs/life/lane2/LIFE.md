# LIFE.md — lane 2 (public site + brand): every surface × the three tiers

Marker: **LIFE-LANE2-LIFE**. Format: surface → Response / Narrative / Ambient,
each with what moves, trigger, spring, and the reduced-motion twin. "Response
tier only" rows carry their because.

| Surface | Response | Narrative | Ambient (≤2 groups/viewport) |
|---|---|---|---|
| **Landing hero** | press recipes on both CTAs; primary CTA magnetic pull (fine pointers only, `pointerLife`), ring bloom on focus | word-kinetic headline (Intl.Segmenter words, 90ms base + `--life-stagger` 48ms, gentle spring, `both` fill); lede/trust/actions rise on the reveal engine; skip-arrow bobs **3× then rests** | art depth layers drift 19/14s on the mid+near phases, desynced, IO-gated `data-life-on`, pointer parallax ≤ `--life-parallax-near` (fine pointers) on ALL three layers; the far phase and the eyebrow-dot breathe are retired (r402) — the dot is a static amber mark. **One ambient group, two phases.** RM: finished composition, no drift, words visible |
| **Landing reveals (all sections)** | hover lifts on rows/cards (`--w-dur-fast`), tactile press everywhere | `[data-w2-reveal]`→`data-w2-in` grammar (pinned): rise `--life-rise` + fade, gentle spring, delay `× --life-stagger`; once-seen-never-hidden; late mounts admitted via MutationObserver | none below the hero — seams and ornaments stay static |
| **Product windows** | tab hand-off v2: shell holds, content blocks stagger in (snappy, 0–4×48ms); rows/cards hover lift; window body bottom fade bottoms at 45% alpha (dims, never vanishes) — **safety net**, content currently fits | term ring draws to the fixture value (stroke-dash, gentle, 160ms delay); course bar fills to 62%; current lecture "plays" (9s loop); pending grade counts up + lively stamp (one arrival moment); admin toast slides in, holds, exits (9s loop); KPI numbers count up once per view (fixture values, one formatter `arDigits/arPct`) | ONE loop per window; IO 60% + visibilitychange + RM gates (`data-life-on`) |
| **Journey** | step cards hover | aside ribbon draws once when seen (`pathLength` 100, shared-dur gentle) | none (draw is one-shot) |
| **Illustrations (16 mk-ill)** | empty-state scenes lean toward their CTA on hover/focus-within (direction-aware, snappy) | checks/questions draw once (`data-life='draw'`), success seal stamps lively once | 1–3 ambient parts per scene (breathe/sway/drift/rise/blink/dash), each ≤ 3px amplitude, IO-gated per scene (`Illustration` life gate), paused mid-loop acceptable |
| **Auth (login/forgot/reset)** | input ring blooms (snappy), labels wake (`:focus-within`), password toggle press physics, invalid field = ONE gentle nudge + rising messages, submit pending state visible | card arrives once (0.96→1, snappy) | side-panel art drifts in depth layers (mid+near phases; the far phase retired r402) — **the auth surface's ONE ambient group** (IO + tab + RM gated) |
| **Register** | step dots answer snappy; fields share auth response tier | keyed step panels slide directionally (`data-dir` forward/back, snappy; RTL reading-ahead edge) | none |
| **BrandPage** | replay button + magnetic demo CTA (fine pointers) | three springs RACE live via the WAAPI contract engine (`springTo`, auto-run on first view); logo `animated`/`live` draw (existing, ≤1.2s) | the exhibit's ambient ring holds its resting frame — blob/arc loops retired (r402); the springs still run live on the buttons |
| **/app** | download CTA press recipes | phone mockup plays the REAL student flow (dashboard → course fill → completion toast, 13s loop) in pure HTML/CSS; section bars renumbered 1..8 | ONE loop, IO + RM gated; RM = static dashboard frame |
| **/plates (living patterns)** | — (catalogue is observational) | ribbon draws once on gate; ground continuity sample | dot field cursor-reactive via ONE CSS mask (`--mx/--my`, zero per-dot JS); the divider arc draws once then holds (breathe retired r402) — 1 group |
| **/about /help /contact /campus /capabilities /vision /colleges** | p369 hover/press tiers (existing) | PageHead + sections/arm on the house `useReveal` (below-fold only, never first-screen) + `[data-w2-reveal]` seats via the PublicShell engine (late-mount safe) | none |
| **/legal \*** | **Response tier only, because** long-form reading: motion while reading body text is banned by doctrine; the sheet keeps hover/press affordances only | none | none |
| **404/403/500/maintenance** | buttons press/hover; scene art leans toward the way-home CTA on hover | shell arrives once (snappy) + scene children stagger (gentle, 6 steps) | scene's own mk-ill verbs only (IO-gated) |

## Doctrine compliance summary
- One physical language: every curve on these surfaces is `--life-spring-{gentle,snappy,lively}` or the world easings via vars; no new cubic-bezier, no bare `ease` keywords (motion-tokens gate PASS).
- Only transform/opacity/stroke-dash animate; the accordion `grid-template-rows` and the toast masks are the documented exceptions; zero layout-property animation (gate PASS).
- Ambient budget: ≤2 groups/viewport everywhere; every loop IO- or gate-controlled, tab-aware, RM-armed.
- Arabic: word-level only (Intl.Segmenter), no letter-spacing on Arabic, shaping intact (verified on filmstrips).
- Numbers: count-ups only from fixture-mirrored data, marked «بيانات تجريبية».
