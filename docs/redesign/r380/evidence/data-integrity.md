# r380 — data-integrity evidence (backend lane)

Measured against the same disposable Neon branch as `load.md`
(`r380-load-20261130T113919Z`, a byte-copy of production `main`), with raw SQL
read through Prisma. **Nothing was written**; the production database was never
touched. Branch deleted at the end of the round.

## 0. Method

- `prisma migrate deploy` on the branch: 9 migrations found, **no pending**
  (schema identical to `main`).
- Integrity is checked with `LEFT JOIN … IS NULL` orphan counts and
  `GROUP BY … HAVING count(*) > 1` duplicate counts — not with `pg_stat_*`
  (runtime views are empty on branches).
- Full output: `/tmp/opencode/r380/integrity{,2,3,4}.json` (scratch, not
  committed — secrets are never in them; the URIs are read from env).

## 1. Row counts (the ground truth for every ratio below)

| table | rows |
|---|---:|
| User | 46 |
| Membership | 53 |
| StudentProfile | 36 |
| TeacherProfile | 10 |
| Institution | 5 (4 ACTIVE, 1 SUSPENDED with 0 members) |
| Course | 9 |
| CourseOffering | 9 |
| Enrollment | 217 (all `status = 'active'`) |
| Grade | 31 (all `kind = 'QUIZ_1'`) |
| Assignment | 8 |
| Submission | 0 |
| Notification | 309 (41 distinct recipients, 16 read) |
| UserSession | 39 |
| PushDevice | 3 |
| `_prisma_migrations` | 58 rows / 57 distinct names |

## 2. Referential integrity — all zero

| check | orphans |
|---|---:|
| Enrollment → User / CourseOffering | 0 / 0 |
| Grade → User / CourseOffering | 0 / 0 |
| Grade with **no matching Enrollment** (`studentId`+`offeringId`) | **0** |
| Membership → User / Institution | 0 / 0 |
| StudentProfile → User / Membership | 0 / 0 |
| TeacherProfile → User / Membership | 0 / 0 |
| Notification → User | 0 |
| Submission → User / Assignment | 0 / 0 |
| Course → Institution | 0 |
| CourseOffering → Course | 0 |
| ScheduleSlot / Lecture / Assignment → CourseOffering | 0 / 0 / 0 |
| AttendanceRecord → User | 0 |
| PushDevice → User | 0 |
| NotificationPreference → User | 0 |
| UserSession → User | 0 |
| Offerings whose teacher has no ACTIVE membership in the course institution | 0 |
| Enrollments whose student has no ACTIVE StudentProfile | 0 |
| Enrollments outside the course institution (cross-tenant) | **0** |

## 3. Uniqueness — all zero duplicates

| constraint under test | duplicates |
|---|---:|
| Membership `(userId, institutionId)` | 0 |
| Enrollment `(studentId, offeringId)` | 0 |
| Grade `(offeringId, studentId, kind)` | 0 |
| PushDevice `expoToken` | 0 |

The same uniqueness is enforced by DB unique indexes; the count confirms the
data predates no constraint violations (e.g. from a manual seed).

## 4. Range and state sanity

| check | result |
|---|---:|
| Grade `score` NULL | 0 |
| Grade `score` outside 0–100 | 0 |
| Grades attached to a non-active enrollment | 0 |
| Inactive memberships | 0 |
| ACTIVE STUDENT membership without StudentProfile | 0 |
| ACTIVE TEACHER membership without TeacherProfile | 0 |
| Non-teaching role carrying a profile on its own membership | 1 (see §5) |
| Users with no membership at all | 2 — both are platform `OWNER` (`owner@ulara.ly`, `owner@test.ly`); OWNER is platform-level, membership is not required |

## 5. The one profile-state anomaly (and why it is not an authorization defect)

`ahmadmedo1012@gmail.com` (the owner's own Gmail test identity):

- `User.role = STUDENT` (the global role carried in the JWT);
- one membership in `ulara-demo` with **role TEACHER**;
- **both** a `StudentProfile` and a `TeacherProfile` attached to that same
  membership (`Membership.id = cmwffcjr6000510vva4y8f4kn`);
- its `StudentProfile.institutionId = inst-ulara-showcase`, which equals the
  membership's institution — so no cross-institution leak.

This is the documented promotion design, not corruption: the r179 role-change
route keeps the previous profile intact on promotion/demotion
(`permissions.routes.ts` — “Demotions keep profile data intact … no dangling
state is created either way”; `buildTeacherProvision` upserts the membership
role and creates the TeacherProfile without deleting the StudentProfile).

The authorization consequence was measured, not assumed:

- `issueTokens` signs the access token from **`user.role`** (the global role),
  not the membership role (`backend/src/modules/auth/auth.service.ts:880`).
- `GET /me/permissions` returns `role: req.user.role` and capabilities resolved
  from the global role; `membershipRole` is a **display label only**
  (`permissions.routes.ts:38–60`).
- Every `memberships: { some: { … role } }` filter found in `backend/src`
  (3 sites) filters on `User.role` inside that relation, not on
  `Membership.role`.

So the mismatched membership role grants **no** API privilege. The only effect
is a UI label that can disagree with the capability set for that specific
account. Left as-is (changing global-role semantics is a product decision);
logged under `NEXT` in the ledger.

## 6. Demo vs. institutional data separation

| check | result |
|---|---:|
| Demo accounts (`@test.ly` / `@demo.ulara.ly`) | 43 of 46 users |
| Demo memberships outside the four demo tenants | **0** |
| Demo enrollments in a non-demo tenant | **0** |
| Non-demo users inside demo tenants | 2 (both named accounts: `ahmadmedo1012@gmail.com` → TEACHER in `ulara-demo`, `r363-audit@gmail.com` → STUDENT in `ulara-model`) |

Tenants present: `ulara-demo` (39 members), `ulara-model` (10),
`ulara-demo-2` (3), `ulara-education-demo` (1), `mklh` (SUSPENDED, 0 members).
A suspended tenant with 0 members is inert — `requireInstitution` admits only
`ACTIVE` contexts.

## 7. Notifications

- 309 rows, 41 distinct recipients, 16 read.
- Link shapes: 299 in-app (`/…`), 10 empty. The 10 empty ones are seed
  announcements (`SYSTEM`/`ACADEMIC`/`URGENT`/`SOCIAL` titles such as
  «تم تحديث المكتبة الإلكترونية»). An empty link means “no deep link”, which
  both clients already treat as “open the inbox”, so they do not break the tap
  route. Not a defect; if the pilot wants every bell tappable, backfill those
  10 rows with their destination — logged under `NEXT`.

## 8. Timezone (Africa/Tripoli)

Measured on the branch at `2026-12-01 12:33 UTC`:
`now() AT TIME ZONE 'Africa/Tripoli'` = `2026-12-01 14:33` →
**+2 h, no DST** (as documented in `backend/src/lib/dates.ts`).

The helper contract is pinned by `backend/tests/modules/dates.test.ts` —
**10/10 passing** in this round (`utcDayKey` data calendar vs. `tripoliDayKey`
audience calendar, including the midnight-boundary cases). No helper change was
needed; no test was added because the boundary behaviour is already covered.

## 9. Migration ledger anomaly (recorded, not fixed)

`_prisma_migrations` holds 58 rows for 57 distinct migration names: the legacy
`20260523171735_init` appears **twice** with the **same checksum**
(`7714dfec…65b6`), applied 2026-11-14 15:38 and again 15:42. This is the
baseline squash re-recording, not a divergent migration — every later migration
is single-row. It does not affect schema state. Cleaning it is a DBA action
(delete the duplicate row) and is logged under `NEXT`; no migration was written
this round (additive-only rule, and there was nothing to add).

## Verdict

Zero orphan rows, zero duplicate uniques, zero cross-tenant enrollments, zero
out-of-range grades, correct +2 h audience timezone. The only interesting row is
an intentional dual-profile account, proved to grant no extra API access. **No
data repair and no migration were warranted** by this measurement.
