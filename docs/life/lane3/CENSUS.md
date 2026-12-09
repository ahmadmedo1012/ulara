# LANE 3 — MOTION CENSUS (life round)

Scope: every student/teacher/community/competitions/exams route family on the web app
(`frontend/src/pages/{student,teacher,community,competitions,exams}`, `DocumentViewerPage`,
and the lane-owned component families). Method: read of every family's markup/CSS +
grep of `@keyframes`, `cubic-bezier`, `linear(`, `IntersectionObserver`, `transition`,
`animation` across `frontend/src` (2026-12, at base 3b0b4ac9).

## Baseline (before this round)

| Surface | Motion before | Verdict |
| --- | --- | --- |
| Student dashboard (`DashboardPage.tsx`) | KPI numerals count in (`CountIn`); fills transition on `--fill-scale`; pending→resolved reserved seats (r395); route fade (WorldRouteTransitions) | sections pop in as one block; meters print their value instantly |
| Courses / course detail | same primitives, no entrance, no shared-element into detail | list pops |
| Lecture player (`VideoPlayerChrome.tsx`) | chrome auto-hide transitions, `vpc-menu-in`, scrub slider, RTL keys | solid chrome — but played/buffered fills animated **layout inlineSize** (reflow per timeupdate) |
| Training pages | `CountIn` on stats; no entrance | static |
| Exam runner (`OnlineExamsPages.tsx`) | `oex-save-in` chip, `oex-grade-in`, IO-tracked current dot + smooth `scrollIntoView`, scaleX time rail (stepped 1/s), r387 scroll snap discipline | answer press = color-only; rail steps; otherwise correct and calm |
| Exam list / moderation | none | static (fine — work surfaces) |
| Messages inbox (student + teacher) | none (static rows; toast on errors) | list pops; new message appears without transition |
| Teacher dashboard / pages | chart.js Line; `vid-up-meter-fill` already scaleX | grading/authoring static |
| Community / competitions | none | static |
| Profile / account / settings | primitives' focus/press only | static |
| DocumentViewer / PDF | existing pdf annotation-jump press law | untouched (response tier by law) |
| Print documents | none (by law) | correct |

Engine status at base: `lib/life/{life,useLife}.ts` + `styles/tokens/life-contract.css`
shipped, **zero consumers** in the lane.

## After this round (commits b94df281 → c471cdb3 → d2714c11)

| Surface | Motion added | Spring/token | Trigger |
| --- | --- | --- | --- |
| Dashboard | section cascade (children variant), today-rows cascade (rows variant), meter variant on [01]; RulerGauge + CourseBar fill **draws to the real value once seen**; tick/week-head arrive after settle | `--life-spring-gentle` 570ms / `--life-spring-snappy` 375ms / `--life-stagger` 48ms (cap 480) | revealOnce (seen-once, in-view = at mount) |
| Courses / training | CourseBar draw (shared component, automatic) | gentle | revealOnce |
| Exam runner | choice + qmap-dot spring press; selected check **pop** (lively, the surface's ONE signal); time rail drains with gentle spring | snappy / lively / gentle | press / selection / 1s tick |
| Messages inbox | day headers fade, rows cascade chronologically; late-mounting rows (new message, next page) rise on insertion | snappy | revealOnce + insertion |
| Lecture player | played/buffered fills now **compositor scaleX** (was layout width); playback eases, scrub snaps, RM kills the ease | `--motion-duration-short` + standard ease (their tokens); scrub = none | timeupdate / scrubbing |
| Teacher upload | meter chunks settle with gentle spring | gentle | progress events |
| Community / competitions / grading / exam-builder | **unchanged** — documented remaining (docs/life/lane3/FINAL.md) | — | — |

Reduced motion: every path above collapses through the contract tokens (1ms +
`linear(0,1)`) and the existing global RM kill — a static sheet, never a broken one.
