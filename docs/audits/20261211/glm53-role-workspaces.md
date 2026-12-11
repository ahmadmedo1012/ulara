# GLM-5.3 · Role-workspaces round — 2026-12-11/12

The product and engineering overhaul of every authenticated academic and administrative
workspace: student, teacher, admin, quality, owner, institutional. Baseline
`4e0b4447` (`main`), branch `agent/glm53-role-workspaces-20261211`. Backend files were
not touched; shared foundations (landing, auth, shell chrome, design tokens, DataSheet)
were consumed as-is — the one shared file this round changed (the institutional dialog
kit) is role-workspace-owned (`components/institutional/**`).

## Method

1. The route registry (`lib/routes.ts` + `App.tsx`'s route table) enumerated every
   role screen — 27 student, 19 teacher, 10 admin, 10 quality, 13 owner and 20
   institutional routes were read at the source level, with their page components,
   styles and feature components.
2. Four deep parallel audits (student / teacher / admin+quality / owner+institutional)
   built the route→feature→test matrix and hunted the defect classes the round names:
   dead interactions, missing loading/empty/error states, API calls that do not match
   the real handler, pagination/filter/sort/search breaks, unconfirmed destructive
   actions, permission-gated visibility, a11y gaps, data honesty across surfaces.
3. **Every reported defect was re-verified in this clone against the actual backend
   handler before a fix was written** — several plausible-sounding reports from the
   audit phase were dropped or downgraded at that step (recorded under "not fixed").
4. Each fix landed with a regression belt that pins the wire shape, the rendered state
   or the gate behaviour — 30 new unit cases across 7 new test files.
5. Full verification at the end of every milestone: `tsc -b --noEmit` 0/0, the touched
   files' existing suites, and finally the whole frontend unit suite.

## What shipped (4 commits on the branch)

| commit | scope |
|---|---|
| `75aeca4d` | Student — six honesty seats (transcript auth, campus-map failure, library typo, MOOC/Jobs envelope honesty, resume-ruler aria, research-modal error option) |
| `b2d48724` | Teacher — invites card failure seat + revoke confirm gate, attendance session reset, live-picker copy, exam-authoring error branches, profile URL hint |
| `b4cc24e2` | Admin/Quality — the 29-capability matrix, institutional confirm gates + honest register filter, lifecycle-table sync, professors '—' KPIs, footer gate, routes constant, city placeholder, typo |
| `bdc1aef7` | Owner/Institutional — the dead training picker, research-outputs paging + project link, org-unit edit prefill + deep link, person optional-id wire, institution-scoped course picker, facility-scoped registers, the dialogs' busy lock |

## The confirmed defects — evidence and fixes

Each row was verified against the real handler cited; none is speculative.

### Student
- **S1 · the transcript fetch carried no Authorization header**
  (`LecturePlayerPage.tsx`): `transcriptUrl` is minted by `transcriptServingPathFor`
  and served behind `files.routes`'s `router.use(authMiddleware)` — Bearer-header-only
  auth (the pagehide flush in the same file and PdfViewer's `httpHeaders` already
  followed it). Every real teacher-uploaded transcript 401'd into a permanent
  error state whose retry could never succeed. Fixed; pinned by 2 cases asserting the
  header rides the request (and the logged-out shape stays honest).
- **S2 · the campus directory masked a failed load as «0 كليّات»**
  (`CampusMapPage.tsx`): `{facs.isError ? null : …}` dropped the whole section and the
  KPI band rendered solid zeros on a dead request — the family's own ruling #14
  (WebinarsPage) bans masked zeros. Now ErrorState + retry with '—' KPIs; pinned
  including the retry→recovery path.
- **S3 · «تطاقق» for «تطابق»** on the library research-hit chips (three seats,
  `LibraryPage.tsx`) — a U+0642/0628 transposition the same file spelled correctly
  elsewhere. Fixed; pinned.
- **S4 · the MOOC and Jobs boards read their loaded ≤50 slice as the whole catalog**
  (`useMoocs` dropped the envelope's `meta`; JobsPage kept it but never read it):
  the KPIs understated the boards and rows past the take were unreachable with zero
  disclosure — the exact r184 books defect class. `useMoocs` now returns the envelope;
  both pages read `meta.total` and disclose the take («تُعرض أول 2 من 7»); pinned both.
- **S5 · the resume ruler's aria lied in start-mode** (`DashboardPage.tsx`): a student
  who completed lectures 1–4 heard «المحاضرة الأولى لم تُشاهد بعد» while the hero
  visually named lecture 5 — the dishonesty `/me/resume`'s own backend comment bans.
  The not-started copy now names the lecture generically.
- **S6 · the research upload modal conflated a failed `/enrollments/me` with «no
  enrollments»** (`ResearchPage.tsx`): the compose-modal sibling names the error; the
  upload modal now does too (disabled status option). Pinned.

### Teacher
- **T1 · a failed `GET /invites` rendered «لا أكواد لهذا المقرّر بعد»**
  (`InvitesCard.tsx`) — a fabricated no-codes read on API-down, no retry. Now the
  family ErrorState + retry; pinned.
- **T2 · the invite revoke was a one-click undoless DELETE** with no gate, no pending
  lock (a double-click sent two DELETEs, the second a 404) and a failure that left
  the row byte-identical. It now rides the canonical `ConfirmDialog` (code named in
  the consequence sentence), locks the row verbs while pending, and surfaces failure
  as a named, retriable alert. Pinned by 4 cases (gate, cancel, failure retry, lock).
- **T3 · attendance marks leaked across offerings and dates**
  (`TeacherPages.tsx`): the backend's `@@unique([offeringId, date])` upsert replaces
  the whole session — marks picked in one course (or day) silently pre-decided students'
  status in another. Both the offering select and the date input reset the sheet now;
  pinned with a payload assertion on the save after the switch.
- **T4 · `". اختر مقرراً. "` live-picker placeholder** — a stray Latin period + padding
  that lands on the wrong side under RTL. Joined the sibling pickers' register.
- **T5/T6 · the exam template's faculties select and the question modal's categories
  select conflated dead requests with empty catalogs**
  (`ExamAuthorPages.tsx`): a blank select that submit-validation then blamed on the
  author (faculties), and a failed categories fetch that told the teacher to go ask
  the platform admin to add categories (categories). Both name the failure now (a
  disabled «تعذّر تحميل…» option + a reopen hint — reopening refetches).
- **T7 · the teacher-profile website field taught the wrong contract**
  (`TeacherProfilePage.tsx`): a bare domain answers 400 with a wire message the
  Arabic error mapper drops, leaving «تحقّق من اتصالك» on a validation error. The
  hint teaches the `isSanctionedMediaUrl` shape (https://…) up front.

### Admin / Quality
- **A1 · the capability matrix rendered 17 of the server's 29 capabilities**
  (`AdminGovernancePages.tsx` + `hooks/resources/permissions.ts`): the 12 r352
  institutional capabilities are real — ADMIN holds them by default, `/institution`
  gates every write on them, `POST /admin/users/:id/permissions` accepts them — but
  the only UserPermission editor could neither show nor grant them, and its KPI band
  counted the raw arrays while the matrix rendered a subset (band said 5, matrix
  showed 3). The union now mirrors the Prisma enum; the seventh domain
  «الهيكل المؤسسي والحوكمية» carries them with the workspace's own label vocabulary;
  pinned by a **source-contract belt that diffs the Prisma enum against both the union
  and CAP_LABEL** (future enum growth is a test failure until labelled) plus a UI pin.
- **A2 · the institutional students page's one-click statutory verbs**
  (`institutional/StudentsPage.tsx`): credential revoke (irreversible, audited) and
  the terminal/legal enrollment transitions fired per click. Both ride `InstConfirm`
  with named consequences; routine steps keep their one-click flow. Pinned by 5 cases
  incl. payload assertions.
- **A3 · the «general register» hardcoded `status='ACTIVE'`** — its status column
  could only ever show «نشط», and CANDIDATE/SUSPENDED/WITHDRAWN learners were
  invisible on the register built to list them. The register now lists every status
  by default and carries its own filter; the award/enroll pickers stay ACTIVE-only
  (the backend's `resolveLearner` 400s a non-ACTIVE learner there — offering them
  would be dead choices). Pinned.
- **A4 · the compliance lifecycle maps had drifted from the server table**
  (`institutional/QualityPage.tsx`): four accreditation verbs
  (PENDING→WITHDRAWN, CONDITIONAL→WITHDRAWN, RENEWED→RENEWED, EXPIRED→IN_REVIEW — the
  renewal path) and three self-assessment steps (DRAFT→ARCHIVED and the two send-backs)
  were unreachable from the workspace built to exercise them. Regenerated byte-equal
  from `lifecycle-rules.ts`.
- **A5 · fabricated zero averages on an empty professors roster**
  (`QualityPages.tsx`): «متوسط رضا الطلاب 0 من 5.0» for an institution with no
  teachers at all — the sector's own never-a-fake-zero law. Now '—'.
- **A6 · `/admin/students` rendered a «الصفحة 1 من 1» footer** on a one-page roster
  (`AdminExtraPages.tsx`) — every sibling gates on `totalPages > 1`. Aligned.
- **A7 · `ROUTES.adminPermissions` did not exist** — the file's own header declares
  one named constant per path; App.tsx and the teachers roster hand-rolled the
  literal. The constant exists and rides both seats.
- **A8 · the faculty-create city placeholder said «كلية العلوم»** (a faculty name) on
  a field that is part of the uniqueness key — in both the admin and owner consoles.
  It names a city now («طرابلس»).
- **A9 · «اختر مقرًّا»** — a missing-letter typo in the enrollment modal. Fixed.

### Owner / Institutional
- **O1 · the training-placement picker could never populate**
  (`institutional/TrainingPage.tsx`): three independent causes, all verified —
  `GET /admin/students?limit=100` is a 400 (the surface caps limit at 50) that the
  catch swallowed; it returned USER ids where `placementCreateSchema` resolves a
  StudentProfile/LearnerProfile id; and `requireRole(ADMIN, OWNER)` 403'd QUALITY
  members with PROGRAMS_MANAGE. «تدريب جديد» was a form that could never be submitted.
  The picker sources `/academic/learners` (the StudentsPage contract this file's own
  header already declared) and submits `learnerProfileId`; pinned with a wire-shape
  assertion (`studentProfileId` absent).
- **O2/O3 · the research-outputs register had dead pagination and a dead project
  link** (`institutional/ResearchPage.tsx`): the query hard-wired `page: 1` over a
  `onPage={() => undefined}` footer (page buttons that did nothing, rows 11+
  unreachable), and the «المشروع» select shipped `options: []` with `projectId` never
  sent (UI-created outputs could never be linked; the column read '—' for every one).
  Both fixed; pinned (page-2 reaches the query; the wire carries projectId).
- **O4 · the org-unit edit silently re-rooted units**
  (`institutional/OrganizationPage.tsx`): the edit dialog passed no `initialValues`,
  so an untouched parent select submitted `''` → `?? null` → `PATCH parentId: null`
  (the DTO's parentId is `.nullable()` — the server accepted it), moving the unit to
  top level. The dialog prefills now; `null` requires explicitly picking «بلا أصل».
  Pinned with a payload assertion (untouched submit keeps the parent).
- **O5 · the `?unit=` deep link never loaded the unit file** — `selectedId` stayed
  null while a separate `activeId` painted the highlight, so every detail query sat
  disabled. `selectedId` seeds from the param; pinned on the detail-query call.
- **O6 · person forms sent `primaryOrgUnitId: null`** where the DTO's `optionalId` is
  `.optional()` (not nullable) — a 400 with the generic «تحقّق من البيانات المُدخلة»
  on every person created without a unit. Undefined rides the wire now.
- **O7 · the plan-course picker offered other institutions' courses**
  (`institutional/ProgramDetailPage.tsx`): `GET /courses` only scopes when
  `institutionSlug` rides the request (verified in the handler); the picker sent none
  while its hint claimed «مقررات مؤسستك», and its failure fell into the same empty
  list as an empty catalog. Scoped + named failure.
- **O8 · the facility detail's registers read the institution-wide slice**
  (`institutional/FacilitiesPage.tsx`): work orders / safety incidents were fetched
  without the backend's `facilityId` filter (added to the client signatures) then
  client-filtered — older records for THIS facility silently vanished behind
  «لا أوامر صيانة مسجلة». The registers query the facility server-side.
- **O9 · the workspace dialogs had no busy lock** (`components/institutional/kit.tsx`):
  `InstFormDialog`/`InstConfirm` closed on Esc, backdrop and cancel while a mutation
  was in flight — the returned error landed on an unmounted dialog (invisible), and a
  "cancelled" confirm still landed after the DELETE left. All three paths gate on
  `!busy` now (the owner ConfirmDialog's own law, pinned for it by
  ConfirmDialog-esc-pending); pinned for the kit on both arms.

## Route → feature → test matrix (the audited surface)

Test names are `frontend/tests/**` files. "e2e" = Playwright specs (journey-level;
see the verification record for what ran in this clone). Belt counts are measured
from the suites this round executed.

| Role | Routes audited (source level) | Pages/files read in full | Unit belts covering the role |
|---|---|---|---|
| Student | dashboard, calendar, courses, courses/:id, lectures/:id, catalog, matrix, research, profile, messages, library, mooc, jobs, ai, gamification, skills, alerts, schedule, results, ar, social, downloads, university, live, payment, map, webinars, labs, online-exams, online-exams/:id, training×3, achievements, community | 22 page files + `components/student/**` + `components/messages\|pdf\|player/**` + 4 exam/community pages + the learning/training/exams/social hooks | 40+ files (DashboardPage-*, CalendarPage*, CoursesPage*, CourseDetailPage*, LecturePlayerPage*, LibraryPage*, JobsPage, MorePages-*, ResultsPage-*, TrainingPages suites, OnlineExamsPages, ExamModerationPage-*, r323-vtt, r305* pins) |
| Teacher | dashboard, schedule, attendance, grades, materials, research, students, performance, assignments, exams, exams/:id, messages, ai, library, alerts, intelligence, intelligence/:id, profile, live, labs, community | 8 page files + `components/teacher/**` + `components/curriculum\|ai/**` | TeacherPages*, TeacherDashboard-*, TeacherProfilePage, TeacherLivePage, ResearchReviewPage, ExamAuthorPages, r170b, CurriculumAuthoringPanel, curriculum-validation |
| Admin | dashboard, students, teachers, permissions/:id, community, faculties, courses, analysis, digital, reports, settings, alerts | 4 page files + TablePaginationFooter + BulkImportModal | AdminConsolePages, AdminGovernancePages, AdminStudents-enrollment, r305a8-admin*, r369-admin-digital* |
| Quality | dashboard, courses, professors, engagement, reports, curriculum, alerts, exam-moderation, notifications, community | QualityPages.tsx (all exports) + institutional QualityPage + exams moderation side | QualityDashboard, QualityPages-rosters, ExamModerationPage-*, r165a-* |
| Owner | dashboard, users, institutions, institutions/:slug, activity, content, system, education, realtime, ai, alerts, governance, feedback, notifications | 14 page files + `components/owner/**` + `hooks/useOwner.ts` | OwnerDashboard-*, OwnerUsersPage-*, OwnerInstitutionsPage, OwnerInstitutionDetailPage, OwnerRealtimePage, OwnerPages-6A10-pins, r164i/r165g/r167/r176e/r299/r360-f4 |
| Institutional | root + organization + people×2 + positions + appointments/:id + access + councils×2 + meetings + programs×2 + training + students + quality + licenses + facilities×2 + research×2 + audit | 18 page files + `components/institutional/**` + `lib/institutional/*` + `hooks/institutional/*` | r352-institutional-{api,modules,gating,labels}, OverviewPage/PeoplePage-behavior, r360-f4-backend-ui, route-titles-coverage |

Playwright journey coverage that exists for the lane (not re-run here — see the
verification record): student-dashboard, courses-journey, assignment-submit,
lecture-checkpoints, library-borrow, exam-attempt-flow, online-exams,
quality-moderation, admin-confirm, owner-user-role, owner-activity,
notifications, ai-assistant, global-search.

## Parallel-branch findings (reserved — documented, not duplicated)

- `origin/audit/eyes-20261211` (28 fixes, LEDGER at `audit/eyes-20261211/LEDGER.md`):
  the mobile-dock reservation, sidebar selected-row contrast, the student continue
  card and lecture-player ordinal contrast/metadata (SW-01/02/03/04), the
  institutional tab scroll-into-view (SW-07), the shared ConfirmDialog inset/focus
  (SW-08), the enrolled-course progress paint (SW-05), theme pickers, recovery copy,
  the same-name-faculties city fold, the MOB-* Expo-web items. **This lane preserved
  all of them**: the only file both branches touch is `LecturePlayerPage.tsx`, and the
  regions are disjoint (their fixes at the now-playing band ~:735; this round's at
  the transcript effect ~:410) — the branch will merge without conflict.
- `origin/agent/glm53-public-platform-20261211` (r415): the Arabic-layout keyboard
  chords, auth-side-panel aria, 429 keep-the-form, community/competitions fixes,
  DataSheet rowTo navigation, skeleton column parity, POP restore watcher. No
  overlap with any file this round changed.

## Verification record (all measured in this clone)

- `npm run typecheck` (frontend, `tsc -b --noEmit`): **0 errors** after every milestone.
- Full frontend unit suite: **291 files / 3366 tests, all passing**
  (310.6s; includes this round's **30 new cases in 7 new files**:
  r416-lecture-transcript-auth ×2, r416-student-honesty ×6,
  r416-teacher-invites ×5, r416-attendance-session-reset ×2,
  r416-capability-matrix ×4, r416-institutional-students-gates ×5,
  r416-institutional-workspace ×6).
- Existing suites over the touched files re-run per milestone and stayed green:
  student 115, teacher 164, admin/quality 120, institutional 63 (+ r352 pins 36).
- `npm run lint` (frontend + backend): **0 errors, 2 warnings** — both
  pre-existing in `landing/world/{Hero,WorldPublicHeader}.tsx`, files this lane never
  touched (verified: `git diff origin/main -- frontend/src/components/landing/` is
  empty).
- Playwright e2e: **not run in this clone** — STATE.md already documents that e2e
  cannot start here (two `playwright` copies in the tree); per the repo's verification
  boundaries, unrun cases are never reported as passed. The unit belts above pin the
  fixed behaviours; the e2e journeys for the touched flows exist
  (student-dashboard, courses-journey, lecture-checkpoints, admin-confirm,
  quality-moderation, owner-activity) and remain the merge-time check.
- Backend: untouched by this lane (`git diff origin/main --stat -- backend/` empty).

## Not fixed this round (with reasons)

**Backend integration requests** (for the backend lane — precise, verified, out of
this lane's files):
1. **The XP split-brain**: `StudentProfile.totalXp` has no writer — only reads
   (dashboard KPI, leaderboard ordering, colleges aggregates) plus seed/provisioning
   stamps; live points go exclusively to `PointsLedger` (training.routes.ts
   `awardPoints`). After a student's first lesson completion, `/training/me` grows
   while the dashboard's XP cell and rank delta stay frozen. Fix at the source:
   make `/me/dashboard`'s `kpi.totalXp` (and the leaderboard's ordering) read the
   live ledger, or update the column in `awardPoints`.
2. **Quality weekly-active extrapolation** (`learning.routes.ts:2342-2347`): days
   with real samples are scaled up (`min(totalStudents, round(sample × …))`) without
   setting `weeklyActiveEstimated` — the FE honesty cues key on that flag, so a
   3-sample day scaled to ~100 renders as measured. Flag the scaled days.
3. **The zero-attendance `|| 1` div-guard ships in the payload**
   (`learning.routes.ts:2314`): a fresh institution reports «معدل الحضور 0٪ · سجل
   واحد» with zero records.
4. **Presigned transcript URLs for native captions**: `transcriptUrl` serves behind
   Bearer auth, so a native `<track kind="captions">` can never carry it (no headers
   in the element). WCAG 1.2.2 needs either presigned URLs or a public captions seat;
   the FE player is ready to render the `<track>` the moment the URL is headerless.

**Frontend, deferred with reasons** (audited, verified, not in this round's scope
window): the remaining one-click destructive verbs in the institutional workspace
that are lower-stakes than the ones now gated (membership end, appointment cancel,
capability-grant revoke, person SUSPENDED/ENDED, license REVOKE, plan-course and
research-member removals) — the gate pattern and the InstConfirm busy lock they need
are shipped in this round (StudentsPage + kit), so each is a small follow-on; the
server-side council-meeting attendance pool (the first-25 alphabetical slice) needs
the memberships-join the page already holds — an hour's work, deferred only for
round length; the count-vs-shown asides (matrix gaps, pending submissions,
transcript cues) and the calendar week-title leap-year anchor are cosmetic-honesty
follow-ons; the matrix heatmap's non-link cells need a role decision (role="img" vs
keyboard-actionable) that belongs with the T4 matrix track; feedback-inbox and
AI-connection-check failure surfaces, the owner alerts meta.total unwrap and the
audit-log debounce are owner-lane polish; the institutional pickers' 100-person cap
needs a searchable select primitive (shared-foundation territory).

**Dropped at verification** (reported by the audit phase, not confirmed in this
clone): a suspected admin-digital KPI dishonesty (verified honest — `r369` pin);
the quality alerts' severity-pill counts (the uncapped `counts` ARE the honest
totals — only «الكل» read the sliced length; the fix belongs with the alerts cursor
walk, deferred); several "hardcoded" hits that turned out to be doc comments
describing REMOVED hardcoding.
