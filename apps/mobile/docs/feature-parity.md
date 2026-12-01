# Ulara Mobile — Feature & API Parity Matrix

**App:** `apps/mobile` (Expo SDK 58 · RN 0.88.1 · expo-router · TypeScript strict)
**API:** `https://ulara.vercel.app/api/v1` — deployed `buildId 515fa16ebc14` (read by `contract-check` on 2026-12-01 12:40Z; it tracks `main`, which has moved since by the two r380 backend commits). Deploys are Vercel-automatic from `main` (deploy.yml) — `GET /api/v1/status` carries the live `buildId` to check against.
**Sources of truth:** `frontend/src/App.tsx` (113 web routes), `backend/src/app.ts` + `backend/src/http/routes/*` (real contract), `DESIGN.md` + `frontend/src/styles/tokens/tokens.css` (ds).

**Status legend:**
- ✅ implemented & wired to the real API
- 🧩 implemented, device-verification pending (works in bundle/export checks; no native device in sandbox)
- 🚫 unsupported by current backend/source (documented honestly)
- ⚠️ simulated by the existing product (disclosure preserved: «محاكاة»)
- 🔗 blocked by external configuration (documented precisely)

## 1. Common & public

| Feature (web route) | Native route | API | Status |
|---|---|---|---|
| Welcome/landing (`/`) | `app/index.tsx` | `GET /auth/me` (session) | ✅ |
| Login (`/auth`) | `app/auth/index.tsx` | `POST /auth/login` | ✅ cookie captured, persisted in SecureStore |
| Register 2-step (`/auth/register`) | `app/auth/register.tsx` | `POST /auth/register`, `GET /institutions`, `GET /faculties`, `GET /invites/:code/validate` | ✅ |
| Forgot password | `app/auth/forgot-password.tsx` | `POST /auth/forgot-password` (devInbox surfaced for @test.ly) | ✅ |
| Reset password | `app/auth/reset-password.tsx` | `POST /auth/reset-password` | ✅ |
| Institution selection (multi-membership) | `app/select-institution.tsx` | `POST /auth/select-institution` | ✅ |
| Settings (`/settings`) | `app/settings.tsx` | `PUT /me/theme`, `POST /auth/change-password`, `GET/PUT /me/notification-preferences` (r359 A4: per-category push toggles + weekly email digest, optimistic with rollback) | ✅ |
| Global search | `app/search.tsx` | `GET /search/global` | ✅ |
| Notifications inbox (per role) | `app/{student,teacher,admin,quality,owner}/alerts` + owner `(tabs)/notifications` | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` | ✅ (paths fixed by contract-check: mounted at `/api/v1`, not `/me/*`) |
| Messages (DMs) | `student/messages`, `teacher/messages` | `GET /messages`, `POST /messages`, `POST /messages/read-all` | ✅ |
| Document viewer (PDF) | `app/document/[filename].tsx` | `GET /files/papers/:f`, `GET /files/materials/:f` (Range, auth) | 🧩 pdf.js in WebView + authenticated cached download |
| Vision roadmap | `app/vision/*` | — (static concepts) | ✅ |
| Colleges public catalog | `app/colleges/*` | `GET /colleges`, `GET /colleges/leaderboard`, `GET /colleges/:id` | ✅ |
| Competitions | `app/competitions/*` | `GET /competitions`, `POST /competitions/:id/enter` | ✅ |
| Community | `app/community.tsx` | `GET/POST /posts`, `POST /posts/:id/react`, `GET /announcements/feed`, `GET /events`, `POST /events/:id/rsvp`, `GET/POST /study-rooms` | ✅ |
| Training tracks | `app/training/*` + `student/training` links | `GET /training/catalog`, `GET /training/tracks/:slug`, `POST /training/tracks/:slug/enroll`, `POST /training/lessons/:id/complete` | ✅ |
| Achievements | `app/achievements` | `GET /me/achievements`, `GET /training/me/badges`, `GET /training/me/certificates`, `GET /training/leaderboard` | ✅ |
| Legal pages (6) | `app/legal/[doc].tsx` | — | ✅ |
| About/Help/Contact | `app/about.tsx`, `app/help.tsx`, `app/contact.tsx` | — | ✅ |
| Platform environment (was "campus life") | `app/campus.tsx` | — | ✅ Phase Ω rework: the real-university documentary rail retired; the screen now shows the platform's own environment («لا حرمَ جامعيًّا — بيئة تُبنى من بياناتك») with labeled demo-workspace captures |
| Feedback loop («أبلغ عن مشكلة») | `/report` route from Profile/`/settings` (R331: FAB removed) | `POST /feedback` | ✅ (no screenshot/console tape on mobile — disclosed) |
| Theme sync (light/dark/system) | settings | `PUT /me/theme` | ✅ |
| Onboarding/milestones | welcome + role home | `POST /me/onboarding/complete` fired on first role-home | ✅ (4-frame tour & milestone scenes are web instruments, not ported) |
| Remote push notifications | no dedicated route — client lives in `src/lib/push.tsx`; preference toggles in `app/settings.tsx` | `POST/GET/DELETE /me/push-devices`, `GET/PUT /me/notification-preferences`; server fan-out via `expo-server-sdk` (delivery receipts + per-user category preferences + stale-device pruning since r359 A4, gated by `PUSH_ENABLED`, default off) | 🔗 LIVE delivery only: the backend routes and the client are fully wired — value-shown permission ask, token registration + rotation listener, badge discipline, safe deep links, settings toggles. The Expo project id is real since r379 (`c2576eda-ad39-456e-824d-168a8312b211`, project `@rh2011s-team/ulara`; `EXPO_PUBLIC_PUSH_PROJECT_ID` overrides it). What remains is owner configuration: the Android FCM v1 key (and APNs once the Apple account exists) uploaded to Expo, plus `PUSH_ENABLED=true` / `EXPO_ACCESS_TOKEN` in Vercel. See `docs/redesign/r380/evidence/push-owner-steps.md` |

## 2. Student

| Feature | Native route | API | Status |
|---|---|---|---|
| Dashboard | `(tabs)/dashboard` | `GET /me/dashboard`, `GET /me/resume`, `GET /me/gaps` | ✅ |
| My courses | `(tabs)/courses` | `GET /enrollments/me` | ✅ |
| Course detail | `courses/[offeringId]` | `GET /offerings/:id/full` | ✅ |
| Lecture player (interactive checkpoints) | `lectures/[lectureId]` | `GET /lectures/:id`, `POST /lectures/:id/watch` (95% rule, 10s cadence), `POST /lectures/:id/checkpoints/:cid/answer`, transcript VTT | ✅ expo-video; checkpoint pause/answer/resume; resume seek |
| Chapters + transcript panel | player | `GET /files/lectures/*.vtt` | ✅ search + click-to-seek |
| Mastery matrix | `matrix` | `GET /me/matrix` | ✅ recomposed for small screens |
| Knowledge gaps | dashboard + matrix | `GET /me/gaps` | ✅ |
| Catalog (read-only) | `catalog` | `GET /courses` | ✅ |
| Weekly schedule | `schedule` | `GET /enrollments/me` slots | ✅ |
| Calendar | `calendar` | `GET /me/dashboard` agenda | ✅ |
| Results | `results` | `GET /me/results` | ✅ |
| Online exams list | `online-exams` | `GET /exams/me` | ✅ |
| Exam taker (timer, autosave, auto-submit) | `online-exams/[templateId]` | `POST /exams/templates/:id/start`, `POST /exams/attempts/:id/answer`, `POST /exams/attempts/:id/submit`, `GET /exams/attempts/:id/review` | ✅ |
| Research submission (PDF) | `research` | `POST /files/papers` (raw, host-honest ceiling — 4 MiB against the vercel API / 20 MiB self-hosted, derived in `api/pdf.ts`; `%PDF-` magic), `POST /me/research`, `POST /research/:id/scan` | ✅ progress via FileSystem.uploadAsync |
| Research library + search | `library` | `GET /library/books`, `POST /library/loans`, `POST /library/loans/:id/return`, `GET /research/published`, `GET /research/search`, `GET /me/loans` | ✅ |
| Plagiarism/AI scan | research + document viewer | deterministic simulated percentages | ⚠️ «محاكاة» preserved (thresholds 15/25 · 25/40) |
| Training lessons + quiz | `training/[slug]/lesson/[lessonId]` | `POST /training/lessons/:id/complete {quizAnswer}` | ✅ |
| Gamification (XP/tiers) | `gamification` | `GET /leaderboard`, XP from profile | ✅ |
| Skills | `skills` | `GET /me/skills` | ✅ |
| Social posts | `social` | `GET/POST /posts`, react | ✅ |
| MOOCs | `mooc` | `GET /mooc` | ✅ |
| Jobs board | `jobs` | `GET /jobs`, `POST /jobs/:id/apply` | ✅ |
| Live sessions (Jitsi) | `live` | `GET /live/sessions`, `POST /live/sessions/:id/join` | ✅ join opens external browser (Jitsi embed is a browser surface — disclosed) |
| Webinars | `webinars` | `GET /live/sessions` (upcoming) | ✅ |
| Virtual labs index | `labs` | `GET /labs`, `POST /me/lab-sessions` | ⚠️ index real; experiment runner stays client-side script (web parity, disclosed) |
| Downloads/materials | `materials` | `GET /me/materials` | ✅ |
| University info | ~~`university`~~ (removed) | ~~`GET /university/facts`~~ | 🚫 r342 t13 — zu-sync retirement: route left the backend; `app/student/university` screen + Profile «عن الجامعة» link deleted |
| Campus map (by city) | `map` | `GET /faculties` | ✅ |
| Payment/fees | `payment` | — | 🚫 no fee entities in backend — honest «قيد التطوير» |
| AR/VR index | `ar` | `GET /ar-experiences` | ✅ index only (parity) |
| Assignments cross-list | `assignments` | `GET /offerings/:id/full` | ✅ submit flow |
| AI academic assistant | `(tabs)/ai` | `GET /ai/config`, `POST /ai/chat`, `GET /ai/conversations`, `POST /ai/feedback` | ✅ provider badge honest (`local` = template composer — disclosed) |
| Profile | `(tabs)/profile` | `GET /me/profile` | ✅ |

## 3. Teacher

| Feature | Native route | API | Status |
|---|---|---|---|
| Dashboard | `(tabs)/dashboard` | `GET /teacher/dashboard` | ✅ |
| Schedule | `(tabs)/schedule` | `GET /teacher/me/offerings` | ✅ |
| Students roster + risk | `(tabs)/students`, `students/[offeringId]` | `GET /teacher/offerings/:id/students`, `GET /teacher/risks` | ✅ |
| Attendance | `attendance` | `POST /teacher/offerings/:id/attendance` | ✅ |
| Grades upsert | `grades` | `POST /offerings/:id/grades` | ✅ |
| Materials (JSON + PDF file) | `materials` | `POST /offerings/:id/materials`, `POST /offerings/:id/materials/file?name=&type=PDF` (raw, the same host-honest ceiling) | ✅ |
| Assignments + submissions | `assignments` | `GET /teacher/me/assignments`, `GET /teacher/me/pending-submissions`, `POST /offerings/:id/assignments`, `POST /submissions/:id/grade` | ✅ |
| Exam authoring + question bank | `exams`, `exams/[templateId]` | `GET/POST /question-bank`, `GET /question-bank/categories`, `GET/POST /exams/templates`, `PATCH /exams/templates/:id`, `POST /exams/templates/:id/clone|publish`, `GET /exams/templates/:id/attempts`, `POST /exams/attempts/:id/grade` | ✅ |
| Lecture/chapter/checkpoint authoring | `curriculum` | `POST /offerings/:oid/lectures` + `/lectures/:lid/chapters`, `PATCH/DELETE /chapters/:id`, `/checkpoints/:id`, reorder | ✅ |
| Video upload (presign) | curriculum | `POST /files/uploads/presign`, `POST /files/uploads/complete` | 🧩 single PUT; multipart documented; requires S3-backed storage on prod |
| Research review (queue/annotate/grade/publish) | `research-review` | `GET /research/queue`, `POST /research/:id/grade`, `POST /research/:id/publish`, annotations CRUD | ✅ annotations as native panel + PDF viewer |
| Intelligence analytics | `(tabs)/intelligence` | `GET /teacher/offerings/:id/analytics`, `POST /teacher/offerings/:id/curriculum/suggest` | ⚠️ suggest = template simulation (disclosed) |
| Live sessions management | `live` | `POST /live/sessions`, `POST /live/sessions/:id/lifecycle` | ✅ |
| Teacher profile (CV) | `(tabs)/profile` | `GET/PATCH /me/teacher-profile` | ✅ |
| Labs preview | `labs` | `GET /labs` | ✅ |
| Messages / AI / library / alerts | mirrors student | same | ✅ |

## 4. Admin (إدارة المؤسسة)

*The role's canonical name (r352 §D7) — «المسجل العام» is a job
position, never the platform role.*

| Feature | Native route | API | Status |
|---|---|---|---|
| Dashboard | `(tabs)/dashboard` | `GET /admin/stats`, `GET /admin/papers` | ✅ |
| Faculties & departments | `(tabs)/faculties` | `GET /admin/faculties`, `POST /admin/faculties`, `POST /admin/departments` | ✅ |
| Students + enrollments | `(tabs)/students` | `GET /admin/users?role=STUDENT`, `GET /enrollments?studentId=`, `GET /enrollments/offerings`, `POST /enrollments`, `DELETE /enrollments/:id` | ✅ |
| Teachers + positions + verify | `(tabs)/teachers` | `POST /admin/teachers/:id/verify`, `POST /admin/teachers/:id/position`, `GET /admin/teachers/:id/suggestions` | ✅ |
| Courses CRUD + offerings | `courses` | `GET /admin/courses`, `POST /courses`, `PATCH /courses/:id`, `DELETE /courses/:id`, `POST /offerings` | ✅ |
| Permissions & scope | `permissions/[id]` | `GET/POST /admin/users/:id/permissions` (payload carries the full target user row — no separate `GET /admin/users/:id` exists), `POST /admin/users/:id/scope` | ✅ |
| Reports | `(tabs)/reports` | `GET /admin/reports` | ✅ |
| Digital metrics | `digital` | `GET /admin/digital`, `GET /health` | ✅ |
| Sync console | ~~`sync`~~ (removed) | ~~`GET /admin/sync`, `POST /admin/sync/trigger`~~ | 🚫 r342 t13 — zu-sync retirement: routes left the backend; `app/admin/sync` console screen + dashboard quick-action row deleted |
| Invites | `invites` | `GET/POST /invites`, `DELETE /invites/:id` | ✅ |
| Bulk import | `bulk-import` | `POST /users/bulk-import/preview`, `POST /users/bulk-import/commit` | ✅ r353-2 — CSV paste → server-planned preview (dupes + faculty/department resolution) → the honest commit: the VALID rows are created in one transaction, the invalid rows are SKIPPED and the count returns in the answer (never «all-or-nothing»). The preview is bound to the exact CSV + institution (editing either invalidates it), ONE explicit confirmation shows the exact counts, a TIMEOUT surfaces the ambiguous outcome, and temp passwords are one-time screen state delivered via the platform Share sheet. The row was a phantom claim before r353 (no route file existed) |
| Feedback inbox | `feedback` | `GET /feedback`, `PATCH /feedback/:id` | ✅ |
| Papers drill | dashboard | `GET /admin/papers` | ⚠️ plagiarism column labeled «محاكاة» |

## 5. Quality

| Feature | Native route | API | Status |
|---|---|---|---|
| Overview | `(tabs)/dashboard` | `GET /quality/overview` | ✅ |
| Course quality | `(tabs)/courses` | `GET /quality/courses` | ✅ paginated |
| Professors eval | `professors` | `GET /quality/professors` | ✅ paginated |
| Engagement | `(tabs)/engagement` | `GET /quality/engagement` | ✅ |
| Curriculum tree | `(tabs)/curriculum` | `GET /quality/curriculum` | ✅ |
| Reports | `(tabs)/reports` | `GET /quality/*` projections | ✅ |
| Operational alerts | `alerts` | `GET /quality/alerts` | ✅ |
| Exam moderation | `exam-moderation` | `GET /exams/moderation-queue`, `POST /exams/templates/:id/moderate`, `POST /question-bank/:id/moderate` | ✅ |

## 6. Owner

| Feature | Native route | API | Status |
|---|---|---|---|
| Dashboard | `(tabs)/dashboard` | `GET /owner/stats`, `GET /owner/alerts`, `GET /owner/activity` | ✅ |
| Users directory + role/status | `(tabs)/users` | `GET /owner/users`, `POST /owner/users/:id/role`, `PATCH /owner/users/:id/status` | ✅ |
| Institutions console | `institutions`, `institutions/[slug]` | `GET/POST /owner/institutions`, `PATCH /owner/institutions/:id`, `POST /owner/institutions/:id/administrators`, memberships revoke/restore | ✅ |
| Activity log | `activity` | `GET /owner/activity` | ✅ |
| Realtime | `(tabs)/realtime` | `GET /owner/realtime` (15s poll) | ✅ |
| Governance | `(tabs)/governance` | `GET /owner/governance`, `GET /owner/login-analytics` | ✅ |
| Education metrics | `education` | `GET /owner/education` | ✅ |
| AI metrics | `ai` | `GET /owner/ai-metrics` | ✅ provider badge honest |
| System + settings + flags | `system` | `GET /owner/system`, `GET/PUT /owner/settings`, `GET/PUT /owner/feature-flags` | ✅ |
| Alerts board | `alerts` | `GET /owner/alerts`, `POST /owner/alerts/:id/resolve` | ✅ |
| Feedback inbox | `feedback` | `GET /feedback`, `PATCH /feedback/:id` | ✅ |
| Personal inbox | `(tabs)/notifications` | `GET /notifications` | ✅ |

## 7. Institutional Operating Workspace (r353 — `/institution/**`)

*The institution's own statutory surface (web r352 parity). Reachable
for ADMIN / QUALITY / OWNER — the WEB route gate is the sanctioned
product reference (`frontend/src/App.tsx`:
`ProtectedRoute allow={['ADMIN','OWNER','QUALITY']}`); the API
contract's §0 «any active member» language describes the server's read
scoping, not a wider product gate — mobile matches the web gate
byte-for-byte. WRITE affordances gate on the server's effective
capability set (`GET /me/permissions`) via `useMyCapabilities`, never
role-name inference.*

**R353-2 (Phase 2) ground truth, per row:**
- **Scrolling:** every screen scrolls to its last element — list
  registers ride `DataList` (FlashList v2 native / FlatList web, the
  house ONE-scroller rule); detail pages ride `Screen scroll`; no
  `DataList` inside a `ScrollView`.
- **Pagination:** every register rides `usePagedList` + the `paged`
  transport (page 1, limit 20, meta-driven `totalPages`) — lists page
  past the first page and totals are the server's word
  (`meta.total`), never a fabricated `totalPages: 1`.
- **Wire types (the §8 audit):** every row type mirrors the REAL
  route projections (`fullNameAr` not an invented `displayName`,
  `membershipCount`/`meetingCount`, `conferredAt`, `entryDate`,
  `{ unit, ancestors }` for org-unit detail, the `{ person, … }`
  people aggregate, `minutes` as the route's ≤1-row ARRAY).
- **Institution isolation (§5):** keep-previous-data is guarded by
  `sameScopePlaceholder` — a membership switch shows the honest
  loading state, never the previous institution's rows; the access
  screen's user-search key is scope-scoped and the whole
  search/selection state resets on scope change; session boundaries
  (logout / different-account login) purge the query cache AND its
  persisted copy.
- **Kind rule (§7):** research hides by kind at the ROUTE level — a
  foreign-kind deep link renders the explanatory state and fires NO
  research reads (not merely a hidden nav row).

| Section | Native route | API | Status |
|---|---|---|---|
| Overview (masthead + section rail) | `institution` | `GET /institutions/me/profile` | ✅ kind/sector/ownership/status + capability-marked sections, scrolling page |
| No-context state (role allowed, zero memberships) | `institution` (layout gate) | — | ✅ honest «لم تُحدَّد مؤسسة» state directing to selection — never an eternal skeleton or empty-data copy |
| Organization tree | `institution/organization` | `GET /institutional/org-units/tree` | ✅ collapsible tree in ONE scrolling page, kind + status chips |
| People & staff | `institution/people`, `people/[id]` | `GET /institutional/people`, `GET /institutional/people/:id` | ✅ live search + full pagination + the real `{ person, appointments, unitCapabilityGrants }` aggregate |
| Positions & appointments | `institution/positions`, `appointments/[id]` | `GET /institutional/appointments`, `GET /institutional/appointments/:id` | ✅ status-filtered paged register + record (decisionNumber/acting/termMonths surfaced) |
| Access (capabilities & grants) | `institution/access` | `GET /me/permissions`, `GET /me/unit-capabilities`, `GET /admin/users/:id/unit-capabilities`, `POST /admin/users/:id/unit-capabilities`, `POST /admin/unit-capabilities/:grantId/revoke` | ✅ own effective set + grant/revoke management (UNIT_CAPABILITIES_ASSIGN-gated, scope-labeled, self-grant blocked, institution-scoped user search, reset-on-switch) |
| Councils & meetings | `institution/councils`, `councils/[id]`, `councils/[id]/meetings/[meetingId]` | `GET /governance/councils`, `GET /governance/councils/:id`, `GET /governance/councils/:id/meetings`, `GET /governance/meetings/:id` | ✅ memberships in the header + the meetings register as the page's own paged scroller; agenda/attendance/resolutions/minutes (the wire's minutes ARRAY read as minutes[0]) |
| Programs & versions | `institution/programs`, `programs/[id]` | `GET /academic/programs`, `GET /academic/programs/:id` | ✅ status-filtered paged register + version history |
| Training placements + evaluation | `institution/training` | `GET /academic/training-placements`, `PATCH /academic/training-placements/:id` | ✅ paged register + evaluation write (PROGRAMS_MANAGE-gated, score 0–100 validated) |
| Learners / enrollments / credentials | `institution/students` | `GET /academic/learners`, `GET /academic/program-enrollments`, `GET /academic/credentials` | ✅ three segmented registers, each its own paged DataList |
| Quality (self-assessment + accreditation) | `institution/quality` | `GET /compliance/self-assessments`, `GET /compliance/accreditations` | ✅ two segmented paged registers |
| Licenses / inspections / findings | `institution/licenses` | `GET /compliance/licenses`, `GET /compliance/inspections`, `GET /compliance/findings` | ✅ three segmented paged registers |
| Facilities / equipment / reservations / incidents | `institution/facilities`, `facilities/[id]` | `GET /operations/facilities`, `GET /operations/facilities/:id`, `GET /operations/equipment`, `GET /operations/reservations`, `GET /operations/work-orders`, `GET /operations/safety-incidents`, `POST /operations/reservations` | ✅ facility record (counts from the wire's `_count`) + equipment/reservations paged + work orders/incidents sections + the booking write (FACILITIES_MANAGE-gated; date+time compose in the device timezone, end>start validated, 409 overlap surfaced with the server's own words) |
| Institutional research | `institution/research`, `research/[id]` | `GET /research-projects`, `GET /research-projects/:id`, `GET /research-outputs` | ✅ paged register + detail with the team in the header and outputs as the page's own paged scroller (kind-gated at the ROUTE: foreign-kind deep links render the explanatory state and fire no reads) |

**Honest scope notes (Phase 2):**
- The heavy authoring CRUD (creating org units, people, appointments,
  councils, programs…) remains **web-first** — the mobile surface
  reads real data and carries the on-site writes the field needs
  (grant/revoke capabilities, training evaluation, facility booking).
  Creation flows on mobile are follow-up work — never dead buttons.
- Detail-page sub-registers (facility equipment/reservations, council
  appointments on the person record) are bounded per the web's own
  detail surfaces (`limit` 20–50) with the server's count honestly
  labeled when more rows exist; the main registers all paginate
  fully.
- Work orders and safety incidents ARE filterable by facility
  server-side now (r363 P6: `?facilityId=` on both list endpoints —
  the contract's filters are status/equipmentId/facilityId); the
  facility page's client-side filter note remains honest until the
  app passes the parameter (a UI follow-up, never a dead button).
- Device verification (real Android/iOS scroll physics, FlashList
  recycling, keyboard behavior) is **pending** — no emulator/device
  in this sandbox; jest + the render net cover rendering and the
  data/pagination/isolation contracts.

## 8. Cross-cutting integrations

| Concern | Implementation | Status |
|---|---|---|
| Auth transport | Bearer access (15min) + `ulara_refresh` cookie replayed manually (Set-Cookie captured natively; SameSite/Secure are browser-only constraints) | ✅ verified against live API |
| Token storage | SecureStore (access + refresh value); user JSON in AsyncStorage; never logged | ✅ |
| Session boundaries | logout / change-password / reset bump tokenVersion → clean sign-out honored | ✅ |
| Cache discipline | TanStack Query, institution-scoped keys (scope segment LAST), `sameScopePlaceholder` keep-previous-data guard, `queryClient.clear()` + persisted-cache removal at session boundaries (logout / different-account login) | ✅ pinned by the isolation suite (src/features/institutional/queries.test.tsx + src/auth/session-boundary.test.ts) |
| Pagination | `{data, meta}` offset pagination; keepPreviousData on page flips | ✅ |
| Offline | NetInfo banner; cached reads; writes blocked honestly | ✅ |
| RTL | forced RTL, logical props, mirrored back arrow | ✅ (Android first-ever launch applies from second start — native limitation, documented) |
| Deep links | web-path-mirroring routes + `ulara://` scheme; notification links honor safe in-app paths | ✅ |
| Performance | FlashList on long feeds, expo-image caching, lazy tabs | ✅ |

## 9. Deployment mismatch watch

The web surface + API deploy automatically to Vercel from `main` (deploy.yml, gated on its repository secrets — Deploy run evidence lands in the run summary). Endpoints added in source but not yet deployed return 404 until the next deploy; the client normalizes this honestly rather than fabricating data. At Ω+2.0 revalidation the deployed `buildId` was current with `main` (`74dd870`), and `scripts/contract-check.mjs` (253 routes, 0 drift) runs against backend source on every Mobile workflow run.
