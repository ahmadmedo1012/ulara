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
