# r382 — LEDGER (A · WEB)

السجل الحي لمسار الويب. كل سطر يحمل SHA أو رقمًا مقاسًا.

| # | البند | الدليل |
|---|---|---|
| 1 | A1: المُحدِّد القديم `h1.hro-title` كان انتهاءً فارغًا — الانتهاء 12,423ms (أصلي 12,422) لا زمن رسم | مقاس 3 مرات: 12,423 / 12,421 / 12,461ms؛ `evidence/slow3g-before-after.md` + `evidence/throttle-stale-selector.json` |
| 2 | A1: المُحدِّد الصحيح `h1.w369-h1` (مصدر `frontend/src/components/landing/r369/index.tsx:517`) — رسم حقيقي 5,882ms بهامش 6,118ms تحت ميزانية 12,000ms الثابتة | مقاس مرتين: 5,884 / 5,882ms (`/`), 7,340 / 7,341ms (`/auth`), 8,325 / 8,541ms (`/student/courses`)؛ `evidence/throttle.json` (0 نتيجة، خروج 0) |
| 3 | A1: تثبيت — صفر تطابق في DOM ← `STALE_SELECTOR` وخروج 2 (بنية تحتية) لا زمن رسم؛ فشل حقيقي (تطابق > 0) يبقى `PAINT_TIMEOUT` خروج 1 | مُختبَر الفرعان: الصحيح خروج 0 · القديم المؤقت خزنة `noMatch: true` والخروج 2 (`PIPESTATUS:2`)؛ الميزانية لم تُمس |
| — | بوابات الالتزام: tsc frontend/backend خروج 0 · vitest ‏244 ملف / 2,955 اختبار ناجح (`TZ=UTC`) · بناء frontend خروج 0 · zero-trace خروج 0 · copy-lint خروج 0 (386 ملف، 0 مخالفات) | مقاس في الشجرة قبل الالتزام الأول |

NEXT: A2 Lighthouse محلي على 3 عناوين ثم A3 شريحة الكثافة (`scripts/audit/p4/sweep.ts --mode slice`) — البيانات الحية على `wip/r382-web`.
