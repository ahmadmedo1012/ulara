# W10 — independent fresh-context review #1 (24 captures, reviewer never touched code)

Scores: student **8.5** · teacher **7.0** · admin **6.0** · institution **5.0** · quality/owner **invalid-capture** (the harness mapped QUALITY→TEACHER and OWNER→ADMIN fixture users, so those two "surfaces" were the denial toast over someone else's dashboard — a harness artifact; ROLE_USERS.QUALITY/.OWNER exist and the re-capture is the first resume item).

## North-star six lines per family
- **student**: first screen = today's live-now dark card with متابعة; ruler strip carries the semester; week strip reads the days; the work object is always the course, never the chrome. (weakest axis: the top-bar counter chip's lightning glyph reads game-adjacent — swap to the duotone family glyph).
- **teacher**: the work object is the correction queue; KPI row must quiet to support it (currently a 5-equal-box stats wall); one foreign teal chip to re-tint into the family.
- **admin**: the work object is the institution's live state (الطلاب 1,042 as the primary metric); dark desktop must hold full contrast (ghosted lower third + sticky-band heading slice are the fixes); the notice block gets its card in both themes.
- **quality**: its own work object = the audit/اعتماد desk (real surface — verified next session with the QUALITY fixture user).
- **owner**: its own work object = the institution portfolio (real surface — same re-capture).
- **institution**: Arabic-first everywhere (the NO INSTITUTION placeholder strip → «لا مؤسسة», fixed this commit); app bar present on light phone; section nav on a surface; sticky-band clearance in dark.

## Fix list adopted from review #1 (fixes landed or queued)
- LANDED: «NO INSTITUTION» → «لا مؤسسة» (kit.tsx, Arabic-first).
- QUEUED (next session, ranked): teacher queue-first recomposition · admin dark ghosting + sticky clearance (also institution dark) · teal chip re-tint · student counter glyph · re-capture quality/owner with correct fixture users → review #2 → ≥9 gate.
- The reviewer's "غير متاحه" typo: NOT present in the code — the shipped copy reads «غير متاحة» byte-correct (ProtectedRoute DENIED_ROLE_MESSAGE); the reviewer read the rendered toast of the wrong-user capture.
