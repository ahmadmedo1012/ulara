# r382 BE deep-dive — statement costs, shape walk, authz spot-audit (sub-agent B)

Worktree `/home/rh2011/wt/r382-be-b` @ 94b32a8b. Backend :4901 (own server,
killed after) → local seeded PG :5434 (`log_statement=all`, log
`/tmp/r382-pg-5434.log`) — the round-2 instrument. Measure rows inserted
into the local copy only and DELETED after (seed state restored, verified).

## 1. Faculty-template pins (`backend/tests/modules/dashboard-faculty-templates.test.ts`)

4/4 green (was 1), + dashboard-fanout/logic 88/88, tsc-b 0,
zero-trace PASS, copy-lint 0. New pins:
- duplicate faculty offeringIds → ONE `courseOffering.findMany` with
  `id.in == ['off-faculty']` (dedupe holds);
- enrolled-only templates → `courseOffering.findMany` NOT called;
- fill rejects → **500 `INTERNAL`** (standard opaque envelope, no leak).
  Reality = unguarded fill; graceful degradation is a product decision,
  NOT a crash bug → NEXT (below). Commit `88764d95`.

## 2. Statement counts on real data (PG-log, same regex as profile-endpoints)

| State (student@test.ly, 6 enrollments) | Statements |
| --- | --- |
| Seed state (1 published null-window tpl, 0 live) | **17** |
| + enrolled exam + live + pending assignment in window | **17** |
| + faculty non-enrolled exam template (DB302) | **20** |

The round-2 "**17**" reproduces exactly on current head — it is the path
WITHOUT a faculty template. The conditional cost of the faculty path is
**+3**: Faculty-name IN (1) + course fill (2: `CourseOffering` IN +
`Course` IN). The fill itself is +2, not +1.

**Shape walk (faculty state, HTTP 200, 1565 B):** every bucket carries
course labels — `agenda.exams`: enrolled → SE301 (enrollment map),
faculty → DB302 قواعد البيانات (fill) + `facultyName` كلية علوم
الحاسوب; `agenda.assignments`: `courseName/courseCode` SE301;
`agenda.live`: nested `offering.course` SE301; `agenda.classes`: empty
(no slot on today/tomorrow dow in seed). Phrase: the "17 statements"
figure is conditional on no faculty template in the window; faculty path
= 20.

**EXPLAIN (fill):** `CourseOffering` id IN → Bitmap Index Scan on
`CourseOffering_pkey` (no index needed). `Course` id IN → seq scan of a
9-row dimension table (cost 12.75) — not pathological at this size; **no
index proposed** (brief rule: no CONCURRENT/extra index without evidence).

**Load (actix harness c=10, 8 s, PG logging all):** dashboard p50 16–17,
p99 **25–29**, ~556–578 rps, 0 non-2xx/0 errors on the target (two runs;
box load-avg ~10 with parallel agents). Round-2 c=20 p99 was 32–33 —
different concurrency, same noise class. **No p99 move claimed**; the
≥30% target still needs a quiet-box re-measure (carried NEXT).

## 3. Authz / isolation spot-audit — 5 files, 121 tests, exit 0

`r380-authz-matrix` 22/22 · `r380-authz-inventory` 5/5 ·
`auth-sessions` 32/32 · `auth-rotation` 42/42 ·
`auth-institution-context` 20/20. (auth-sessions log noise = expected
non-blocking-ledger messages.)

Live rejection paths against own :4901 server:
1. TEACHER → STUDENT-only `POST /exams/templates/:id/start` →
   **403 `{error:{code:'FORBIDDEN', message:'دورك الحالي لا يتيح الوصول
   إلى هذا القسم'}}`**.
2. STUDENT `POST /auth/select-institution` (non-member id) →
   **403 `{error:{code:'INSTITUTION_CONTEXT_INVALID', message:'عضوية
   المؤسسة غير نشطة أو غير صالحة'}}`**. Control: STUDENT
   `GET /me/dashboard` → 200. (TEACHER on `GET /me/dashboard` = 200
   `preview:true` — deliberate teacher preview, not a rejection.)

No behavior change; no failing test found.

## 4–5. Mobile layout + OpenAPI drift → see LEDGER leads after tasks 4–5.

## NEXT (flagged, not changed)

- B-fill resilience: a DB fault in the course-label fill fails the WHOLE
  dashboard with 500. Consider degrading to null course labels (dashboard
  200) — product decision, needs its own round; pin locks current 500.
- B1 p99 ≥30% target: still open, needs quiet-box c=20 re-measure.
