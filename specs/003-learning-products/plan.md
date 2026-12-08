# Plan — Lane 3 world-class rebuild

Architecture decision: **keep every existing class name, route, hook and test target**; rebuild the LOOK through (a) my own CSS sheets rewritten to the world contract and (b) my own components' markup (props/exports unchanged). This transforms the identity with zero behavioural risk and merges cleanly with lane 1's primitive restyle.

## Phases

### P0 — Foundations (done first, ≤45min)
- Contract file + import (done: commit 400d7dc).
- Census captures + CENSUS.md (done).
- Reference measurements + REFERENCE-NOTES.md (done).
- Spec Kit artifacts (this folder).
- GATE-NOTES.md + REQUESTS.md stubs.

### P1 — World layer + student kit (biggest visible impact)
- NEW `styles/student/world.css` — the lane-3 world foundation: page-frame backgrounds (continuous paper), section-bar language, card recipes, chip/chip-soft pills, tactile interactive recipes for my surfaces, state languages (skeleton/empty/error), progress anatomy (track paper-3 / fill amber|ink, pill radius), focus ring adoption. Imported from `student.css` tail.
- Rebuild `components/student/*` render output (same filenames/exports): SectionBar (calm title + rule + meta, no mono index brackets), RulerGauge → warm mastery ruler, CourseBar → pill progress, StatusChip → soft pill, WeekStrip → today = amber-soft (not ink block), EmptyCell → illustration-friendly warm empty (no hatch).
- Dashboard: hero resume card to world (ink panel? no — warm surface + amber CTA), momentum KPI band, today list.

### P2 — Learning surfaces
- Courses list/grid + course detail + section/lesson nav (fix stats rows, chips, progress unification, clipped rows).
- Lecture player page + player chrome (player.css): remove red frame, group keyboard chips, warm chrome.
- Library, document viewer (pdf.css), notes/annotations, assignments submit states, results/transcript, calendar, schedule (density fix).

### P3 — Exam runner + exams
- OnlineExamsPages + ExamTakerPage: calm runner (paper surface, timer pill, state words, no decoration), exam list states; ExamAuthorPages workspace restyle (teacher).

### P4 — Teacher surfaces
- teacher/ds-core.css rewrite to world; TeacherDashboard, schedule, attendance, grades workspace, materials, students list, performance, intelligence, profile, live, labs, research review.

### P5 — Community & communication
- Messages (inbox + compose), notifications.css, community feed, competitions, achievements (academic recognition), account/profile forms.

### P6 — Documents
- paper/ components + pdf.css print recipes: certificates, transcripts, schedules (A4/Letter, RTL, fonts, seals, B&W-safe, QR from real data).

### P7 — Convergence
- state-machine/break audits on stateful widgets; a11y sweep; 3× text/200% zoom/280–2560; light+dark+RTL full re-census; two fresh-eyes vision review rounds (≥9/10 per family); UX walk both roles; measurements (CLS/LCP/frames); GATE-NOTES/REQUESTS final; FINAL.md; PR.

## Risks & mitigations
- Cascade conflicts with page-chunk sheets → world.css loads last in student.css; page-chunk sheets rewritten in place where they fight.
- Old-look tests in my files → rewrite/delete (GATE-NOTES.md lists them).
- Lane-1 shell still old-looking → REQUESTS.md documents the sidebar defects; my pages must look complete even with the old shell.
