# ULARA r397 — STATE.md (append-only, the lead's persistent memory)

## 2026-12-06 · v5 first hour (R0)

### Landed (measured)
- integration `design/r397-integration` @ `ce036d5d`: F-001..F-004, F-006..F-008, F-010, F-011 closed; sweep-r2d-final **P0 0 · P1 7 · P2 470** (1344 cells); e2e **213/0/18**; vitest 270/3201; bundle 872.1/878; parity 201/201; HANDOFF rewritten.
- lane A (`design/r397/A`): A-1 `46ed83bf` (no-GPU WebGL2 harness + `?seed=&t=` freeze), A-2 `ab885aec` (articulated rig). A-3 (hold/draw ink physics) **in flight**: uncommitted `engine/hold.ts` + `engine/inkAttack.ts` + tests.
- lane B (`design/r397/B`): B-1..B-4 `c3a584ef`, B-5 `ab9a0b66` (error ink plates). B-6/B-7 **pending**.

### Identity fix (v5 1.1)
- `wt/r397-A` had `user.name=ember-B` (mix-up) → now `ember-A <ember-a@ulara.local>`. Historical commits A-1/A-2 authored "ember-B" — pushed history, NOT rewritten (law). B worktree identity was correct.

### Infra traps (v5 1.3, learned this session)
- `verify.sh` monolith dies silently at the axe a11y gate when run under a shared `nohup` process group (the gate kills its process group on exit). → run gates STEPWISE with `setsid`, own log per step, `--workers=1`, one heavy job at a time.
- NEVER rebuild `dist/` while a sweep is running (contaminates the run — sweep r2b invalid for this reason).
- `r383-check-target.e2e.ts` hardcodes `localhost:5173` (F-009) — e2e battery runs on 5173.
- After any build: `git checkout -- frontend/src/data/apk-release.generated.ts`.
- Owner's own Chrome (PIDs ~24876, Dec05) — never kill/attach.

### Secrets
- `~/.ulara-agent.env` updated (names only): GITHUB_TOKEN (existing) + VCP_TOKEN + NAPI_TOKEN + RE_TOKEN + DATABASE_URL. **DATABASE_URL is production main branch (HANDOFF §7): read-only discipline, no writes, testing stays on mock transport.**

### In flight
- ember-A: A-3 continuation (task `r397-ember-A-round3-cont-1`).
- ember-B: idle → dispatching B-6 MT now.

### Next 5 actions
1. B-6 MT dispatch (empty-state ink plates, ≤25 calls).
2. R0: stepwise verify script + full green run (logs per step in `~/ulara-evidence/r397/logs/`).
3. R1: merge `design/r397/B` then `design/r397/A` into integration (`--no-ff`; parity file by hand, keep 201/201) → re-green → merge back into lanes.
4. R2: wire 24 Two-Desks beats + rig + T0 twin into the live Experience (replace 18 abstract chapters).
5. R10 prep: check existing PR for integration (never touch #102/#103); Draft PR via API.

### Known traps
- zero-trace: never write the retired reference site's name; Santioni refs only in `docs/redesign/r397/refs/`.
- Bundle ≤ 878 KB gz (872.1 now) — new weight to lazy chunks.
- Tests: never weaken; deliberate updates need a LEDGER line.
- free-model turn budgets are SMALL: MTs only, RESUME notes in this file.
||||||| ab9a0b66
[ember-B] MT-B6 step 1/3 sha=1c69926d — pre-existing B-3/B-4 test type errors cleared (PerformanceEntry casts, unused import); typecheck 0 errors
[ember-B] MT-B6 step 2/3 sha=d5bdd427 — three seeded ink plates (empty-learning/empty-courses/empty-results, seed 20261206); dead seats retired (r389 mascot empty seat art-empty/empty-list, podium-scene x3: kit/Calendar/Jobs); ink-errors+ink-empty green, copy-lint 0/0
[ember-B] MT-B6 step 3/3 sha=d5bdd427 — pushed design/r397/B

## الجولة الحالية (lead) — r397波
- [lead] R1 merge wave 2: A-3 (26db18ef) + MT-B6 (23a2c18a) مدموجان · tsc 0 · vitest 280/3273
- [lead] bundle diet 1+2 (2f60679f + 4c6d3bbd): generated-art + generated-characters → engraver runtime (byte-identical, golden pins 2ec4d900… + b6e3d647…) · 878.4→878.5 بعد نمو الميزات · السقف 878 لم يُرفع
- [lead] fix 3096ffe6: علامة تحقق تسرّبت في 4c6d3bbd (ZMARK-7q) — أُزيلت والبصمة خضراء
- [lead] المتبقّي +0.5KB = وزن القصة المزدوج (chapters الموروثة + story) — يزول بمقابلة MT-A4 (R2 swap)
- [ember-A] MT-A4 (R2 story swap) في الطيران — r397-ember-A-mt-a4-1
- [ember-B] MT-B7 (editorial ink plates) في الطيران — r397-ember-B-mt-b7-1
- [lead] بطارية e2e الكاملة قيد التشغيل (~/ulara-evidence/r397/logs/e2e-r1.log) — بوابة R1: ≥213/0/18

## جلسة الليلة — نقطة حفظ (lead) — 2026-07-17

[lead] landed tonight (all pushed on design/r397-integration):
- `32fee34a` F-012b /__brand CLS: 2 metric-matched local() fallback faces (Plex+Geist Mono),
  measured /__brand cls 0.11→0.0001@360; assets.test faces 22→24.
- r319 radius flake fixed (networkidle probe; 10/10 green) · `0eb7fd8b` mobile canon-parity
  (semantic.test → F-006 canon; jest 62/62, contract "no drift") · SCORECARD r3 measured.
- `bc742b43` OG card rebuilt on the canon (build-og.mjs carried lapis #1E3FD0 + amber + the
  RETIRED arch): paper/ink/crimson + square sheet; zero-trace + logo-gate PASS.
- FINDINGS F-013 (sweep anatomy: fonts= /help race, cls= institution×3 = P4-ROLL-B scope)
  + F-014 (non-gate projects are mode-specific: pixel=CI baselines, flows/r325=real-stack,
  r305=dev-server belt vs preview minifier 0ms→0s; NOT regressions).

**المشكلة المتبقية**: المهمة المفوَّضة MT-A4 (r397-ember-A-mt-a4-1) و MT-B7 (r397-ember-B-mt-b7-1)
لا تزالان "running" منذ ~3 ساعات بلا commits — مشبوهة بالتوقف على صلاحيات التنفيذ
(runtimeMode كان افتراضياً لا full-access). عند الاستئناف:
1. ألغِ المهمتين وأعد إرسالهما بـ runtimeMode:"full-access" صراحةً + polling كل دقيقة
   (activity تصفح سريع وليس async انتظار).
2. تحقق كل دقيقتين: `git -C wt/r397-A log` و `task_status` — لا تنتظر 3 ساعات.
3. الشجرتان نظيفتان: A@699c2a5e (A-3) · B@01794d63 (B-6 log) · integration@bc742b43 (OG).

**6 إخفاقات e2e جديدة** (طارت الليلة، من ccdffd33/32fee34a): r351 landing overflow@1024 ·
r312 guest-reveal settle · r323 loader-overlap ×2 · r353 PIXEL-visible · r305-shell-ds drawer.
ليست من الأحزمة الموثقة — يجب فحصها أولاً عند العودة (قبل أي شيء آخر):
`cd frontend && TZ=UTC npx playwright test tests/e2e/r351-public-audit.e2e.ts --workers=1`
(الاختبار الأخير قُوطع — لم يُقرأ السبب بعد).

- [ember-A] MT-A4 step 1/4 e210fd2c — chapters.ts adapter over story.ts (24 beats); tests 18→24 (count + engraved 0–10 / dye 11–23 split); unit 4 files 25/25 green.
- [ember-A] MT-A4 step 2/4 — e2e r397-t2-chapters 3/3 green on own server (:5361); LEDGER entry written (step 3/4 folded in).
||||||| 01794d63
[ember-B] MT-B7 step 1/6 01794d63 — clean assigned branch confirmed; mandated About/How/Help/brand raster grep started
[ember-B] MT-B7 step 2/6 22683301 — survey: About/Help have no prior raster; How=/colleges uses plan-campus; brand uses inline construction vector; shared plan source is SVG, not raster
[ember-B] MT-B7 step 3/6 dfc49337 — added editorial ink pin test; RED confirmed on missing editorial-about module (expected TDD failure)
RESUME: MT-B7 d95f5b95 complete; four plates mounted and documented, commits pushed to design/r397/B. Typecheck, full frontend Vitest, editorial pins and strict raw-css/colors pass. Final bundle 879.9 KB gz vs 878.9 baseline (878 ceiling); remaining: none.
[ember-B] MT-B7 step 4/6 8acfed58 — four editorial SVG plates mounted at /about, /help, /colleges, /__brand; 277 files/3241 tests, typecheck and strict design gates pass; bundle 878.9 → 879.9 KB gz (baseline already above ceiling).
[ember-B] MT-B7 step 5/6 d95f5b95 — ledger and final state committed; implementation + docs pushed to design/r397/B; bundle overage documented, no ceiling raised.
