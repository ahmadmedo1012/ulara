# r380 — authorization matrix (backend lane)

Measured by two instruments, both in `backend/`:

1. **Static derivation** — `backend/scripts/authz-matrix.mjs` parses every
   `router.<verb>` call and its guard layers (transport, declared
   `requireRole`/`requireCapability`, file-local capability helpers, handler
   ownership guards, caller-pinned queries). Consumed by
   `backend/tests/contract/r380-authz-inventory.test.ts` (5 pins).
2. **Behavior** — `backend/tests/contract/r380-authz-matrix.test.ts` boots the
   real Express app (`createApp()`), signs real access tokens, mocks only the
   Prisma boundary, and walks the five critical invariants (22 assertions).

Run:

```bash
cd backend
node scripts/authz-matrix.mjs            # markdown (this file's §3)
npx vitest run tests/contract/r380-authz-matrix.test.ts tests/contract/r380-authz-inventory.test.ts
```

Result at this commit: **22/22 behavior + 5/5 inventory pass**, `tsc --noEmit`
clean. No authorization defect was found in the five critical invariants; no
route guard was changed. The one deliberate non-read for QUALITY (pilot
feedback triage) is pinned as an explicit exception below.

## 1. The five invariants, as behavior

| # | invariant | proof (status from the real app) |
|---|---|---|
| 1 | **Student self-data only** | `GET /users/:id` another student → **403**, `user.findUnique` never called; self → **200**. `GET /offerings/:id/grades` builds `where { offeringId, studentId: caller }` for a student (asserted on the Prisma args); not enrolled → **403**, `grade.findMany` never called. |
| 2 | **Teacher own offerings only** | foreign offering grades → **403**; owning teacher → **200** with `where { offeringId }`. Grading a submission on a foreign offering → **403**, `$transaction`/`notification.create` never called; owning teacher → **200** through the transaction. A student grading → **403** before the submission read. |
| 3 | **Quality read-only** | `POST /offerings/:id/grades` with QUALITY → **403**. `GET /quality/overview`: STUDENT/TEACHER → **403**, QUALITY → **200** with `institutionId` asserted inside the aggregate `where`. Static: zero mutation routes under a `quality` path in any router. |
| 4 | **Institution-scoped** | contextless ADMIN on `GET /users` → **403 `INSTITUTION_CONTEXT_REQUIRED`**, list query never runs. ADMIN from inst B on inst A offering → **404** (read mode, no existence leak). ADMIN reading a user with no membership in their institution → **404** without reading the user row. Same-institution read → **200**. |
| 5 | **Owner/admin separation** | `GET /owner/stats`: ADMIN → **403**, OWNER → **200**; `owner.routes.ts` pins `router.use(requireRole(Role.OWNER))`. `GET /admin/students`: STUDENT **403**, QUALITY **403**, ADMIN **200** with the verified institution inside the `AND` scope, OWNER **200**. |

## 2. Deliberate exceptions (documented, not silent)

- **`PATCH /feedback/:id` admits QUALITY.** This is the pilot-feedback status
  triage (`open → triage → fixed|dismissed`), i.e. the r352 doctrine's
  “oversight + moderation” — not academic data. It is the **only** mutation
  route that admits QUALITY (pinned by name in the inventory test); every
  academic/quality-domain mutation refuses the role.
- **`/admin/*` mutations are capability-aware**, not uniformly role-gated:
  9 mutations live under `/admin*` at this commit; the inventory asserts each
  either lists ADMIN/OWNER or carries a capability/handler guard.

## 3. Full inventory (generated)

# r380 — Authorization matrix (generated from the router)

Routes: **389** in 45 files · mutations: **208**

| access class | routes |
|---|---:|
| `authenticated` | 144 |
| `capability` | 127 |
| `role:ADMIN\|OWNER\|TEACHER` | 38 |
| `role:OWNER` | 29 |
| `role:ADMIN\|OWNER` | 25 |
| `public` | 15 |
| `role:STUDENT` | 6 |
| `role:OWNER\|TEACHER` | 3 |
| `role:ADMIN\|OWNER\|QUALITY` | 2 |

## Full inventory

| file | method | path | auth | roles | capability | handler scope |
|---|---|---|---|---|---|---|
| admin-extras.routes.ts | GET | `/students` | bearer | ADMIN, OWNER | — | caller-pinned |
| admin-extras.routes.ts | GET | `/papers` | bearer | ADMIN, OWNER | — | caller-pinned |
| admin-extras.routes.ts | GET | `/digital` | bearer | ADMIN, OWNER | — | caller-pinned |
| ai.routes.ts | POST | `/chat` | bearer | — | — | caller-pinned |
| ai.routes.ts | POST | `/knowledge/reindex` | bearer | ADMIN, OWNER | — | caller-pinned |
| ai.routes.ts | POST | `/feedback` | bearer | — | — | caller-pinned |
| ai.routes.ts | GET | `/config` | bearer | — | — | — |
| ai.routes.ts | GET | `/status` | bearer | OWNER | — | — |
| ai.routes.ts | POST | `/status/check` | bearer | OWNER | — | — |
| ai.routes.ts | GET | `/conversations` | bearer | — | — | caller-pinned |
| ai.routes.ts | GET | `/conversations/:id` | bearer | — | — | caller-pinned |
| ai.routes.ts | GET | `/conversations/:id/messages` | bearer | — | — | caller-pinned |
| ai.routes.ts | DELETE | `/conversations/:id` | bearer | — | — | caller-pinned |
| auth.routes.ts | POST | `/register` | **public** | — | — | — |
| auth.routes.ts | POST | `/login` | **public** | — | — | — |
| auth.routes.ts | POST | `/select-institution` | bearer | — | — | caller-pinned |
| auth.routes.ts | POST | `/change-password` | bearer | — | — | caller-pinned |
| auth.routes.ts | POST | `/refresh` | **public** | — | — | — |
| auth.routes.ts | POST | `/logout` | **public** | — | — | caller-pinned |
| auth.routes.ts | POST | `/forgot-password` | **public** | — | — | — |
| auth.routes.ts | POST | `/reset-password` | **public** | — | — | — |
| auth.routes.ts | POST | `/verify-email` | **public** | — | — | — |
| auth.routes.ts | POST | `/resend-verification` | bearer | — | — | caller-pinned |
| auth.routes.ts | GET | `/me` | bearer | — | — | caller-pinned |
| auth.routes.ts | GET | `/sessions` | bearer | — | — | caller-pinned |
| auth.routes.ts | DELETE | `/sessions/:id` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/faculties` | bearer | — | — | — |
| catalog.routes.ts | GET | `/library/books` | bearer | — | — | — |
| catalog.routes.ts | POST | `/library/loans` | bearer | — | — | caller-pinned |
| catalog.routes.ts | POST | `/library/loans/:id/return` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/me/loans` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/mooc` | bearer | — | — | — |
| catalog.routes.ts | POST | `/mooc/:id/enroll` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/jobs` | bearer | — | — | caller-pinned |
| catalog.routes.ts | POST | `/jobs/:id/apply` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/posts` | bearer | — | — | caller-pinned |
| catalog.routes.ts | POST | `/posts` | bearer | — | — | caller-pinned |
| catalog.routes.ts | POST | `/posts/:id/react` | bearer | — | — | caller-pinned |
| catalog.routes.ts | DELETE | `/posts/:id/react` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/me/achievements` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/me/skills` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/me/certificates` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/leaderboard` | bearer | — | — | caller-pinned |
| catalog.routes.ts | GET | `/labs` | bearer | — | — | — |
| catalog.routes.ts | GET | `/ar-experiences` | bearer | — | — | — |
| catalog.routes.ts | GET | `/admin/stats` | bearer | ADMIN, OWNER | — | caller-pinned |
| catalog.routes.ts | GET | `/admin/faculties` | bearer | ADMIN, OWNER | — | caller-pinned |
| catalog.routes.ts | POST | `/admin/faculties` | bearer | ADMIN, OWNER | — | caller-pinned |
| catalog.routes.ts | POST | `/admin/departments` | bearer | ADMIN, OWNER | — | caller-pinned |
| catalog.routes.ts | GET | `/admin/reports` | bearer | ADMIN, OWNER | — | caller-pinned |
| catalog.routes.ts | GET | `/admin/courses` | bearer | ADMIN, OWNER | — | caller-pinned |
| client-error.routes.ts | POST | `/client-errors` | **public** | — | — | caller-pinned |
| client-error.routes.ts | GET | `/client-errors` | bearer | OWNER | — | — |
| client-error.routes.ts | PATCH | `/client-errors/:id/reviewed` | bearer | OWNER | — | — |
| colleges.routes.ts | GET | `/colleges` | **public** | — | — | — |
| colleges.routes.ts | GET | `/colleges/leaderboard` | **public** | — | — | — |
| colleges.routes.ts | GET | `/colleges/:id` | **public** | — | — | — |
| courses.routes.ts | GET | `/` | bearer | — | — | — |
| courses.routes.ts | GET | `/:id` | bearer | — (capability) | handler guard | caller-pinned |
| courses.routes.ts | POST | `/` | bearer | ADMIN, OWNER | — | caller-pinned |
| courses.routes.ts | PATCH | `/:id` | bearer | ADMIN, OWNER | — | caller-pinned |
| courses.routes.ts | DELETE | `/:id` | bearer | ADMIN, OWNER | — | caller-pinned |
| curriculum.routes.ts | POST | `/offerings/:offeringId/lectures` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | PATCH | `/lectures/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | POST | `/offerings/:offeringId/lectures/reorder` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | DELETE | `/lectures/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | POST | `/lectures/:lectureId/chapters` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | PATCH | `/chapters/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | POST | `/lectures/:lectureId/chapters/reorder` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | DELETE | `/chapters/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | POST | `/lectures/:lectureId/checkpoints` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | PATCH | `/checkpoints/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | DELETE | `/checkpoints/:id` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | POST | `/lectures/:id/transcript/generate` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| curriculum.routes.ts | GET | `/lectures/:id/transcript/status` | bearer | ADMIN, OWNER, TEACHER | — | — |
| curriculum.routes.ts | PUT | `/lectures/:id/transcript` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| enrollments.routes.ts | GET | `/me` | bearer | — | — | caller-pinned |
| enrollments.routes.ts | GET | `/` | bearer | ADMIN, OWNER | — | caller-pinned |
| enrollments.routes.ts | GET | `/offerings` | bearer | ADMIN, OWNER | — | caller-pinned |
| enrollments.routes.ts | POST | `/` | bearer | ADMIN, OWNER | — | caller-pinned |
| enrollments.routes.ts | DELETE | `/:id` | bearer | ADMIN, OWNER | — | caller-pinned |
| exams.routes.ts | GET | `/question-bank` | bearer | — | — | — |
| exams.routes.ts | GET | `/question-bank/categories` | bearer | — | — | — |
| exams.routes.ts | POST | `/question-bank` | bearer | — (capability) | EXAMS_AUTHOR | caller-pinned |
| exams.routes.ts | POST | `/question-bank/:id/moderate` | bearer | — (capability) | EXAMS_MODERATE | caller-pinned |
| exams.routes.ts | POST | `/exams/templates` | bearer | — (capability) | EXAMS_AUTHOR | caller-pinned |
| exams.routes.ts | GET | `/exams/templates` | bearer | — | — | caller-pinned |
| exams.routes.ts | GET | `/exams/templates/:id` | bearer | — (capability) | handler guard | caller-pinned |
| exams.routes.ts | POST | `/exams/templates/:id/moderate` | bearer | — (capability) | EXAMS_MODERATE | caller-pinned |
| exams.routes.ts | POST | `/exams/templates/:id/publish` | bearer | — (capability) | EXAMS_AUTHOR | caller-pinned |
| exams.routes.ts | PATCH | `/exams/templates/:id` | bearer | — (capability) | EXAMS_AUTHOR | caller-pinned |
| exams.routes.ts | POST | `/exams/templates/:id/clone` | bearer | — (capability) | EXAMS_AUTHOR | caller-pinned |
| exams.routes.ts | GET | `/exams/me` | bearer | — (capability) | handler guard | caller-pinned |
| exams.routes.ts | POST | `/exams/templates/:id/start` | bearer | STUDENT | handler guard | caller-pinned |
| exams.routes.ts | POST | `/exams/attempts/:id/answer` | bearer | STUDENT | — | caller-pinned |
| exams.routes.ts | POST | `/exams/attempts/:id/submit` | bearer | STUDENT | — | caller-pinned |
| exams.routes.ts | GET | `/exams/attempts/:id/review` | bearer | STUDENT | — | caller-pinned |
| exams.routes.ts | GET | `/exams/templates/:id/attempts` | bearer | — (capability) | handler guard | caller-pinned |
| exams.routes.ts | POST | `/exams/attempts/:attemptId/grade` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| exams.routes.ts | GET | `/exams/moderation-queue` | bearer | — (capability) | EXAMS_MODERATE | — |
| feedback.routes.ts | POST | `/feedback` | bearer | — | — | caller-pinned |
| feedback.routes.ts | GET | `/feedback` | bearer | ADMIN, OWNER, QUALITY | — | caller-pinned |
| feedback.routes.ts | PATCH | `/feedback/:id` | bearer | ADMIN, OWNER, QUALITY | — | caller-pinned |
| files.routes.ts | POST | `/papers` | bearer | STUDENT | — | caller-pinned |
| files.routes.ts | GET | `/papers/:filename` | bearer | — | — | caller-pinned |
| files.routes.ts | GET | `/materials/:filename` | bearer | — | — | caller-pinned |
| files.routes.ts | POST | `/uploads/presign` | bearer | ADMIN, OWNER, TEACHER | — | — |
| files.routes.ts | POST | `/uploads/complete` | bearer | ADMIN, OWNER, TEACHER | — | — |
| files.routes.ts | GET | `/lectures/:filename` | bearer | — (capability) | handler guard | caller-pinned |
| institution.routes.ts | GET | `/institutions` | bearer | OWNER | — | — |
| institution.routes.ts | GET | `/owner/institutions` | bearer | OWNER | — | — |
| institution.routes.ts | POST | `/owner/institutions` | bearer | OWNER | — | caller-pinned |
| institution.routes.ts | PATCH | `/owner/institutions/:id` | bearer | OWNER | — | caller-pinned |
| institution.routes.ts | POST | `/owner/institutions/:id/administrators` | bearer | OWNER | — | caller-pinned |
| institution.routes.ts | POST | `/owner/institutions/:id/memberships/:membershipId/revoke` | bearer | OWNER | — | — |
| institution.routes.ts | POST | `/owner/institutions/:id/memberships/:membershipId/restore` | bearer | OWNER | — | — |
| invite.routes.ts | POST | `/invites` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| invite.routes.ts | GET | `/invites` | bearer | — | — | caller-pinned |
| invite.routes.ts | DELETE | `/invites/:id` | bearer | — | — | caller-pinned |
| invite.routes.ts | GET | `/invites/:code/validate` | **public** | — | — | — |
| invite.routes.ts | POST | `/invites/redeem` | bearer | — | — | caller-pinned |
| jobs.routes.ts | GET | `/daily` | service-token | — | — | — |
| jobs.routes.ts | POST | `/test-accounts` | service-token | — | — | — |
| learning.routes.ts | GET | `/offerings/:id/full` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | GET | `/offerings/:id/lectures` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | GET | `/lectures/:id` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | POST | `/lectures/:id/watch` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | POST | `/lectures/:lid/checkpoints/:cid/answer` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | GET | `/me/profile` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/me/resume` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/me/matrix` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/me/gaps` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/me/research` | bearer | — | — | caller-pinned |
| learning.routes.ts | POST | `/me/research` | bearer | — | — | caller-pinned |
| learning.routes.ts | POST | `/research/:id/scan` | bearer | — (capability) | handler guard | caller-pinned |
| learning.routes.ts | POST | `/research/:id/grade` | bearer | — (capability) | RESEARCH_GRADE_ANY, RESEARCH_GRADE_OWN | caller-pinned |
| learning.routes.ts | GET | `/research/queue` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| learning.routes.ts | POST | `/research/:id/publish` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| learning.routes.ts | GET | `/research/published` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/research/search` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/research/:id/annotations` | bearer | — | — | caller-pinned |
| learning.routes.ts | POST | `/research/:id/annotations` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| learning.routes.ts | DELETE | `/research/annotations/:id` | bearer | — | — | caller-pinned |
| learning.routes.ts | GET | `/quality/alerts` | bearer | — (capability) | QUALITY_VIEW | — |
| learning.routes.ts | GET | `/quality/overview` | bearer | — (capability) | QUALITY_VIEW | — |
| learning.routes.ts | GET | `/quality/courses` | bearer | — (capability) | QUALITY_VIEW | — |
| learning.routes.ts | GET | `/quality/professors` | bearer | — (capability) | QUALITY_VIEW | — |
| learning.routes.ts | GET | `/quality/engagement` | bearer | — (capability) | QUALITY_VIEW | — |
| learning.routes.ts | GET | `/quality/curriculum` | bearer | — (capability) | QUALITY_VIEW | — |
| live.routes.ts | GET | `/live/sessions` | bearer | — | — | caller-pinned |
| live.routes.ts | POST | `/live/sessions` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| live.routes.ts | POST | `/live/sessions/:id/lifecycle` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| live.routes.ts | POST | `/live/sessions/:id/join` | bearer | — (capability) | handler guard | caller-pinned |
| me.routes.ts | GET | `/notifications` | bearer | — | — | caller-pinned |
| me.routes.ts | PATCH | `/notifications/:id/read` | bearer | — | — | caller-pinned |
| me.routes.ts | POST | `/notifications/read-all` | bearer | — | — | caller-pinned |
| me.routes.ts | GET | `/messages` | bearer | — | — | caller-pinned |
| me.routes.ts | POST | `/messages` | bearer | — | — | caller-pinned |
| me.routes.ts | PATCH | `/messages/:id/read` | bearer | — | — | caller-pinned |
| me.routes.ts | POST | `/messages/read-all` | bearer | — | — | caller-pinned |
| offerings.routes.ts | GET | `/` | bearer | — | — | caller-pinned |
| offerings.routes.ts | GET | `/:id` | bearer | — (capability) | handler guard | caller-pinned |
| offerings.routes.ts | POST | `/` | bearer | ADMIN, OWNER | — | caller-pinned |
| offerings.routes.ts | GET | `/:id/materials` | bearer | — (capability) | handler guard | caller-pinned |
| offerings.routes.ts | POST | `/:id/materials` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| offerings.routes.ts | POST | `/:id/materials/file` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| offerings.routes.ts | GET | `/:id/assignments` | bearer | — (capability) | handler guard | caller-pinned |
| offerings.routes.ts | POST | `/:id/assignments` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| offerings.routes.ts | GET | `/:id/grades` | bearer | — (capability) | handler guard | caller-pinned |
| offerings.routes.ts | POST | `/:id/grades` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| offerings.routes.ts | GET | `/:id/attendance` | bearer | — (capability) | handler guard | caller-pinned |
| owner.routes.ts | GET | `/stats` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/users` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/activity` | bearer | OWNER | — | — |
| owner.routes.ts | POST | `/users/:id/role` | bearer | OWNER | — | caller-pinned |
| owner.routes.ts | PATCH | `/users/:id/status` | bearer | OWNER | — | caller-pinned |
| owner.routes.ts | GET | `/education` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/system` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/realtime` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/ai-metrics` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/alerts` | bearer | OWNER | — | — |
| owner.routes.ts | POST | `/alerts/:id/resolve` | bearer | OWNER | — | caller-pinned |
| owner.routes.ts | GET | `/login-analytics` | bearer | OWNER | — | — |
| owner.routes.ts | GET | `/settings` | bearer | OWNER | — | — |
| owner.routes.ts | PUT | `/settings/:key` | bearer | OWNER | — | caller-pinned |
| owner.routes.ts | GET | `/feature-flags` | bearer | OWNER | — | — |
| owner.routes.ts | PUT | `/feature-flags/:slug` | bearer | OWNER | — | caller-pinned |
| owner.routes.ts | GET | `/governance` | bearer | OWNER | — | — |
| permissions.routes.ts | GET | `/me/permissions` | bearer | — | — | caller-pinned |
| permissions.routes.ts | GET | `/admin/users` | bearer | — (capability) | USERS_MANAGE | caller-pinned |
| permissions.routes.ts | GET | `/admin/users/:id/permissions` | bearer | — (capability) | ROLES_ASSIGN | caller-pinned |
| permissions.routes.ts | POST | `/admin/users/:id/permissions` | bearer | — (capability) | ROLES_ASSIGN | caller-pinned |
| permissions.routes.ts | POST | `/admin/users/:id/role` | bearer | — (capability) | ROLES_ASSIGN | caller-pinned |
| push.routes.ts | POST | `/me/push-devices` | bearer | — | — | caller-pinned |
| push.routes.ts | GET | `/me/push-devices` | bearer | — | — | caller-pinned |
| push.routes.ts | DELETE | `/me/push-devices/:id` | bearer | — | — | caller-pinned |
| push.routes.ts | GET | `/me/notification-preferences` | bearer | — | — | caller-pinned |
| push.routes.ts | PUT | `/me/notification-preferences` | bearer | — | — | caller-pinned |
| r352-academic.routes.ts | GET | `/terms` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/terms` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/programs` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/programs` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/programs/:id` | bearer | — | — | — |
| r352-academic.routes.ts | PATCH | `/programs/:id` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | POST | `/programs/:id/versions` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | PATCH | `/program-versions/:id` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/program-versions/:id/courses` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/program-versions/:id/courses` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | DELETE | `/program-versions/:id/courses/:courseId` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/learners` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/learners` | bearer | — (capability) | PEOPLE_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/learners/:id` | bearer | — | — | — |
| r352-academic.routes.ts | PATCH | `/learners/:id` | bearer | — (capability) | PEOPLE_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/program-enrollments` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/program-enrollments` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | POST | `/program-enrollments/:id/status` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/training-placements` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/training-placements` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | PATCH | `/training-placements/:id` | bearer | — (capability) | PROGRAMS_MANAGE | caller-pinned |
| r352-academic.routes.ts | GET | `/credentials` | bearer | — | — | — |
| r352-academic.routes.ts | POST | `/credentials/award` | bearer | — (capability) | CREDENTIALS_MANAGE | caller-pinned |
| r352-academic.routes.ts | POST | `/credentials/:id/revoke` | bearer | — (capability) | CREDENTIALS_MANAGE | caller-pinned |
| r352-appointments.routes.ts | GET | `/appointments` | bearer | — | — | — |
| r352-appointments.routes.ts | POST | `/appointments` | bearer | — (capability) | APPOINTMENTS_MANAGE | caller-pinned |
| r352-appointments.routes.ts | GET | `/appointments/:id` | bearer | — | — | — |
| r352-appointments.routes.ts | POST | `/appointments/:id/end` | bearer | — (capability) | APPOINTMENTS_MANAGE | caller-pinned |
| r352-appointments.routes.ts | POST | `/appointments/:id/cancel` | bearer | — (capability) | APPOINTMENTS_MANAGE | caller-pinned |
| r352-appointments.routes.ts | GET | `/people/:id/appointments` | bearer | — | — | — |
| r352-audit.routes.ts | GET | `/audit-logs` | bearer | — (capability) | AUDIT_BROWSE | — |
| r352-catalog.routes.ts | GET | `/institution-types` | bearer | — | — | — |
| r352-catalog.routes.ts | GET | `/regulatory-authorities` | bearer | — | — | — |
| r352-catalog.routes.ts | GET | `/credential-types` | bearer | — | — | — |
| r352-catalog.routes.ts | GET | `/position-templates` | bearer | — | — | caller-pinned |
| r352-catalog.routes.ts | GET | `/accreditation-criteria-sets` | bearer | — | — | — |
| r352-compliance.routes.ts | GET | `/accreditations` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/accreditations` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/accreditations/:id` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/licenses` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/licenses` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/licenses/:id` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/inspections` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/inspections` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/inspections/:id` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/findings` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/findings` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/findings/:id` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | POST | `/findings/:id/corrective-actions` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/corrective-actions/:id` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/self-assessments` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/self-assessments` | bearer | — (capability) | QUALITY_INTERNAL_MANAGE | caller-pinned |
| r352-compliance.routes.ts | PATCH | `/self-assessments/:id` | bearer | — (capability) | QUALITY_INTERNAL_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/self-assessments/:id/items` | bearer | — | — | — |
| r352-compliance.routes.ts | PUT | `/self-assessments/:id/items` | bearer | — (capability) | QUALITY_INTERNAL_MANAGE | caller-pinned |
| r352-compliance.routes.ts | POST | `/self-assessments/:id/items/:itemId/corrective-action` | bearer | — (capability) | QUALITY_INTERNAL_MANAGE | caller-pinned |
| r352-compliance.routes.ts | GET | `/evidence` | bearer | — | — | — |
| r352-compliance.routes.ts | POST | `/evidence` | bearer | — (capability) | ACCREDITATION_MANAGE | caller-pinned |
| r352-councils.routes.ts | GET | `/councils` | bearer | — | — | — |
| r352-councils.routes.ts | POST | `/councils` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | GET | `/councils/:id` | bearer | — | — | — |
| r352-councils.routes.ts | PATCH | `/councils/:id` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/councils/:id/members` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/council-memberships/:id/end` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | GET | `/councils/:id/meetings` | bearer | — | — | — |
| r352-councils.routes.ts | POST | `/councils/:id/meetings` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | GET | `/meetings/:id` | bearer | — | — | — |
| r352-councils.routes.ts | PATCH | `/meetings/:id` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/meetings/:id/attendance` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/meetings/:id/agenda-items` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | PATCH | `/agenda-items/:id` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/meetings/:id/resolutions` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | PATCH | `/resolutions/:id` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | GET | `/meetings/:id/minutes` | bearer | — | — | — |
| r352-councils.routes.ts | GET | `/meetings/:id/minutes/history` | bearer | — | — | — |
| r352-councils.routes.ts | PUT | `/meetings/:id/minutes` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/meetings/:id/minutes/approve` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/meetings/:id/minutes/sign` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/councils/:id/documents` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/documents/upload` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | GET | `/documents/:id/file` | bearer | — | — | caller-pinned |
| r352-councils.routes.ts | POST | `/documents/presign` | bearer | — (capability) | handler guard | caller-pinned |
| r352-councils.routes.ts | POST | `/documents/complete` | bearer | — (capability) | handler guard | caller-pinned |
| r352-institution.routes.ts | GET | `/institutions/me/profile` | bearer | — | — | — |
| r352-institution.routes.ts | PATCH | `/owner/institutions/:id/classification` | bearer | OWNER | — | caller-pinned |
| r352-operations.routes.ts | GET | `/facilities` | bearer | — | — | — |
| r352-operations.routes.ts | POST | `/facilities` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | GET | `/facilities/:id` | bearer | — | — | — |
| r352-operations.routes.ts | PATCH | `/facilities/:id` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | GET | `/equipment` | bearer | — | — | — |
| r352-operations.routes.ts | POST | `/equipment` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | PATCH | `/equipment/:id` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | POST | `/equipment/:id/programs` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | DELETE | `/equipment/:id/programs/:programId` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | GET | `/work-orders` | bearer | — | — | — |
| r352-operations.routes.ts | POST | `/work-orders` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | PATCH | `/work-orders/:id` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | GET | `/reservations` | bearer | — | — | — |
| r352-operations.routes.ts | POST | `/reservations` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | PATCH | `/reservations/:id` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | GET | `/safety-incidents` | bearer | — | — | — |
| r352-operations.routes.ts | POST | `/safety-incidents` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-operations.routes.ts | PATCH | `/safety-incidents/:id` | bearer | — (capability) | FACILITIES_MANAGE | caller-pinned |
| r352-org-units.routes.ts | GET | `/org-units` | bearer | — | — | — |
| r352-org-units.routes.ts | GET | `/org-units/tree` | bearer | — | — | — |
| r352-org-units.routes.ts | POST | `/org-units` | bearer | — (capability) | handler guard | caller-pinned |
| r352-org-units.routes.ts | GET | `/org-units/:id` | bearer | — | — | — |
| r352-org-units.routes.ts | PATCH | `/org-units/:id` | bearer | — (capability) | handler guard | caller-pinned |
| r352-org-units.routes.ts | POST | `/org-units/:id/status` | bearer | — (capability) | handler guard | caller-pinned |
| r352-people.routes.ts | GET | `/people` | bearer | — | — | — |
| r352-people.routes.ts | POST | `/people` | bearer | — (capability) | PEOPLE_MANAGE | caller-pinned |
| r352-people.routes.ts | GET | `/people/:id` | bearer | — | — | — |
| r352-people.routes.ts | PATCH | `/people/:id` | bearer | — (capability) | PEOPLE_MANAGE | caller-pinned |
| r352-people.routes.ts | POST | `/people/:id/status` | bearer | — (capability) | PEOPLE_MANAGE | caller-pinned |
| r352-research.routes.ts | GET | `/research-projects` | bearer | — | — | — |
| r352-research.routes.ts | POST | `/research-projects` | bearer | — (capability) | RESEARCH_PROJECTS_MANAGE | caller-pinned |
| r352-research.routes.ts | GET | `/research-projects/:id` | bearer | — | — | — |
| r352-research.routes.ts | PATCH | `/research-projects/:id` | bearer | — (capability) | RESEARCH_PROJECTS_MANAGE | caller-pinned |
| r352-research.routes.ts | POST | `/research-projects/:id/members` | bearer | — (capability) | RESEARCH_PROJECTS_MANAGE | caller-pinned |
| r352-research.routes.ts | DELETE | `/research-projects/:id/members/:personId` | bearer | — (capability) | RESEARCH_PROJECTS_MANAGE | caller-pinned |
| r352-research.routes.ts | GET | `/research-outputs` | bearer | — | — | — |
| r352-research.routes.ts | POST | `/research-outputs` | bearer | — (capability) | RESEARCH_PROJECTS_MANAGE | caller-pinned |
| r352-unit-capabilities.routes.ts | GET | `/me/unit-capabilities` | bearer | — | — | caller-pinned |
| r352-unit-capabilities.routes.ts | GET | `/admin/users/:id/unit-capabilities` | bearer | — (capability) | UNIT_CAPABILITIES_ASSIGN | — |
| r352-unit-capabilities.routes.ts | POST | `/admin/users/:id/unit-capabilities` | bearer | — (capability) | handler guard | caller-pinned |
| r352-unit-capabilities.routes.ts | GET | `/admin/unit-capabilities` | bearer | — (capability) | UNIT_CAPABILITIES_ASSIGN | — |
| r352-unit-capabilities.routes.ts | POST | `/admin/unit-capabilities/:id/revoke` | bearer | — (capability) | handler guard | caller-pinned |
| search.routes.ts | GET | `/search/global` | bearer | — (capability) | handler guard | caller-pinned |
| social.routes.ts | GET | `/announcements/feed` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/announcements` | bearer | — (capability) | ANNOUNCE_FACULTY, ANNOUNCE_PLATFORM | caller-pinned |
| social.routes.ts | GET | `/competitions` | bearer | — | — | caller-pinned |
| social.routes.ts | GET | `/competitions/:id` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/competitions` | bearer | — (capability) | COMPETITIONS_RUN | caller-pinned |
| social.routes.ts | POST | `/competitions/:id/enter` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/competitions/:id/close` | bearer | — (capability) | COMPETITIONS_RUN | caller-pinned |
| social.routes.ts | POST | `/competitions/:id/entries/:entryId/score` | bearer | — (capability) | COMPETITIONS_RUN | caller-pinned |
| social.routes.ts | POST | `/competitions/:id/judge` | bearer | — (capability) | COMPETITIONS_RUN | caller-pinned |
| social.routes.ts | GET | `/events` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/events` | bearer | — (capability) | EVENTS_RUN | caller-pinned |
| social.routes.ts | POST | `/events/:id/rsvp` | bearer | — | — | caller-pinned |
| social.routes.ts | GET | `/study-rooms` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/study-rooms` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/study-rooms/:id/join` | bearer | — | — | caller-pinned |
| social.routes.ts | POST | `/study-rooms/:id/leave` | bearer | — | — | caller-pinned |
| status.routes.ts | GET | `/ping` | **public** | — | — | — |
| status.routes.ts | GET | `/status` | **public** | — | — | — |
| student-dashboard.routes.ts | GET | `/me/results` | bearer | — | — | caller-pinned |
| student-dashboard.routes.ts | GET | `/me/materials` | bearer | — | — | caller-pinned |
| student-dashboard.routes.ts | GET | `/me/lab-sessions` | bearer | — | — | caller-pinned |
| student-dashboard.routes.ts | POST | `/me/lab-sessions` | bearer | — | — | caller-pinned |
| student-dashboard.routes.ts | GET | `/me/calendar` | bearer | — | — | caller-pinned |
| student-dashboard.routes.ts | GET | `/me/dashboard` | bearer | — | — | caller-pinned |
| submissions.routes.ts | POST | `/offerings/:offeringId/assignments/:assignmentId/submit` | bearer | STUDENT | handler guard | caller-pinned |
| submissions.routes.ts | POST | `/submissions/:id/grade` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher-dashboard.routes.ts | GET | `/me/materials` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| teacher-dashboard.routes.ts | GET | `/me/assignments` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| teacher-dashboard.routes.ts | GET | `/me/pending-submissions` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| teacher-dashboard.routes.ts | GET | `/dashboard` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| teacher-profile.routes.ts | GET | `/me/teacher-profile` | bearer | OWNER, TEACHER | — | caller-pinned |
| teacher-profile.routes.ts | PATCH | `/me/teacher-profile` | bearer | OWNER, TEACHER | — | — |
| teacher-profile.routes.ts | GET | `/live/sessions` | bearer | — | — | caller-pinned |
| teacher-profile.routes.ts | POST | `/live/sessions` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher-profile.routes.ts | POST | `/live/sessions/:id/lifecycle` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher.routes.ts | GET | `/teacher/me/offerings` | bearer | OWNER, TEACHER | — | caller-pinned |
| teacher.routes.ts | GET | `/teacher/offerings/:id/students` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher.routes.ts | GET | `/teacher/offerings/:id/analytics` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher.routes.ts | GET | `/teacher/risks` | bearer | ADMIN, OWNER, TEACHER | — | caller-pinned |
| teacher.routes.ts | POST | `/teacher/offerings/:id/attendance` | bearer | ADMIN, OWNER, TEACHER | handler guard | caller-pinned |
| teacher.routes.ts | POST | `/teacher/offerings/:id/curriculum/suggest` | bearer | — (capability) | CURRICULUM_EDIT_ANY, CURRICULUM_EDIT_OWN | caller-pinned |
| teacher.routes.ts | GET | `/admin/teachers/:id/suggestions` | bearer | — (capability) | TEACHERS_VERIFY, USERS_MANAGE | caller-pinned |
| teacher.routes.ts | POST | `/admin/teachers/:id/verify` | bearer | — (capability) | TEACHERS_VERIFY | caller-pinned |
| teacher.routes.ts | POST | `/admin/teachers/:id/position` | bearer | — (capability) | ROLES_ASSIGN | caller-pinned |
| teacher.routes.ts | POST | `/admin/users/:id/scope` | bearer | — (capability) | ROLES_ASSIGN | caller-pinned |
| training.routes.ts | GET | `/training/catalog` | bearer | — | — | caller-pinned |
| training.routes.ts | GET | `/training/tracks/:slug` | bearer | — | — | caller-pinned |
| training.routes.ts | POST | `/training/tracks/:slug/enroll` | bearer | — | — | caller-pinned |
| training.routes.ts | POST | `/training/lessons/:lessonId/complete` | bearer | — | — | caller-pinned |
| training.routes.ts | GET | `/training/me` | bearer | — | — | caller-pinned |
| training.routes.ts | GET | `/training/me/badges` | bearer | — | — | caller-pinned |
| training.routes.ts | GET | `/training/me/certificates` | bearer | — | — | caller-pinned |
| training.routes.ts | GET | `/training/leaderboard` | bearer | — | — | — |
| users.routes.ts | GET | `/demo-cohort` | bearer | ADMIN, OWNER | — | — |
| users.routes.ts | DELETE | `/demo-cohort` | bearer | ADMIN, OWNER | — | — |
| users.routes.ts | GET | `/` | bearer | ADMIN, OWNER | — | caller-pinned |
| users.routes.ts | GET | `/export` | bearer | ADMIN, OWNER | — | caller-pinned |
| users.routes.ts | GET | `/:id` | bearer | — | — | caller-pinned |
| users.routes.ts | PATCH | `/:id` | bearer | — | — | caller-pinned |
| users.routes.ts | POST | `/bulk-import/preview` | bearer | ADMIN, OWNER | — | — |
| users.routes.ts | POST | `/bulk-import/commit` | bearer | ADMIN, OWNER | — | caller-pinned |
| users.routes.ts | POST | `/:id/reset-link` | bearer | ADMIN, OWNER | — | caller-pinned |
| webhooks.routes.ts | POST | `/resend` | **public** | — | — | — |
