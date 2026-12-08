# Spec 012 — learning-living (lane 3, life round)

Constitution: the life brief (§4 contract files byte-for-byte, §5 doctrine — three
tiers, one physical language, restraint by context, Arabic typography sacred,
transform/opacity only, reduced-motion twins; owner rulings: Latin digits, no game
vocabulary, no stars/sparkle motifs, no invented data, academic calm Arabic-first).

## Goal
The learning surfaces (student/teacher/community/competitions/exams on the web) feel
alive, intelligent and professional: entrances that teach order, meters that draw to
REAL values, presses that answer with physics — and complete silence while someone
concentrates (exam, grading, reading).

## In scope (lane ownership)
`pages/{student,teacher,community,competitions,exams}/**`, `DocumentViewerPage`,
`components/{student,teacher,community,curriculum,account,messages,gamification,
feedback,player,pdf,paper,ai,campus}/**`, `styles/{student*,teacher*,player.css,
pdf.css,notifications.css,training.css,research.css}`, print documents,
`docs/life/lane3/**`, `specs/012-learning-living/**`.

## Out of scope
`backend/**`, `api/**`, Prisma, mobile app, gate files/generated artefacts, lane 1's
primitives' APIs, `frontend/public/**` brand assets. No new runtime dependencies.

## Success criteria
1. Contract files + engine live app-wide via the lane entry import; first consumers
   wired on the highest-traffic surfaces (dashboard, exam runner, inbox, player).
2. Every moved pixel rides G/S/L tokens or the sheet's own motion tokens; zero layout
   animation (the player's inlineSize fill is converted, not tolerated).
3. Reduced motion = complete static twin everywhere.
4. Behaviour suites stay green (dashboard, exams, messages, player, teacher).
5. Doctrine documentation per surface (LIFE.md) + census + reference notes + honest
   remaining list (FINAL.md) + one PR `life(3): …` (never merged by this lane).

## Clarifications (self-answered, per brief "no questions")
- Q: exam "question change slide" with no next/prev buttons? A: the runner is a
  scrolling paper — the directional-slide contract maps to the IO-tracked current dot +
  smooth scrollIntoView that already exist; we add press physics + rail easing and
  explicitly NO entrance choreography (restraint wins over literalism).
- Q: messages "bubbles"? A: the inbox is a paginated log, not a chat; the bubble
  contract maps to chronological row cascade + late-mounting row arrival.
- Q: masteries "shelves/rings/ladders"? A: the sheet already owns original academic
  instruments (RulerGauge, MasteryCells, CourseBar); this round gives them the draw
  law instead of adding new metaphors (no invention without a gap).
