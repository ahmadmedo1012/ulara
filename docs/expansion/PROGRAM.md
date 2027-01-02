# ULARA expansion program (PROMPT 19)

The one live document for the expansion. Code wins over this file; fix it in the same change.
Source read: main `c48797cb`, 2026-12-28. "Read" below means found in the source; nothing here was
exercised in a running product unless it says so.

## 1. Goal and first milestone

One platform for universities, technical and vocational bodies, independent training providers,
corporate learning and individual learners, without weakening the university system.
First milestone (section 15 of the brief): an independent training provider can define a course,
schedule a run with sessions, trainers and venue, publish it, take registrations under capacity,
record attendance and assessment, complete learners, issue a verifiable certificate and report on it.

## 2. What exists, against that journey

| Capability | What exists | Evidence | Verdict | Gap |
|---|---|---|---|---|
| Tenants, memberships, per-institution role | `Institution`, `Membership.role`, context re-checked from DB | `http/middleware/institution.ts` | Reuse | Some writes still test the global `User.role` (next row) |
| One person, several organisations | Membership per institution | schema `Membership` | Extend | Enrolment requires `User.role = STUDENT`; offering create requires `User.role = TEACHER` |
| Provider classification | `InstitutionType` with sector, legal basis; owner sets it by `PATCH` profile | `r352-institution.routes.ts`, `seed-r352-catalogs.ts` | Extend | Create accepts name and slug only. No type for a private course provider; `VOCATIONAL_TRAINING_CENTER` is the nearest and may claim more than a provider holds |
| Org structure, branches | `OrganizationalUnit` tree, open type codes | schema | Reuse | |
| Course definition | `Course` | `courses.routes.ts` | Extend | `departmentId` is required, so a provider would have to invent a faculty |
| Course run | `CourseOffering` (term, room, capacity, teacher) | `offerings.routes.ts` | Extend | No dates, delivery mode, visibility, status, registration window or price; unique `(course, term, teacher)` |
| Dated sessions | Weekly `ScheduleSlot` only | schema | Build | `AttendanceSession` is unique per `(offering, date)`: two sessions in a day cannot be recorded |
| Trainers | `TeacherProfile` | schema | Extend | `departmentId` required; no availability or conflict check |
| Venues and conflicts | `Facility`, `FacilityReservation` with a database no-overlap constraint | migration `0004` | Reuse | Not linked to course sessions |
| Registration, waitlist, transfer | Staff-created `Enrollment`; invite codes | `enrollments.routes.ts`, `invite.routes.ts` | Build | No application state, waitlist, cancel or transfer |
| Capacity | Row lock and count inside the transaction | `enrollments.routes.ts`, `lib/seats.ts` | Reuse | Both invite paths skipped it (reproduced in tests); fixed in the change `fix(enrollment): invite codes respect offering capacity`. Every new seat path must use `claimSeat` or the same lock |
| Trainee identity | `LearnerProfile` (`STUDENT`/`TRAINEE`), no faculty needed | schema, `r352-academic.routes.ts` | Extend | No self-registration path; signup as student requires faculty, department and university number |
| Payments, invoices | None in the schema | grep of `schema.prisma` | Build | Phase 4; no gateway until research confirms one |
| Content, live, assignments, exams, grades | Per offering | schema, routes | Reuse | Check each for faculty assumptions before enabling for providers |
| Attendance | Sessions and records, one counting rule | `lib/risk.ts`, `STATE.md` | Extend | Tie to sessions |
| Completion rule | None per course | | Build | |
| Formal credentials | `AwardedCredential` with serial and revoke | `r352-academic.routes.ts` | Extend | No attendance or completion type for short courses; no link to a run |
| Public certificate verification | None found | routes | Build | |
| Provider licence and accreditation records | `OperationalLicense`, `ExternalAccreditation`, `RegulatoryAuthority` registry, with statuses and expiry | schema, `r352-compliance.routes.ts` | Extend | Institution staff with `ACCREDITATION_MANAGE` enter them; no separate platform verification state. `NATIONAL_QA_CENTER` in the catalog is the education-sector centre (المركز الوطني لضمان جودة واعتماد المؤسسات التعليمية والتدريبية). The Labour ministry's training accreditor, QACC (المركز الوطني لضمان الجودة والاعتماد), is a different body; it and the Libyan Commission have their own rows (migration 0017) |
| Self-development certificate | `Certificate` (user, issuer text) | `training.routes.ts` | Keep separate | Not provider-scoped; do not use it for provider courses |
| Public catalogue, provider page | None found | `app.ts`, web routes | Build | |
| Self-development tracks, external MOOCs | `TrainingTrack`, `MoocCourse` | schema | Keep separate | Not the provider's business model |
| Practical placement | `TrainingPlacement` | schema | Keep separate | |
| Formal programmes | `Program` and versions | schema | Reuse for universities and TVET | Not needed by a short-course provider |
| Mobile | Institution, training placement and teacher screens | `apps/mobile/app` | Extend | Nothing for course runs yet |

## 3. Decisions (D), with what would change them

- **D1. Extend `Course` and `CourseOffering`; no second course model.** A run is an offering with
  optional dates, delivery mode, visibility, status, registration window and price. Changes if the
  academic code cannot tolerate a null department without scattered special cases.
- **D2. Add `CourseSession`** (run, start, end, venue or link, trainer). Attendance points at a
  session when there is one; university roll calls keep `(offering, date)`.
- **D3. Registration is its own record.** An application or reservation is not an enrolment;
  confirming one creates the `Enrollment` under the offering row lock. Registration, payment,
  attendance, result and certificate keep separate states. The payer is not assumed to be the learner.
- **D4. Issue provider certificates as `AwardedCredential`,** attendance or completion by default,
  granting no progression, with a random verification code that carries no personal data.
  The public page shows issuer, holder name, course, date and status only. Each credential keeps a
  copy of the provider's licence and accreditation standing on the issue date.
- **D5. Capabilities come from one policy function** over institution type and configuration, not
  `if (university)` checks in screens.
- **D6. Reuse institution roles for now:** `ADMIN` manages a provider, `TEACHER` trains,
  `STUDENT` learns; labels follow the institution type. New writes check `Membership.role`.
- **D7. Single service, no new services** (ADR-0001 stands).
- **D8. Claims come only from verified records.** Reuse the licence and accreditation models; add a
  verification state (declared, evidence uploaded, verified by ULARA with who, when and source,
  expired, revoked). No single `is_accredited` flag. A self-entered record never produces a
  "معتمد" or "مرخص" label. Accreditors are rows in the authority registry, never a fixed enum.
- **D9. Payments are recorded and verified by hand first** (receipt and reference, staff confirms,
  expiring seat hold). ULARA holds no funds. A gateway later uses the provider's own merchant account.
- **D10. Private by default.** Public listing is an explicit publish step. A public paid listing
  needs a licence declaration; whether an unverified provider may publish at all waits for counsel.
- **D11. Owner decisions (Telegram 291764884, 28 Dec 2026).** (1) Production gets the institution
  type "مزوّد تدريب خاص" (migration `0014_p19_private_training_provider`, that one row only).
  (2) A provider cannot issue certificates until the platform owner has checked a current licence
  (migration `0015_p19_licence_verification`; any edit of the record clears the check). (3) Certificates
  issued before a suspension stay valid, and the public check says the provider is suspended now.
  These settle the earlier open questions on issuing and suspension.

## 4. Legal and market limits (research of 28 Dec 2026; not legal advice)

- Law 21/2023 (amended by Law 10/2026) art. 5 lists the statutory technical and vocational awards;
  provider certificates must not use those names. Art. 49 penalises unlicensed activity.
  ([gazette, Law 21](https://parliament.ly/wp-content/uploads/2023/08/%D8%A7%D9%84%D8%B9%D8%AF%D8%AF-%D8%A7%D9%84%D8%B9%D8%A7%D8%B4%D8%B1-%D9%85%D9%86-%D8%A7%D9%84%D8%AC%D8%B1%D9%8A%D8%AF%D8%A9-%D8%A7%D9%84%D8%B1%D8%B3%D9%85%D9%8A%D8%A9-%D9%84%D9%85%D8%AC%D9%84%D8%B3-%D8%A7%D9%84%D9%86%D9%88%D8%A7%D8%A8-%D8%A7%D9%84%D9%84%D9%8A%D8%A8%D9%8A-_-%D8%A3%D8%BA%D8%B3%D8%B7%D8%B3-2023-%D9%85.pdf))
- **Unsettled, do not encode as fact:** who licenses and accredits private training centres. Cabinet
  Decision 367/2025 is [reported by the Labour Ministry](https://labour.gov.ly/2025/06/04/%D9%85%D8%AC%D9%84%D8%B3-%D8%A7%D9%84%D9%88%D8%B2%D8%B1%D8%A7%D8%A1-%D9%8A%D8%B9%D8%AA%D9%85%D8%AF-%D9%84%D8%A7%D8%A6%D8%AD%D8%A9-%D9%84%D8%B6%D9%85%D8%A7%D9%86-%D8%AC%D9%88%D8%AF%D8%A9-%D8%A7%D9%84/); its text was not obtained.
- The [QACC accreditation rules](https://qacc.gov.ly/%D8%A7%D8%B9%D8%AA%D9%85%D8%A7%D8%AF-%D9%85%D8%A4%D8%B3%D8%B3%D8%A7%D8%AA-%D8%A7%D9%84%D8%AA%D8%AF%D8%B1%D9%8A%D8%A8/) bar training providers from names with معهد, كلية or جامعة. Show a warning, not a hard block.
- No National Qualifications Framework is adopted: no levels, credit mapping or automatic progression.
- Libyan course-centre products already exist, so the edge has to be correctness, Arabic quality and
  one learner identity across university and training. This is judgement, not market proof.

## 5. Order of work

Each step is additive, H-reviewed and wip-gated.

1. No schema: invite capacity fix, capability policy (D5), membership-role checks (D6) with cross-tenant tests.
2. Migration A: nullable `Course.departmentId` and `TeacherProfile.departmentId`; run fields on
   `CourseOffering`; provider institution type. Handle every null-department consumer first.
3. Provider administration: courses and runs (web).
4. Migration B: `CourseSession`, trainer and venue conflicts, attendance link.
5. Migration C: registration, waitlist, public catalogue and run page, rate limits.
6. Completion rule, certificate, public verification.
7. Manual payment record and provider reports; learner and trainer mobile journeys.
8. The section 15 acceptance journey as one CI end-to-end test, including the failure cases.

Progress on 2026-12-28: steps 1 and 2 are in review or landed, except the provider institution type
row (waiting for the owner; only `VOCATIONAL_TRAINING_CENTER` counts as a provider until then).
Done early from step 5: draft, closed and cancelled runs take no seats, and the registration
window binds invite codes (staff may still enrol outside it); the public code check agrees.
Still carried to step 5: check the licence when reading `PUBLIC` runs.

Step 4 (migration `0012_p19_course_sessions`): sessions, trainer and venue overlap rules and the
session routes. The sessions screen and a roll call per session followed; a session with a roll call
cannot be cancelled. Trainers see their run's sessions on the attendance page, and the day-based
roll call refuses any day with a scheduled session. A day sheet saved before that day's session
was scheduled stays, so that day can still count twice. A substitute
trainer sees and takes roll for their sessions on the attendance page, web and mobile. A
trainer's overlaps are checked inside one institution only, so tenants learn nothing about each
other.

Step 6, server (migration `0013_p19_run_certificates`), taken ahead of step 5 because it needs no
public listing and so no licence answer. Certificates live in `RunCertificate`, not
`AwardedCredential` (changes D4): that ledger needs a statutory credential type, which would be a
catalog seed, and it feeds progression checks. A certificate of attendance can be issued once every
session has ended and has a roll call, and the run's end date (if set) has passed, to enrolled
students who reach the run's minimum percentage. Unlike the teaching dashboards, a missing mark and
an excused absence both count as not attended. Assessment results are not part of the rule yet.
Deleting a user deletes their certificates, so the code then finds nothing (intended: the name goes
with the account). Issuing now needs a current licence the platform owner has checked
(D11); the owner checks it on the institution page. The public check is `GET /api/v1/certificates/verify/:code`, shown at `/verify/:code`.
Admins set the rule, issue and revoke from the run list. Trainees have no "my certificates" screen yet.

Provider people (no migration). A provider could not get trainers or trainees at all: sign-up and
the registrar import both require a faculty. Its admin now adds them from the run list
(`POST /offerings/trainers`, `POST /offerings/:id/trainees`). New accounts get an unusable password;
the person sets one through forgot-password or a 30-minute link. An email that belongs to an account
outside the institution is refused, never attached. No `LearnerProfile` is created yet. Trainer
accounts are added from inside a course's run list, so a brand-new provider creates a course first.

Step 8, first version: `tests/integration/provider-journey.test.ts` takes one provider from nothing
to a verified certificate through the public API (only the platform owner account and the
institution-type row are created directly), then checks refusals: no sign-in, a second provider,
concurrent last seat, a double-booked trainer, repeat issue, a revoked certificate and a suspended
provider. It is a regression test. **It is not the section 15
acceptance, and the first milestone is not met.** Trainees read their certificates on the results
page.

Step 5, first part, server (migration `0018_p20_run_applications`; owner direction of 30 Dec: the
learner applies, the provider approves, a full run keeps an ordered waiting list, no online payment).
A learner who already belongs to the institution applies for an open run that is publicly listed or
unlisted (`/api/v1/applications`); only approval creates the enrolment. A seat given any other way
closes the open application. On the web the admin opens a run to applications in the run editor and
decides in its queue; a learner reaches the open runs from the course catalogue. Setting a run to
`PUBLIC` today shows it to the institution's own learners only: a public catalogue must ask for that
separately, never inherit it. Mobile has an open-runs screen. There is no public catalogue and no
way for someone outside the institution to apply. Giving up an approved seat came later.

Remaining acceptance criteria (H review, 2026-12-28; some parts exist elsewhere in the product but
are untested for a provider):

- [ ] Provider profile, branches and structure.
- [ ] Venue choice and venue clash in the journey.
- [ ] Price or free marking, and payments.
- [ ] Public catalogue, self-registration, prerequisites, confirmation.
- [ ] Waitlist, cancellation, transfer.
- [ ] Materials and assessment.
- [ ] Learner history and provider reports. Built so far: `GET /offerings/runs/report` (every run
      with enrolment and attendance) with a mobile screen, no web screen; the web open-runs page
      lists a learner's requests and certificates.
- [x] Expired certificate: attendance certificates do not expire (decided 2027-01-02). They record
      attendance on a date, so revoked is the only terminal state; there is no expiry field to add.
- [ ] Failure cases from section 15, checked against the brief's own list.
- [ ] Browser and mobile checks, and screenshots of the 15 views.

## 6. Authorization ledger

| Scope | Status |
|---|---|
| Additive, backward-compatible migrations to production through the normal deploy | **Standing approval, owner, 2026-12-28 01:45 (Africa/Tripoli).** Each one: proven on a disposable database first, H-reviewed, Neon restore point noted here before landing. Not to be asked again |
| Destructive changes (drop, rename, type change, data rewrite) and seeds, including new catalog rows | Asked case by case |
| Standard APK and IPA publisher workflows on any mobile-touching push to `main`, with a lifetime $1 cap on Actions storage | **Standing approval, owner, 2026-12-28 01:27 (Africa/Tripoli).** |
| One catalog row, type `PRIVATE_TRAINING_PROVIDER` (291764884) | Approved, that row only |
| Billing changes, paid upgrades, credential rotation, financial transactions | Not authorized here |

Restore points taken:

- Migration A (`0011_p19_provider_runs`), landed with main `2100e0a1`, pushed 2026-12-28 at about 04:09 UTC.
  Restore point: 2026-12-28 04:08:30 UTC, before that push, inside Neon Free's history window (6 hours or 1 GB of
  changes, so it lapses by 10:08 UTC that day). No snapshot was taken. A restore needs the
  owner's approval.
- Migration B (`0012_p19_course_sessions`): restore point recorded 2026-12-28 09:41:00 UTC (11:41:00 EET),
  before the push, on production build `fb41eb3a1b03`. Same restore method and limits as A; the project's
  actual plan and PITR window remain unverified. No manual snapshot was taken because zero-cost was not
  established. A restore needs the owner's approval.
- Migration `0013_p19_run_certificates`: restore point recorded 2026-12-28 13:19:56 UTC (15:19:56 EET),
  before the push, on production build `3dcb3351a4d2`. Same restore method and limits as A; the
  project's actual plan and PITR window remain unverified. No manual snapshot was taken because
  zero-cost was not established. A restore needs the owner's approval.
- Migrations `0014_p19_private_training_provider` and `0015_p19_licence_verification`: PITR restore
  point recorded 2026-12-29 00:14:37 UTC, before the main push, on production build `94a4898a4dea`.
  Window: Free-plan 6h per docs, plan/history NOT verified live. No manual snapshot was taken.
- Migration `0016_p20_ai_message_sources`: PITR restore point recorded 2026-12-30 09:45:47 UTC, before the main push, on production build `5e9c6aadebae`.
  Window: Free-plan 6h per docs, plan/history NOT verified live. No manual snapshot was taken because zero-cost was not
  established. A restore needs the owner's approval.


- Migration `0017_p19_accreditor_rows`: PITR restore point recorded 2026-12-30 18:05:06.984 UTC, before the main push, on production build `7898a064fd8e`. Window: Free-plan 6h per docs; project plan/history not verified live. No manual snapshot was taken because its cost is unverified. A restore needs the owner's approval.
  Both rows and the applied record were confirmed in production on 2027-01-01 (read-only counts).
- Migration `0018_p20_run_applications`: PITR restore point recorded 2026-12-30 19:09:22 UTC, before the planned main push, on production build `63395673af37`. Window: Free-plan 6h per docs; project plan/history not verified live. No manual snapshot was taken because its cost is unverified. A restore needs the owner's approval.
- Migration `0019_p22_transcript_started_at`: PITR restore point recorded 2027-01-02 05:38:12 UTC, before the planned main push, on production build `4d470fc8894f`. The Free-plan window is 6h (read live on 2027-01-01), so record a new point if the push is later than that. No manual snapshot was taken because its cost is unverified. A restore needs the owner's approval.

Knowledge index backfill (owner approved, 2027-01-01): rows added only, no schema change, run with
the code of build `5f48a51cab97`. Restore point 2027-01-01 10:21:38 UTC, LSN `0/45021EB8`.
`AiKnowledgeChunk` went from 0 to 25, all checkpoint questions in `inst-ulara-showcase`; the other
four institutions stayed at 0. No production course had a description or a lecture transcript.

### Migration runbook

Neon facts from its [plans](https://neon.com/docs/introduction/plans) and
[backup and restore](https://neon.com/docs/guides/backup-restore) pages, read 2026-12-28. The
project's history window was read from Neon on 2027-01-01: 21600 seconds (6 hours).

1. Before migration A, read the project's plan and history window (read-only).
2. Prove the migration on a disposable database, then H review.
3. Restore point: on Free, instant restore covers 6 hours (up to 1 GB of change history). Note the
   time and the window in this ledger just before landing.
4. If the migration is more than trivially additive, also take a manual snapshot of the production
   root branch (`neon snapshots create --branch <production-branch> --name pre-migration`, after
   reading the branch's real name; the console works too).
   Free allows one. The backup page lists snapshot storage at $0.09/GB-month and the plans table
   shows that price only for paid plans, so confirm it costs nothing before taking one.
5. Verify production inside the 6 hours. Then delete the snapshot.
6. A restore rewrites the database and drops connections. Never restore without the owner's approval.

### Null-department consumers (inventory for migration A)

Method: made `Course.departmentId` and `TeacherProfile.departmentId` optional in a scratch copy,
regenerated the client and type-checked the backend at `c48797cb`: 20 errors.

- Type errors: `colleges.routes` 412, 419, 426; `enrollments.routes` 380, 514; `exams.routes` 332;
  `files.routes` 270; `permissions.routes` 477; `social.routes` 341, 455, 465;
  `teacher-profile.routes` 48, 93; `teacher.routes` 737, 764, 833, 844; `users.routes` 390;
  `lib/governance` 314.
- Queries that filter or scope through department or faculty compile but skip such rows. Review
  each: `notifications/fire` 95; `catalog.routes` 786, 1321; `courses.routes` 211;
  `admin-extras.routes` 266; `files.routes` 229; `teacher.routes` 779; `exams.routes` 443;
  `enrollments.routes` 67; `social.routes` 504; `lib/governance` 234, 444. This is a text search
  and may miss multi-line filters.
- `teacher.routes` 774 compiles, but `departmentId: null` would match every course without a
  department, in every institution. Skip the same-department suggestions when the teacher has none.
- Institution checks must use `Course.institutionId`, not `department.faculty.institutionId`
  (`files.routes` 270). Faculty-scoped staff must keep getting no access to a course with no faculty.
- Clients read `course.department.name` directly: web `student/CourseDetailPage` 449. Mobile already
  guards it (`coursesLogic` 86, 98; `student/courses/[offeringId]` 471). Client API types need the
  same change. The web search covered only `course.department` reads.

## 7. Open items

- QACC and the Libyan Commission are in the authority registry (migration 0017). Which body's
  accreditation is valid where is unsettled. Legal-basis text should cite Law 21/2023 as amended by
  Law 10/2026, and Law 9/2026 as an amendment to Law 2/2018, not a standalone law.
- Counsel: the licensing question above, approved Arabic claim wording, certificate templates.
- Operator interviews: installments, refunds, trainer pay, invoice form, tax.
- Not yet done in Phase 0: running the existing flows, web and mobile page-by-page inventory.

## 8. Repository state

Open PRs (rechecked 2027-01-01): #179 and #181 (ported in part), #180 and #182 (not to be
merged, see below). Closed without merging since #179: #192 to #197, #199, #200, and the
dependency groups #202, #203 and #209 to #212. Every version bump in #211 is on `main`
(checked 2027-01-01). The closed `instinct/*`
branches are kept pending a salvage check. Rescue and P17/P10 wip branches are kept. The mobile stack is landing separately.

### Old redesign PRs #180 and #182 (status 2026-12-29)

- **Decision: do not merge either.** #180 is the blue-led redesign and #182 combines the
  #179, #180 and #181 branches. `DESIGN.md` sets Petrol and Lime, and the PROMPT 19 brief rules
  out wholesale merges of old redesign PRs and reviving the blue identity. Reviewed by the lead
  and confirmed by the independent reviewer on 2026-12-27.
- **What was taken** came through the #179 and #181 branches: the student attendance ledger
  (`e69336539`), announcements on the alerts page (`7eb9cbd4c`), named confirmations and the
  capacity limit (`d92ebc532`), and opening the roll call on the linked or today's course
  (`aa9820764`).
- **Known still not on `main`** (from #179, not a full audit): the owner dashboard's empty-chart
  message, skipped on purpose. The other gaps noted on review are fixed: the teacher performance
  page no longer depends on analytics (`6bb68b513`); the drop dialog names the student and a
  fractional capacity is refused in the form (`9dc029e40`); a teacher verification stays with its
  teacher (`3bdc401a9`), and its retry asks again (the commit just before this one).
- **GitHub state:** both are still open (#182 is a draft, #180 is not). Closing them has not been
  done, and no owner decision to close them is recorded. Their branches are kept.
