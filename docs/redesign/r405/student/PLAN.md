# r405 — ember-student · the student product (scope: `student`)

Agent 3 of 4 · branch `feat/r405-student`. Mission: every student screen focused,
consistent, alive, with a clear next action and no machine-written copy.

## Baselines (captured)
- 76 screenshots (`~/ulara-evidence/r405/student/before/`): 26 routes × {1440, 390} light + dark on the flagged 15.
- `voice.json`: 2058 text nodes · em-dash 6.5% (target ≤ 5%) · banned 2 · question-headings 6 · smart-words 6 · exclamation 1.
- `click-audit.json`: dead 0 · small 19 · disabled-no-reason 4 · ghost 29 (≈26 are the shell's theme-toggle + player's vpc surface — my player seats to fix; shell seats are Agent 4's) · dup 0.

## Waves (each ends committed, pushed, audited)
**W1 — Home, calendar, notifications.** Dashboard: the "next up" hero reads as ONE action; deadlines list FLIP-reorders with clear urgency grammar; «انتظام الدراسة» ribbon states; quick-actions hierarchy; KPI band de-mudded (one primary metric, quiet deltas). Calendar: month/week/agenda views with clean event chips + add-event flow. Notifications: student-context rows. Copy rewrite throughout; skeletons shaped like content. Target: dashboard/calendar/alerts visual-delta ≥ 15%.
**W2 — Courses.** Catalog: search + animated filter chips + result counts; one card grammar (cover, title, instructor, progress); course detail: header, tabs, syllabus accordion, resources, next-lecture CTA; enrolment states; shared-element transition extended to lectures and assignments.
**W3 — Player, live, webinars, MOOC.** Player chrome (progress, chapters, speed, transcript panel, notes dock, completion moment with CompletionTick/CourseBar); live-join in one clear step; webinar/MOOC lists in the same card grammar; PiP affordance where supported. Fix the vpc ghost clicks (real buttons for surface/ttrack).
**W4 — Assessments.** Assignments: submit flow, status timeline, feedback view. Online exams: pre-exam checklist, focus mode, timer ring, question navigator with state colours, autosave indicator, confirm-submit with summary, result + review. Every irreversible action confirmed.
**W5 — Research, library, labs, training, jobs, AI.** Research cycle + PDF chrome (annotation toolbar, sources panel); library/labs lists; training tracks; jobs board; AI assistant page (message list, streaming states, citations, retry; plain UI copy); keyboard shortcuts.
**W6 — Community, messages, campus, profile, payment, mastery.** Threads, composer, empty states; campus map; profile sections; payment steps/receipts/errors; final craft on مصفوفة الإتقان and مسار الإتقان; 360/390/430 + dark + reduced-motion parity on the 20 most-used screens; ten weakest screens fixed.

## Voice targets
Zero banned phrases · em-dash ≤ 5% · no rhetorical-question headings · the 6 «ذكي» seats rewritten unless literal-AI.

## Click targets
small 19 → 0 in my lane · disabled-no-reason 4 → 0 · ghost clicks in my components → 0 (shell theme-toggle stays, justified).

## Decisions (owner does not answer questions)
- «قريبًا» disabled controls get a tooltip/inline reason (labs «قريباً», social «نشر» while empty).
- Filter chips become ≥ 44px touch targets via the chip grammar, keeping density.
- The landing and shell stay untouched (Agents 1/4).
