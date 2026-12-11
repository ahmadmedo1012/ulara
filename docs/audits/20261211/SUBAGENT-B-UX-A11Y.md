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

---

## Section 2 — Keyboard audit (measured, M2)

Method: hermetic Playwright probes against the real Vite-served SPA (`vite --port 5322
--strictPort`), mock transport + role seeding from `tests/e2e/fixtures/e2e.ts`. Probes ran
as a temporary spec (`tests/e2e/ux-audit-tmp.e2e.ts` + probe files, removed after the
audit); every number below is measured output, not copied.

### 2.1 Verified-good surfaces (probes passed)

| route | viewport / role | probe | measured result |
|---|---|---|---|
| `/auth` | 1280 dark guest | focusable census | 55 focusables; 2 flagged "unnamed" are the email/password inputs — false positive (labeled, `id=auth-email`, `getByLabel` matches 30 nodes) |
| `/auth` | 1280 dark guest | Tab order (12 stops) | تخطَّ إلى المحتوى → brand → nav links (القدرات/الكليات/الحرم/المسابقات) → theme group (فاتح/داكن/تلقائي, `aria-pressed`) → تسجيل الدخول → أنشئ حسابك → form — every control reached |
| `/auth` | 1280 dark guest | focus visibility | `outline: none` + 3px `box-shadow` ring (the token focus indicator) — visible ✓ |
| `/auth` | 1280 dark guest | primary CTA | `button[type=submit]` focusable ✓ |
| `/` | 1280 dark guest | Tab to CTA | skip link first → brand → nav anchors → تسجيل الدخول reachable within 8 stops ✓ |
| `/student/dashboard` | 390×844 STUDENT | bottom-nav 44px contract | 5 targets, each **78×69 px** (padding 8px) — comfortably ≥44×44 ✓ |
| `/student/dashboard` | 390×844 STUDENT | notification panel | bell click opens `.notification-panel`; focus moves INSIDE the panel (trap active); **Esc closes** and focus restores to the bell (`BUTTON:topbar-notif`) ✓ |
| `/student/dashboard` | 390×844 STUDENT | unnamed focusables | **0** ✓ |
| `/student/dashboard` | 390×844 STUDENT | skip link | present (1) ✓ |
| `/settings` | STUDENT | unnamed focusables | **0** ✓ |
| `/404` | STUDENT | unnamed focusables | **0** ✓ |

### 2.2 Findings

**F-1 · HIGH · `frontend/src/components/paper/PrintDocHost.tsx` (owned) — modal without
focus trap/Esc/initial focus.** The print-preview overlay declares
`role="dialog" aria-modal="true"` but: no focus moves into it on open, Tab walks the app
behind it, Esc does nothing, no focus restore on close. Violates WCAG 2.1.2 (No Keyboard
Trap) / 2.4.3 (Focus Order). Verified by source read + the overlay census: every other
portal overlay (Modal, Sheet, CommandPalette, Lightbox, NotificationDropdown) rides the
shared `useFocusTrap`; `PrintDocHost` is the only one that doesn't.
→ **Fixed in M3 (FIX-1).**

**F-2 · MEDIUM · `frontend/src/pages/AuthPage.tsx` (owned) — demo-accounts panel
disclosure has no dismissal or landmark semantics.** The «الحسابات التجريبية» panel opens
close to the form; the only close affordances are the small X button and the reopen chip.
No Esc dismissal, no `role="region"`/label — SR users cannot jump to or make sense of the
block, and keyboard users must Tab-hunt for the X. → **Fixed in M3 (FIX-2).**

**F-3 · FALSE POSITIVE (documented to save the next auditor time).** At 1280 the census
flags the mobile «فتح القائمة» button as a hidden focusable; measured at 390 it is a
legitimate visible 44px control (`display:flex`), and at desktop widths it is
`display:none` → not tabbable. No action.

**Deferred — protected paths (findings only, per task law):** GlobalSearch, the AppShell
sidebar drawer and the pattern primitives were not deep-probed this round (protected,
GLM-owned). Their known contract (Modal/Sheet/CommandPalette/Lightbox all use
`useFocusTrap`) verified by grep census; any Esc/trap drift there belongs to the shell
owner's round.

---

## Section 3 — Fixes shipped (M3)

- **FIX-1 (F-1)** `PrintDocHost.tsx`: wire the shared `useFocusTrap` (open-state ref on the
  host dialog, `closeOnEscape`, focus restore), `tabIndex={-1}` on the dialog surface for
  the view-only initial-focus policy; register the layer as overlay kind `print-doc` and
  add `print-doc` to `HISTORY_PARTICIPATING_KINDS` (a blocking layer now owns a history
  entry like its modal/sheet siblings — Back dismisses it). Visual output untouched.
- **FIX-2 (F-2)** `AuthPage.tsx`: the demo panel gains `role="region"` + `aria-label`;
  Esc anywhere inside the panel collapses it and restores focus to the reopen chip; the
  close button restores focus to the reopen chip too. No visual change (pixel baselines
  untouched).

Both pinned by the new vitest suite `frontend/tests/quality/ux/ux-fixes.test.tsx`.

## Section 4 — Quality Playwright spec (M4)

`frontend/tests/quality/ux/keyboard-journeys.quality.ts` (project `quality`, added
to `playwright.config.ts` — the brief's premise that the project already exists was
stale; it did not exist in this tree and was created additively). Asserts: keyboard
reaches the primary CTA on `/` and `/auth` with a visible focus indicator, zero unnamed
focusables on `/auth` + `/student/dashboard`, Escape dismisses any open panel.
