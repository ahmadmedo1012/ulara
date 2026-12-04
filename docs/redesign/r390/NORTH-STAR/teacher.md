# NORTH-STAR — teacher family (r390 six lines)

Written BEFORE the r390 teacher pass (light-path step 1). Screenshots of the
pre-pass state: `docs/redesign/r390/EVIDENCE/teacher/before/`.

1. **User & task**: a university professor on a laptop between classes (main
   viewport 1440×900; 390×844 is the corridor phone check) opens the workspace
   to know, in seconds: what needs grading, what is next today, who is at risk.
   Secondary: reach grading, attendance, exams and the lecture schedule in one
   tap.
2. **Protagonist & primary action**: the KPI band (طلاب / الحضور / متوسط
   الأداء / مراجعات) is the protagonist; the primary action is «طابور التصحيح»
   → open the queue of ungraded submissions (the one thing a teacher must do).
   Secondary actions (schedule, roster, exams) ride the sidebar/bottom-nav and
   demote to rows.
3. **Baseline & deviation**: a teacher dashboard is expected to be a work
   board: header one line, KPIs, today's schedule, the grading queue — we keep
   that. Deviation: the queue section is promoted ABOVE analytics (grading is
   the recurring duty; performance analytics is a disclosure that may stay
   closed) — justified by the teacher's actual day, not decoration.
4. **Direction (one sentence)**: «لوحة الأستاذ» — a calm academic work board on
   warm paper: ink numerals are the graphic, one amber signal marks what needs
   the teacher today, nothing else shouts.
5. **Type / colour / hero visual**: Baloo Bhaijaan 2 headings + Readex Pro body
   (Arabic measure ≤75ch, letter-spacing 0, line-height floor `max(dsLh,
   1.35×fs)`); paper `#FBF6EC` family ground, indigo ink `#1E1A3C`, amber
   `#F29A1F` only on the follow-up chip and «بانتظارك» rows; royal `#2540D9`
   only for info links. Hero visual = the KPI band itself (no illustration);
   mascot only if an empty state needs it. All colours from
   `tokens.css`/`ds-core.css` seats — no raw values.
6. **Motion & states**: the KPI numerals count in once on first paint (the
   sheet register), rows settle with one 200–300ms stagger max; disclosures
   open with height/opacity (not `all` transitions); every state styled: first
   load skeletons, honest empties («لا تقييمات» stays an em-dash, never a fake
   0), error with retry, offline. `prefers-reduced-motion` kills all of it.
   Exam/grading screens stay silent (no celebratory motion).