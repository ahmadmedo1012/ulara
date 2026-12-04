# r390 MOTION-COVERAGE — per page family (oil-motion-effect `coverage.md` method)

For each family: which motion purposes run (feedback / origin / guidance / brand),
which pattern cards were consulted, what was retuned, and the `motion_check`
verdict. Instruments are the floor; keep/reject judgements are written down.

## home `/` (2026-12-04)

`motion_check.mjs --audit` (1440×900 + 390×844): `/tmp/r390-motion/home-desktop`,
`home-mobile`, re-run `/tmp/r390-motion/home-desktop-v2` after the retune.

| trigger | object | purpose | feel | pattern card | verdict |
|---|---|---|---|---|---|
| first load | hero words + stage + float cards | guidance (first screen) | rise + spring settle | patterns-entrance · 首屏编排 | retuned: entrance 1600ms → **520ms** (≤800ms budget); floats 400+640 → 200+320ms |
| scroll into band | band text (h2/lead/body) | — | direct show | (skill: content shows directly) | retuned: generic text fade-UP REMOVED (the template smell) |
| scroll into band | content cards (reward/source/role) | origin (reading order) | settle 320ms, 160ms steps | patterns-entrance · 内容卡入场 | kept — "sections enter by content" (owner scroll-narrative) |
| scroll into demo | count-ups, +N gains, goal-fill, jar/wallet pips | brand (the one product story) | data snap / float | patterns-data · 数字滚动 / progress fill; patterns-delight sparingly | KEPT with reason: state feedback of the live product demo = the landing's ONE recurring guided story, not entrance staging |
| FAQ `<details>` open | accordion | origin | expand 220–380ms | patterns-transition · 展开收起 | kept (250–400ms band; pressFeedback true) |
| hero CTA / nav | buttons, nav icons | feedback | press 0.97, hover ≤1.03 | patterns-feedback · 按下反馈 | retuned: `.nav-item:hover .nav-icon` 1.08 → 1.03 (big-hover clamp) |
| save/achievement ping | `ui-glyph-pop` | feedback | snap 320ms | patterns-feedback | retuned: 1.6s art rung → `--motion-duration-short` (feedback ≠ drawn-art reveal) |
| KPI chip value change | `ulara-kpi-delta` | feedback | soft pulse | patterns-delight (one-shot) | retuned: 0.4→1.25 → 0.7→1.1 (academic calm) |
| theme flip | whole shell | feedback | crossfade | patterns-transition | kept |
| marquee | track | ambient (one) | slow, pauses on hover | patterns-ambient (max one loop) | kept — the single ambient loop; pause CONTROL added for WCAG 2.2.2 (B0-1) |
| scroll-scrubbed band stage | `w369-stage-in` (animation-timeline) | guidance | scrubbed rise | patterns-scroll-story | kept — the swipe-driven story language |
| reduced-motion | everything above | — | instant resolve | check.md | VERIFIED clean (`motion_check` reduced: 0 moving) |

Remaining instrument notes (honest):
- `scroll-reveal-everywhere` still counts 13 scroll-triggered fades — ALL are the
  demo's data choreography (gains/fills/pips/roll-strip) + the 3 reward settles =
  the documented one guided story; generic content entrances are gone. Judgement
  recorded as **keep-with-reason** (instruments are the floor, not the verdict).
- `long-transition` warn on `input:-webkit-autofill` (9999s) = the deliberate
  autofill-flash suppression hack — **keep**.
- longFrames during animation: 130/89/211ms remain — the 211ms frame tracked in
  `LEDGER-lead.md` NEXT (scroll-perf cause trace).

## public-about / … / error-pages / auth — M3 (rows appended per family)
## teacher / student / admin / quality / owner / institution / shell / data-viz — A lane (`MOTION-COVERAGE-A.md`, folded at milestones)