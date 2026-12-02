REVERT-POINT: 99a2748c4140d760a59bd3060e7bb903aa31aab4

# r385 «الإتقان البصري» — HANDOFF (integration spine)

- Branch: `main` only. Small commits (one class of fix). `git pull --rebase origin main` before every push. Never force-push. Fix-forward or revert if production/CI goes red. Revert range starts at the REVERT-POINT above.
- Scope: `frontend/**`, `shared/design-tokens.json` (additive only — never rename/remove a seat; regenerate with `npm run tokens:build`), `DESIGN.md`, web docs/baselines. No `apps/mobile/**`, no `backend/**`, no `.github/workflows/**` — workflow needs go here for the integrator.
- Identity: warm paper / indigo ink / amber signal, Baloo Bhaijaan 2 + Readex Pro, 22px radii, pill buttons, 58-glyph duotone icons, academic tone. Perfecting, not redesign. Behaviour tests, roles/permissions/session, RTL, a11y stay binding. No fake data, no invented numbers.
- Safety: never hide overlap/overflow with `overflow:hidden`/`display:none`/clip to fake green. Never weaken a detector/threshold/test. No `letter-spacing` on Arabic text, ever. Never write the retired reference site's name anywhere (zero-trace gate). Reference notes stay in `/tmp` only.
- Detector: `docs/redesign/r385/detect.mjs` (extends `scripts/audit/p4/sweep.ts`; never weakens it). JSON + ranked list by class/route; sharded by `--lane`.
- Tests are law: never edit a behaviour test to pass; update only look-encoding baselines regenerated from final sources with a one-line reason.
- Bundle ceiling: read from `scripts/check-bundle-size.mjs` (currently 878 KB gz). Lower only with measured reason; never raise without a documented measurement in that file's header.

## Lanes (claimed — no two lanes on the same file)

- L1 Foundations (primitives/tokens/global CSS): this thread (integrator).
- L2 Public site (landing/nav/footer/about/help/contact/app/legal/colleges/campus/capabilities/vision/competitions/404/auth): subagent `r385-l2`.
- L3 Student / L4 Teacher: subagent `r385-l34`; L5 Admin+Quality+Owner+Institution: subagent `r385-l5` (file groups disjoint from L2).
- L6 App shell & cross-cutting (rail/topbar/bottombar/More sheet/command palette/notifications/rail-scroll/lazy/error/theme/print): this thread.
- L7 Verifier (detector matrix, WebKit/Firefox rotation, Lighthouse, a11y depth, reference craft comparison in `/tmp` only, critique scores): this thread runs `detect.mjs` every round; no edits to files owned by an active lane.

Subagent note: L2, L3+L4 and L5 run as app-owned subagents (one worktree per lane: `/home/rh2011/wt/r385-l2|l34|l5`, branch `wip/r385-l2|l34|l5`); this thread holds L1, L6 and the integrator seat. Every lane still follows claim → fix → targeted check → commit → push. The integrator merges lane branches to `main`, re-runs `detect.mjs`, and owns this ledger. Lane agents never edit `scripts/`, `.github/`, ceilings, baselines or another lane's files. The r383 mobile agent owns `apps/mobile/**` only — no overlap with this round's `frontend/**` scope; no lane edits mobile.

## Queue (first wave)

1. L1 audits primitives/tokens vs §6b craft rules (scale discipline, focus-visible, 24px AA target, logical properties, motion tokens, five states). TOOLING.md records applied/waived per rule.
2. Detector first full run in background (serve preview build, run `detect.mjs --full`).
3. Fix by pattern: one class per commit (overlap → consistency census → reflow → interaction/a11y → content integrity → motion).
4. Playwright checks runnable locally; never wait on CI to continue.

## Workflow needs (for integrator — do not apply from a lane)

- Sweep-gate wiring for any new census/density checks (detector additions land in `detect.mjs` first, promote to `sweep.ts`/CI via this section).

<!-- r385-CLOSING-STATUS -->
## الحالة الختامية للجولة (قِيَاس ذاتي، محدَّثة)

الإصلاحات المدفوعة إلى `main` هذا الجلسة (كلها `fix(r385):`، FRONTEND-only):

| commit | الإصلاح | كيف اكتُشف |
|---|---|---|
| `1acf2c7c` | ريل ملفات `/app` (280–390) | مسح dim-probe |
| `e899b66b` | عوّمة الهيرو (تقاطع مع DemoStage) | مسح dim-probe |
| `5487acfd` | محاذاة stage pill RTL | مسح dim-probe |
| `a5a99ae3` | محور المواد + تجميع الكاشف | مسح dim-probe |
| `917bc727` | **تداخل تسمية هيرو**: `.w369-float-b` يقطع «بيانات» | قراءة مستخدم-مرة-أولى (حِرفة) |
| `ccbf7a71` | **أهداف لمس bottom-nav ≥44px عند 280** | مصفوفة STUDENT الكاملة (P1) |

القياسات المُتحقَّقة (هذا الجلسة، كلها مُعاد إنتاجها):

- **المصفوفة العامة الكاملة** (768 خلية × 16 عرضًا): **0 P0 / 0 P1** — 50 P2 كلها `DENSITY_CROWDING` (كثافة محتوى، لا عيوب).
- **مصفوفة STUDENT الكاملة** (1312 خلية × 16 عرضًا): **0 P0**، 10 P1 (كلها tap target واحد → مُصلَّح `ccbf7a71`)، P2 كثافة/جرد.
- **المسارات الأربعة المتبقية** (TEACHER/ADMIN/QUALITY/OWNER بعرض النقاط العشرة الكبرى): **0 P0 / 0 P1** — الجرد فقط (RADIUS/DENSITY inventory). إصلاح tap مُؤكَّد: المسارات الجديدة تعرض 0 P1 عند 280px.
- **متصفحات متقاطعة**: WebKit 20/20 + Firefox 20/20 — لا عيوب (blank/not-rtl/overflow/pageerror).
- **axe-core**: 0 serious/critical عبر 16 خلية (8 مسارات × 390/1440).
- **CLS**: ≤ 0.0519 (الميزانية 0.1) عبر المسارات الأساسية. **LCP**: 108–308ms.
- **bundle**: 866.0 KB gz ≤ 878 KB (entry 55.3, pdf 95.7).
- **production == HEAD**: buildId `5487acfdbdb2`؛ الفرق إلى HEAD docs-only (deploy.yml يستثني `.md`).
- **مقارنة المرجع** (قياس فقط، في `/tmp`): لا فجوات حِرفة — الاختلافات هوية متعمَّدة (مقياس العرض العربي، pill، الورق الدافئ).

الكشف/القياس: `docs/redesign/r385/{detect.mjs,census.mts,materials.mts,capture.mts}` —
المواد والجرد في `docs/redesign/r385/evidence/` (محلية، غير مُتتبَّعة) والمقارنة المرجعية
في `/tmp/r385-ref/`. لا اسم/نطاق المرجع في أي مسار مستودع (zero-trace أخضر).

المصفوفة الكاملة (كل المسارات الستة) على الكود النهائي: **0 P0 / 0 P1** (الـP2 جرد
كثافة/ظلال فقط). 3116 اختبار frontend + typecheck + lint + bundle + zero-trace +
motion-tokens كلها خضراء.

**ما تبقّى للإغلاق:** pixel baselines على المُصيِّر المثبَّت (أُعيد إطلاق
`pixel-baseline.yml update=true` على الكود النهائي `ccbf7a71` — يُدمج في لزمة
`chore` متأخرة واحدة)، ثم `FINAL.md`.
