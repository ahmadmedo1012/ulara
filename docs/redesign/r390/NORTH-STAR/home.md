# NORTH-STAR — home `/` (public persuasion surface)

Written before building, per `oil-ui/references/light-path.md` step 1. The sheet
is `frontend/src/components/landing/r369/*` + `frontend/src/styles/landing/r369.css`.

1. **User & task.** A prospective student (and secondarily a lecturer or an
   administrator) on a phone first — primary viewport 390×844, secondary
   1440×900 — asks one question in under 30 s: *is this a real university system
   my institution could run on?* The task is to answer it and then create an
   account.
2. **Protagonist & primary action.** Protagonist: the claim «جامعةٌ تعمل في نظام
   واحد», carried physically by the hand-built phone mock of the student's day.
   Primary action: «أنشئ حسابك الجامعي». Demoted on purpose: login (ghost
   button), the 30-second tour (text + play), section navigation (top bar),
   scroll cue (dot + label).
3. **Baseline & deviation.** Baseline kept: the numbered persuasion skeleton —
   nav → hero → marquee → 01..06 bands → roles → FAQ → CTA → footer — because a
   university platform is a credibility purchase, not a product launch. The one
   deviation: the hero keeps a two-column split, and it is allowed only because
   the second column is a *full-size product close-up* (the phone), not a
   shrunken page screenshot; at 390px the split collapses to a stacked order
   that puts the primary action above the fold. No other band uses a split.
4. **Direction.** «جِدّية هادئة» — warm paper, indigo ink, one amber signal; the
   first screen must read as a quiet institution that already works, never as a
   SaaS launch. Every graphic decision serves that sentence.
5. **Type, colour, hero visual.** Baloo Bhaijaan 2 at 800 for display, Readex Pro
   for body (`--font-display` / body tokens); ground = paper tokens, ink =
   `--text`, signal = `--gold` with `--gold-ink` on the emphasised word; the hero
   visual is an original coded phone UI (no stock, no generated image) with a
   hand-drawn amber underline SVG.
6. **Motion & states.** Entrance = staggered rise on token durations, full
   `prefers-reduced-motion` equivalent; the 24-point counter counts up once;
   fine-pointer drift ≤ 10px; states = guest hero, tour dialog open, mobile menu
   open, and the authenticated redirect (a signed-in visitor never sees this
   page).

## Measured evidence (r390, 2026-12-04)

| check | desktop 1440×900 | mobile 390×844 |
|---|---|---|
| `shoot.mjs` console errors | 0 | 0 |
| horizontal overflow | 0 | 0 |
| failed images | 0 | 0 |
| tight leading (multi-line body) | **0** (was 6) | **0** (was 6) |
| screenshots | `/tmp/shots-r390b/page-1440x900.png` | `/tmp/shots-r390c/page.png` |

Fixed in this pass: `.w369-lead`, the mobile hero lead override and
`.w369-step > span:last-child` used the display-rung `--lh-snug` (1.26) for
wrapped Arabic; a new additive token `--lh-read: 1.55` now carries them.
The hero's floating demo cards were moved from `-6%` to `-14%` inline-end so they
stop covering the phone's row content at 1440.
