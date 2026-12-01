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

## 4. Mobile layout (release build of THIS tree, emulator-5554)

Build: `scripts/build-android-local.sh` (ALLOW_DEBUG_KEYSTORE=1, APK
112,412,626 B, `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4901/api/v1` →
own backend). Login `student@test.ly` + institution pick; BEFORE shots =
`evidence/postfix/{font200,tablet,light-1x}.webp`.

(a) RING LABELS — tried text-padding + numberOfLines=2 first: FAILED
proving (Android ignores Text padding in the autosize measure; wrapped
`%` vanished) → reverted. Landed: opt-in `labelInset` on `RingProgress`
(container inset 0.14 × size/side; 0.18 shrank to micro, 0.10 kisses —
both measured). Seats: dashboard 44 + 64, MetricHero 64 (numberOfLines
stays 1). AFTER `after-200.webp`: "30%" + "100%" complete, inside the
stroke, breathing room on all sides (crops verified). `after-1x.webp`:
clean at 1x, no fontSize-scale change.

(b) 2-LINE LABELS — stats band `numberOfLines=2` + quick tiles
`numberOfLines=2` + center. AFTER (same `after-200.webp` + scrolled
`after-200-scroll.webp`): stats labels wrap (نقاط/الخبرة، تكليفات/
معلّقة); quick tiles wrap (الاختبارات، التكاليف) — full labels, no `…`
seats: behind
          `AppTopBar` / tab-bar shell (other screens) — still full-bleed.
- 44-ring "30%" at 200% is small by geometry (legible, complete, not
  kissing) — enlarging the ring is a design change, out of scope.

## NEXT (flagged, not changed)

- B-fill resilience: a DB fault in the course-label fill fails the WHOLE
  dashboard with 500. Consider degrading to null course labels (dashboard
  200) — product decision, needs its own round; pin locks current 500.
- B1 p99 ≥30% target: still open, needs quiet-box c=20 re-measure.

## 5. OpenAPI drift — NO regen committed

`npm run api:openapi` (exit 0, 318 paths / 154 schemas / 391 ops) vs the
committed `docs/api/openapi.json`: fresh output differs by ONE line —
`x-generator.generatedAt` timestamp only (`2026-11-29T22:06:54.665Z` →
`2026-12-01T01:53:26.227Z`). Signature-only; no semantic drift → regen
reverted (`git checkout`), committed file untouched.
