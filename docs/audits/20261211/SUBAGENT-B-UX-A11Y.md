# Subagent B — Product UX, Accessibility & Interaction Engineering (round 2)

Date: 2026-12-11 · Branch: `agent/deepai/ux-accessibility-20261211` · Worktree: `deepai-ux-wt`

Scope: UX/a11y/keyboard audit of the web experience + up to 3 owned-file fixes + a
quality Playwright spec. Protected paths (AppShell/GlobalSearch/ScrollSpine/Topbar,
patterns/{PageHeader,Sheet,SplitView}, useOnboardingState, theme.ts, r359/r369/public-editorial
CSS, pinned unit tests) are **findings-only**.

---

## Section 1 — The real route matrix (measured, M1)

Measured from `frontend/src/App.tsx` + `frontend/src/lib/routes.ts`:

| measure | value |
|---|---|
| Literal `path="…"` Route entries in App.tsx | **53** |
| Dynamic `path={ROUTES.*}` Route entries in App.tsx | **106** |
| Total path-bearing `<Route>` elements | **159** |
| Layout/guard routes (no path: GuestRoute, CollegesLayout, ProtectedRoute wrappers, AppShell wrappers, InstitutionWorkspaceLayout, ParamRedirect carriers) | 19 |
| `<Route>` elements total | 178 |
| Named constants in `ROUTES` (routes.ts) | 113 |

The brief's "53 route entries" = the literal `path="…"` rows below. The 106 dynamic rows
(resolved through routes.ts) are enumerated per gate afterwards — together they are the
complete tree. Role gates wrap `<Route element={<ProtectedRoute allow={[…]} />}>` and mount
inside `<AppShell />` unless marked otherwise.

### 1.1 The 53 literal route entries — path → page → role gate

| # | path | page / behavior | role gate |
|---|---|---|---|
| 1 | `/auth/forgot-password` | ForgotPasswordPage | GUEST (GuestRoute; authed → role home) |
| 2 | `/auth/reset-password` | ResetPasswordPage | GUEST |
| 3 | `/register` | Navigate → `/auth/register` | public alias |
| 4 | `/universities` | Navigate → `/colleges` | public alias |
| 5 | `/features` | Navigate → `/capabilities` | public alias |
| 6 | `/__brand` | BrandPage (brand specimen) | public, dev/review evidence |
| 7 | `/__design` | DesignPage (component specimen) | public |
| 8 | `/__design/life` | LifeLabPage (LIFE contract test-bed) | public |
| 9 | `/__plates` | PlatesPage | public |
| 10 | `/student/courses/:offeringId` | CourseDetailPage | STUDENT |
| 11 | `/student/lectures/:lectureId` | LecturePlayerPage | STUDENT |
| 12 | `/student/exams` | Navigate → `/student/online-exams` | STUDENT |
| 13 | `/student/training` | Navigate → `/training` | STUDENT |
| 14 | `/student/training/:slug` | ParamRedirect → `/training/:slug` | STUDENT |
| 15 | `/student/training/:slug/lesson/:lessonId` | ParamRedirect → `/training/:slug/lesson/:lessonId` | STUDENT |
| 16 | `/student/achievements` | Navigate → `/achievements` | STUDENT |
| 17 | `/student/community` | Navigate → `/community` | STUDENT |
| 18 | `/student/colleges` | Navigate → `/colleges` | STUDENT |
| 19 | `/training/:slug` | TrainingTrackPage | STUDENT |
| 20 | `/training/:slug/lesson/:lessonId` | TrainingLessonPage | STUDENT |
| 21 | `/student/online-exams/:id` | ExamTakerPage | STUDENT |
| 22 | `/teacher/exams/:templateId` | ExamTemplateDetailPage | TEACHER |
| 23 | `/teacher/intelligence/:offeringId` | TeacherOfferingDetailPage | TEACHER |
| 24 | `/admin/permissions/:id` | AdminPermissionsPage | ADMIN |
| 25 | `/admin/analysis` | AdminAnalysisPage (bookmark-compat redirect to `/admin/reports?trend=table`) | ADMIN |
| 26 | `/owner/institutions/:slug` | OwnerInstitutionDetailPage | OWNER |
| 27 | `/institution/people/:id` | InstitutionPersonDetailPage | ADMIN, OWNER, QUALITY |
| 28 | `/institution/councils/:id` | InstitutionCouncilDetailPage | ADMIN, OWNER, QUALITY |
| 29 | `/institution/councils/:id/meetings/:meetingId` | InstitutionMeetingDetailPage | ADMIN, OWNER, QUALITY |
| 30 | `/institution/programs/:id` | InstitutionProgramDetailPage | ADMIN, OWNER, QUALITY |
| 31 | `/institution/facilities/:id` | InstitutionFacilityDetailPage | ADMIN, OWNER, QUALITY |
| 32 | `/institution/research/:id` | InstitutionResearchDetailPage | ADMIN, OWNER, QUALITY |
| 33 | `/colleges/leaderboard` | CollegesLeaderboardPage | PUBLIC (CollegesLayout: guest = PublicShell, authed = AppShell) |
| 34 | `/colleges/:id` | CollegeDetailPage | PUBLIC (same) |
| 35 | `/campus` | CampusLifePage | public, chrome-less, GuestReveal (authed reads same sheet) |
| 36 | `/legal/privacy` | PrivacyPage | public document sheet |
| 37 | `/legal/terms` | TermsPage | public document sheet |
| 38 | `/legal/cookies` | CookiesPage | public document sheet |
| 39 | `/legal/accessibility` | AccessibilityPage | public document sheet |
| 40 | `/legal/security` | SecurityPage | public document sheet |
| 41 | `/legal/data` | DataPage | public document sheet |
| 42 | `/about` | AboutPage | public |
| 43 | `/help` | HelpPage | public |
| 44 | `/contact` | ContactPage | public |
| 45 | `/app` | AppDownloadPage (backend `updateUrl`) | public |
| 46 | `/vision/:slug` | VisionDetailPage | ANY authed (ProtectedRoute, no allow) |
| 47 | `/document/:filename` | DocumentViewerPage | ANY authed |
| 48 | `/competitions/:id` | CompetitionDetailPage | ANY authed |
| 49 | `/404` | NotFoundPage | public |
| 50 | `/500` | Error500Page | public |
| 51 | `/403` | Error403Page | public |
| 52 | `/maintenance` | MaintenancePage (ships unlinked) | public |
| 53 | `*` | NotFoundPage (catch-all) | public |

### 1.2 The 106 dynamic `ROUTES.*` entries, grouped by gate (from routes.ts)

- **GUEST (GuestRoute)** — 2: `/auth` AuthPage · `/auth/register` RegisterPage.
- **ROOT `/`** — 1: `ROUTES.root` HomeRedirect (guest → LandingPage in GuestReveal; authed →
  `ROLE_HOME[role]`; multi-membership w/o context → `/auth`).
- **STUDENT+TEACHER** — 1: `ROUTES.studentLabs` LabsPage (documented widening, A6 P1 wave 22-a).
- **STUDENT** — 29: dashboard, calendar, courses, catalog, schedule (SchedulePage), results
  (ResultsPage), library, mooc, jobs, ai (AiAssistantPage), gamification, skills, alerts
  (AlertsPage), messages (StudentMessagesPage), ar (ArVrPage), social, downloads, university,
  live, payment, map (CampusMapPage), matrix, research (StudentResearchPage), profile,
  webinars, online-exams (OnlineExamsPage), community (CommunityPage), training
  (TrainingCatalogPage), achievements (AchievementsPage).
- **TEACHER** — 19: dashboard, schedule, attendance, grades, materials, research, students,
  performance, assignments, exams (ExamAuthoringPage), messages, ai, library, alerts,
  intelligence, profile, live, labs (TeacherLabsPage), community.
- **ADMIN** — 10: dashboard, students, teachers, community, faculties, courses, digital,
  reports, settings, alerts (shared AlertsPage).
- **QUALITY** — 10: dashboard, courses, professors, engagement, reports, curriculum,
  notifications (personal AlertsPage), alerts (QualityAlertsPage), exam-moderation
  (ExamModerationPage), community.
- **OWNER** — 13: dashboard, users, institutions, activity, content, system, education,
  realtime, ai, notifications (personal AlertsPage), alerts (OwnerAlertsPage), governance,
  feedback (FeedbackInboxPage).
- **INSTITUTION (ADMIN/OWNER/QUALITY, workspace layout)** — 16: root (Overview), organization,
  people, positions, appointmentDetail, access, councils, programs, programDetail, training,
  students, quality, licenses, facilities, research, audit.
- **PUBLIC (CollegesLayout)** — 1: `ROUTES.colleges` CollegesIndexPage.
- **PUBLIC (GuestReveal)** — 1: `ROUTES.capabilities` CapabilitiesPage.
- **ANY AUTHED** — 2: `ROUTES.vision` VisionGalleryPage · `ROUTES.settings` SettingsPage.
- Remaining ROUTES keys (`login`, `document`, `competitions`, `institutionPersonDetail` etc.)
  are referenced by nav/guards/pages rather than as a second `path=` mount here; every
  path-bearing entry above is the complete tree.

Sum: 53 literal + 106 dynamic = **159 path-bearing entries** (measured, matches the parse).
