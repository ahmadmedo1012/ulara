# NORTH-STAR — student family (r390 six lines, r395 producer lane)

Written BEFORE the r395 product-surface pass (light-path step 1). Covers every
`/student/**` route in `routes.ts` + the student-shared surfaces
(`/community`, `/training`, `/achievements`, `/settings`, `/competitions`
product side). Baseline shots land in
`docs/redesign/r390/EVIDENCE/student/before/`.

1. **User & task**: a university student on a phone between lectures
   (390×844 primary; 1440×900 the desk check) opens the workspace to know, in
   seconds: what is due next, what is today's schedule, where they stand in
   each course. Secondary: reach materials, results, messages and the exam
   runner in one tap from the rail.
2. **Protagonist & primary action**: the next-learning-action hero band is
   the protagonist (the r304 register: one resume-lecture arm + one training
   arm); the primary action is continuing that next lecture/material — one
   clear CTA, never competing buttons. Everything else demotes to rows and
   disclosures.
3. **Baseline & deviation**: a student workspace is expected to read
   dashboard → today → courses → week; we keep that skeleton. Deviation:
   exam/assignment surfaces stay silent and calm (no celebratory motion, no
   countdown pressure theatrics), and «المهامّ الدراسية / نقاط الإتقان»
   vocabulary is enforced — the gamification seat reads as academic mastery,
   not a game.
4. **Direction (one sentence)**: «مساحة الطالب» — a calm academic day on warm
   paper: ink numerals are the graphic, one amber signal marks what needs the
   student today, royal blue only for links and info.
5. **Type / colour / hero visual**: Baloo Bhaijaan 2 headings + Readex Pro
   body (Arabic letter-spacing 0, measure ≤75ch, line-height floor
   `max(dsLh, 1.35×fs)`); paper `#FBF6EC` family ground, indigo ink
   `#1E1A3C`, amber `#F29A1F` as the ONE signal, royal `#2540D9`/`#8AA0FF`
   for links/info only. Hero visual = the next-action band's own numerals and
   progress (no illustration); the mascot appears only in empty/error states.
   All values from tokens — no raw hex/spacing/radius.
6. **Motion & states**: rows settle once (200–300ms max), numerals count in
   on first paint; disclosures open with height/opacity; every effect has a
   `prefers-reduced-motion` equivalent. Every state styled and honest: first
   load skeletons without layout jump, real empties (em-dash, never a fake 0),
   error with retry, offline, disabled, selected, saving. Exam/assignment
   screens silent. No horizontal scroll at 280px; long Arabic names/emails
   wrap; numerals through the ONE formatter («٧٨٫٤٪» register).
