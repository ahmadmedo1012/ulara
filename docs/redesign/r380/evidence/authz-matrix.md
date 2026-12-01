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

## 3. Access-class summary (generated)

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

## 4. Per-file inventory (summary)

Every route carries a guard; the full per-route table (method, path, guard
chain, handler scope) is **generated on demand** by the committed instrument
rather than duplicated in-tree, so the docs size gate keeps its headroom:

```bash
cd backend && node scripts/authz-matrix.mjs   # prints the full markdown table
```

| file | routes | mutations | access classes |
|---|---:|---:|---|
| admin-extras.routes.ts | 3 | 0 | role 3 |
| ai.routes.ts | 10 | 5 | authenticated 7 · role 3 |
| auth.routes.ts | 13 | 11 | public 7 · authenticated 6 |
| catalog.routes.ts | 25 | 9 | authenticated 19 · role 6 |
| client-error.routes.ts | 3 | 2 | role 2 · public 1 |
| colleges.routes.ts | 3 | 0 | public 3 |
| courses.routes.ts | 5 | 3 | role 4 · authenticated 1 |
| curriculum.routes.ts | 14 | 13 | role 14 |
| enrollments.routes.ts | 5 | 2 | role 4 · authenticated 1 |
| exams.routes.ts | 19 | 11 | role 16 · authenticated 3 |
| feedback.routes.ts | 3 | 2 | role 2 · authenticated 1 |
| files.routes.ts | 6 | 3 | role 4 · authenticated 2 |
| institution.routes.ts | 7 | 5 | role 7 |
| invite.routes.ts | 5 | 3 | authenticated 3 · role 1 · public 1 |
| jobs.routes.ts | 2 | 1 | authenticated 2 |
| learning.routes.ts | 26 | 8 | role 16 · authenticated 10 |
| live.routes.ts | 4 | 3 | role 3 · authenticated 1 |
| me.routes.ts | 7 | 5 | authenticated 7 |
| offerings.routes.ts | 11 | 5 | role 10 · authenticated 1 |
| owner.routes.ts | 17 | 5 | role 17 |
| permissions.routes.ts | 5 | 2 | role 4 · authenticated 1 |
| push.routes.ts | 5 | 3 | authenticated 5 |
| r352-academic.routes.ts | 24 | 15 | role 15 · authenticated 9 |
| r352-appointments.routes.ts | 6 | 3 | authenticated 3 · role 3 |
| r352-audit.routes.ts | 1 | 0 | role 1 |
| r352-catalog.routes.ts | 5 | 0 | authenticated 5 |
| r352-compliance.routes.ts | 22 | 15 | role 15 · authenticated 7 |
| r352-councils.routes.ts | 25 | 18 | role 18 · authenticated 7 |
| r352-institution.routes.ts | 2 | 1 | authenticated 1 · role 1 |
| r352-operations.routes.ts | 18 | 12 | role 12 · authenticated 6 |
| r352-org-units.routes.ts | 6 | 3 | authenticated 3 · role 3 |
| r352-people.routes.ts | 5 | 3 | role 3 · authenticated 2 |
| r352-research.routes.ts | 8 | 5 | role 5 · authenticated 3 |
| r352-unit-capabilities.routes.ts | 5 | 2 | role 4 · authenticated 1 |
| search.routes.ts | 1 | 0 | role 1 |
| social.routes.ts | 16 | 11 | authenticated 10 · role 6 |
| status.routes.ts | 2 | 0 | public 2 |
| student-dashboard.routes.ts | 6 | 1 | authenticated 6 |
| submissions.routes.ts | 2 | 2 | role 2 |
| teacher-dashboard.routes.ts | 4 | 0 | role 4 |
| teacher-profile.routes.ts | 5 | 3 | role 4 · authenticated 1 |
| teacher.routes.ts | 10 | 5 | role 10 |
| training.routes.ts | 8 | 2 | authenticated 8 |
| users.routes.ts | 9 | 5 | role 7 · authenticated 2 |
| webhooks.routes.ts | 1 | 1 | public 1 |
| **total** | **389** | **208** | generated at this commit |
