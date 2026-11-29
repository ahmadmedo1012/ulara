# r374 — LEDGER (local agent · web learning polish)

Base: `origin/r369/new-identity` (no `heron-identity` on the remote → the new
identity was **not** promoted to main at session start).
Branch: `r374/web-learning-polish`. Ownership: `frontend/**`, web copy,
`docs/redesign/r374/**`, `DESIGN.md` (web). Mobile/backend/CI = the remote agent.

## Landed

- **S1-a · landing re-voice** — the 20-level «سلّم» (`بذرة … المعلّم`, one
  drawn badge per rung) became **مسار الإتقان**: four academic phases
  (التأسيس · التمكّن · التوسّع · الإتقان) × five stations (القراءة … التخرّج),
  drawn as one sober **progress ring** (`MasteryEmblem`, arc = position).
  The rewards-with-a-cost band became **الإنجازات والشهادات** — unlocked at a
  threshold, never bought; «سلسلة النشاط» + the flame became **انتظام
  الدراسة** + a calendar; the star jar became a **section index**; the tour
  beats stopped promising points/XP. Removed an invented rating from the
  quality demo screen (`رضا الطلّاب 4.2/5` → a report count).
- **S1-b · app vocabulary** — sidebar «النقاط والمستويات» → «مسار الإتقان»;
  the gamification page's ladder copy + aria labels re-keyed to stations;
  `TIER_LABEL` metal ranks (برونزي/فضي/ذهبي/بلاتيني) → phases; `RARITY_LABEL`
  collectible vocabulary (شائع/نادر/ملحمي/أسطوري) → achievement scope;
  `+N XP` → «+N نقطة تطوير». API fields untouched (display only).
- **S1-c · DESIGN.md** — a new r374 voice amendment at the top of the canon:
  warm academic, not playful game (units, naming map, one acknowledgement,
  progress rings not cartoon badges, illustration confined to empty/error
  states, no bounce on work screens, sound off by default and forbidden on
  exam/assignment screens, no invented ratings). Also corrected two doc
  drifts: the landing has **no mascot file** in the tree, and §5's band list
  now matches the code.
- **S1-d · tests re-pinned** — the five unit/e2e files that encoded the old
  wording (nav label, gamification maps, ladder section title, landing nav
  labels, mobile-menu click). 72 targeted tests green, `tsc -b` clean.

## NEXT

- S2 phone scroll (dvh/svh, pinned bands desktop-only, safe areas, overscroll).
- S3 numeral policy (one formatter, census over the capture corpus).
- S4 overlap/clipping audit at 7 widths × 2 themes × every public page.
- S5 pattern consolidation + `/__design` catalogue.

## S2 — phone scroll

- **Root cause found by measurement, not by eye**: the r369 headline runway
  (`min-block-size: 200svh` + a `position: sticky` one-viewport stage) was
  guarded only by `prefers-reduced-motion`, and a second rule *re-pinned it at
  170svh on ≤1023px*. On a 390px phone that held NINE bands of 1.7 screens
  each — the reader scrolled for two screens while the band stood still.
  Now: `(min-width: 900px) and (hover: hover) and (pointer: fine)` — desktop
  with a fine pointer only. The same guard went onto the `#stars` pinned scene
  and onto `PINNED_Q` in `index.tsx`, which mirrors that query for the counter.
  Measured: 390px document **26 245px → 16 969px**, every band stage
  `static`; 768px the same; 1440px keeps its pins (verified `sticky`), and no
  stepped scroll lands on a blank viewport at either width.
- **`100vh` → `100dvh`** for the sticky detail pane (`patterns.css`), so the
  last rows are not hidden behind mobile browser chrome.
- **Hero cue collision**, found by the overlap audit: «تابع الأقسام» was
  absolutely pinned to the hero's bottom edge and sat ON TOP of the art note
  at 320/360/390 in both themes. It is now in flow on the stacked layout
  (specificity has to beat the later base rule — noted in the sheet).
- **44px target**: the small button measured 43.99 at 768 (a sub-pixel flap at
  the audit's `< 44` boundary); the floor is now 46px.
- **Audit after:** `OVERLAP AUDIT: clean at every width, both themes —
  0 finding(s)` (7 widths × 2 themes).

Evidence: `evidence/s2-phone-before.webp` / `s2-phone-after.webp` (full page),
`s2-phone-scroll-*.webp` (the stepped fling frames), `s2-desktop-after.webp`.
Note: the full-page phone capture shows a blank tail — that is Chromium's
tile budget on a 34 000px image, not the page: the live probe reports all 12
sections with real heights and text and zero console errors.

Not done (logged): keyboard-open form layouts on the app pages were not
exercised on a real device this session; the sheet/menu body-lock path was
read (it uses the shared ref-counted lock) but not re-tested on hardware.

## S3 — numerals

- **The policy already existed and is now enforced by an instrument.**
  `utils/numbers.ts` is the one formatter (Latin digits, Western separators,
  `ar-LY-u-nu-latn`, `formatNum/formatInt/formatPct1/formatDate/formatTime`).
  r374 adds the two shapes that were missing, not a second module:
  · `formatPercent(fraction, digits=0)` — the UNIT bug behind «0.6٪»: takes a
    0..1 fraction, multiplies once, clamps 0..100, and refuses NaN/∞/null by
    returning `''` (a crash string can never reach the DOM through it);
  · `bidi(value)` — FSI/PDI around the numeral only, so «62٪» and «-3» keep
    their order inside RTL prose.
  Applied in the landing's mastery matrix (identical rendered output to
  before: the percent now comes from a fraction through the formatter).
- **Tests**: `tests/unit/numbers.test.ts` grew a `formatPercent` block
  (fraction→%, rounding, Latin digits, the Arabic sign AFTER the number,
  clamping, NaN/∞/null → '') and a `bidi` block (FSI/PDI only, no other
  isolates). 25 tests green, `tsc -b` clean.
- **Census instrument**: `docs/redesign/r374/census-numbers.mjs` walks every
  public page at 390 and 1440 and fails on crash strings, `-0`, mixed
  Arabic-Indic + Latin digits in one element, doubled percent signs, and a
  percent sign with no number. It reads each text node's PARENT element,
  because React renders `{n}٪` as two nodes (the first run's only "finding"
  was exactly that false positive — fixed in the instrument, not hidden).
  Result: `NUMERAL CENSUS: clean on every public page at 390 and 1440`.

Not done (logged): the authenticated role pages were not censused — they need
a live backend + account, and the backend/DB is the remote agent's zone this
round. `frontend/scripts/report-route-js.mjs` + this census are the ready
instruments for that run.
