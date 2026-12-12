# Stage 2 — Product Experience (Subagent B)

Branch `wip/stage2-product-20261212` (from `3186e98c`). Role surfaces + mobile only;
no token-contract, landing, LIFE-engine, backend, workflow, or ceiling files touched.

## Method

- Dev server: Vite on port **5352** (`--strictPort`), hermetic mock transport
  (the repo's e2e fixture corpus — no production data read or written).
- Shots: `shots/before-*.webp` / `shots/after-*.webp` (1200px-wide WebP q82, size-gate lean) — 40 files:
  student dashboard, matrix, calendar, courses + teacher dashboard +
  quality dashboard/reports + admin settings (batch 2), at 1440 and 390,
  light and dark, full-page (scroll containers expanded for capture only;
  both passes use the identical harness). All shots WebP q82 @1200w.
- Temporary capture/probe specs were deleted before commit; shots remain.

## Changes (commit order)

1. `405b18a9` — student batch (dashboard + matrix + calendar)
2. `7a614dd2` — teacher dashboard
3. `75605601` — mobile student dashboard
4. this commit — shots + this note

### Student dashboard (`405b18a9`)

- Hero course name: Kufi display face at `--w-fs-h2`/600 rendered with smeared,
  colliding Arabic joins (Lead measurement). Now **Plex Sans Arabic 600 at
  `--w-fs-h3`, letter-spacing 0** (`app-student.css` §5).
- Page-head rhythm: the first section carried PageFrame gap (s6) + section
  margin (s6) = 64px dead air before «الفصل الدراسي»; first section now takes
  the frame gap only.
- Empty week-strip days: diagonal alarm hatch → calm `--w-paper-2` ground.
- Today rows: fixed 60px floor removed (content + 44px link carries the
  target), padding s3→s2 block.
- Course rows: progress bar given a fixed 190px instrument seat (124px in the
  two-column squeeze) instead of being crushed into the trailing cluster.
- Attendance ribbon: tick scale now fills the card (body flexes, ticks flex)
  instead of a 216px cluster stranded in a 1044px card.
- Grade bars: empty-band tracks recede (26%→12% ink mix), shorter on phones.
- KPI delta pills hug their text (`align-self: flex-start`) — kills the
  full-width blob seen on the calendar.
- Section titles (`.sg-title`, student world sheet): Plex 600 (same join
  evidence); KPI cells tightened one padding rung.

### Mastery matrix (`405b18a9`)

- **Duplicate legend retired**: the aria-hidden heat legend at the foot of
  each course block duplicated the page-top status key and the atlas key
  with contradictory words («قيد التقدّم»/«لم تبدأ»). Markup + its CSS removed;
  the top key is the one key. Every cell keeps its status word + %.
- Gaps rows denser (row-line block padding s4→s3, scoped to sheet sections).
- Heat cells: status meta sits directly under the concept name (s2 step),
  not anchored to the stretched cell bottom.
- Status key wraps on phones instead of clipping its last levels at 390px.
- Atlas bar segments get `flex-basis: 0%` so grow factors split the full
  track; atlas title down one rung (`--w-fs-h4`).

### Calendar (`405b18a9`)

- Mode tabs: shared `.tab` grammar stacked icon-over-label in a ~59×71px
  block (active tab read as a black slab). Now a segmented row —
  icon + word, 44px floor.
- Today cell: full `--w-amber-soft` ground + deep border (was an invisible
  7% outline wash).
- KPI delta pill fixed by the shared seat above (was a wrapped full-width blob).

### Teacher dashboard (`7a614dd2`)

- Section titles (`pf-section-title`): Plex Sans Arabic 600 (same evidence).
- Feed / grading-queue rows: one padding rung down, title line-height at the
  h4 rung (1.45 ≥ the 1.35×fs Arabic floor).
- Feed trailing icon-only action: real 44px target.
- KPI compaction rides the shared `.sg-kpi` seat from the student batch.

### Mobile student dashboard (`75605601`)

- Quick-action tiles: glyph seated in a 40px amber-soft well at the AA
  `accentInk` rung; labels xs/medium → sm/bold; tiles taller with vertical
  padding. Press feedback stays on the existing `PressableScale` (life.ts
  motion, untouched).
- Today-strip chips: world card radius + continuous curve (were the only
  squared cards on screen), 64px floor.

## Gates run (scoped, this branch)

| Gate | Result |
|---|---|
| `cd frontend && npm run typecheck` | clean |
| stylelint (touched sheets) | 0 errors (pre-existing warnings only) |
| `bash scripts/check-raw-css.sh --strict` | PASS |
| `bash scripts/check-colors.sh --strict` | PASS |
| `bash scripts/check-motion-tokens.sh` | PASS |
| `bash scripts/check-icons.sh` | PASS |
| vitest touched suites (Matrix links, Calendar ×2, Dashboard agenda/exams, Teacher queue/trend, R305 dashboard DS) | 73/73 |
| vitest `r325-indicators` | 17/17 |
| `cd apps/mobile && npm run typecheck` | clean |
| jest `student-dashboard-agenda` | 1 suite, 2/2 |
| `gate:css-coverage` | **environmental failure** — gate hardcodes `mkdir /home/z/ulara-lab` (EACCES in this sandbox), unrelated to this diff; re-run at integration |

Root `npm run build` was never run (needs a live `DATABASE_URL`).

## Residuals / notes for integration

- **Pixel baselines will drift** on student dashboard/matrix/calendar + teacher
  dashboard by design (typeface seat, density, hatch removal). Re-promote via
  the pixel workflow at integration; no test assertions were weakened.
- Teacher feed rows still read airy horizontally in mock capture — the
  trailing icon-only action is hard to see at the inline-end edge; the 44px
  target is in, but a text-bearing action (markup change) is a follow-up call
  for the teacher page owner.
- Atlas segmented bar fills its grid column; the track ground is near-page
  color, so the bar reads as three pills ending before the course name.
  A visible track ground would change the component's frozen recipe — left
  for the component owner.
- The momentum band still shows the attendance datum twice (KPI tile + ribbon
  instrument) — pre-existing intentional duplication (ribbon is a pinned
  instrument); only its internal fill was fixed here.
- Sidebar ink rail contrast/shape items are the Lead's shell zone — untouched.
- Peer messaging (`send_message`) returned `provider_unavailable` in this
  environment; coordination ran through the Lead's direct messages instead.
