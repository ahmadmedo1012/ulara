# r392 «الانسياب والتناغم» — خطة الجولة

> الأمر: كل زر له أثر · تنقّل أملس بلا قفزات مفاجئة · أشكال وأنماط متناغمة ·
> خلفيات موجودة وجميلة متصلة لا متقطعة. الجولة تُنفَّذ على فرع
> `wip/r392-ui-flow` ثم PR إلى `main`.

## 1. ما قاسته الجولة (الفحص قبل العمل — لا عمل أعمى)

| الملاحظة | الدليل المقاس |
|---|---|
| الأزرار العارية (`button` بلا صنف) تخرج بلا أي أثر تحويم/ضغط — `base.css` يعطيها `cursor` فقط | قاعدة `button` في `base.css` §base؛ سرد 625 مقعد `<button>` في `frontend/src` |
| دخول الصفحة في الصدفة الموثّقة `page-enter` 220ms بارتفاع 4px — سريع حدّ الالتباس | `polish.css` §r162 + توكنات R359 (`--motion-duration-short = --t-fast`) |
| غطاء الضيف (R313 D11) يظهر شاشة كريمية شبه فارغة ~0.9s ثم كشف ~0.7s — انتقال ثقيل وفارغ الإحساس | إطارات Playwright على بناء الإنتاج: `probe-nav-450ms.png` |
| شقّ لوني حاد بين شريط الترافيح وخلفية `/auth`: تدرج `--grad-band-violet` يبدأ ملوّناً عند حافته العلوية بينما الشريط فوقه كريمي | لقطة `login-1280-light` (خط أفقي عند ~y76) |
| حزم الهبوط تُقرأ كتل لونية منفصلة: كل حزمة تبدأ بتلوينها (30%) وتنتهي بـ`--bg` فتتشكّل درجات حادة بين الحزم، ومساحات واسعة شبه فارغة | لقطة `probe-landing-full-light.png` كاملة الصفحة |
| خلفية الصدفة الموثّقة لون مسطّح واحد (`--bg`) بلا أي عمق أو نَسَج | توكن `--w369-page-ground` + لقطة `student-dashboard-1280-light` |

## 2. المخرجات (كلها CSS، صفر أثر على العقود)

- **T1 — قاعدة التفاعل الشاملة** (`base.css`): أثر تحويم/ضغط افتراضي لكل
  `button` و`[role="button"]` في طبقة base — يخسر تلقائياً أمام أي قاعدة
  مُكوّن مخصصة، فيُغطي العارية فقط دون لمس المدروسة. غسل تحويم
  `color-mix(in oklch, var(--text) 5%, transparent)`، ضغط
  `scale(var(--press-scale))` مع حرّاس `:disabled`/`aria-disabled`،
  انتقالات خًصائص مسماة (لا `all`)، خروج اختياري `[data-press='off']`.
- **T2 — دخول الصفحة**: ارتفاع `page-enter` من 4px إلى 8px (لغة الانتقال
  المرجعية؛ المسافة تقرأ دون تباطؤ)، المدة تبقى توكنية
  (`--motion-duration-short`) — لا مدد ad-hoc خارج سلّم الحركة.
- **T3 — الأرضية المتصلة (وصفة التورّم)**: توكنات `--grad-band-*` تتحوّل من
  «ملوّن أعلى الحزمة → `--bg`» إلى «`--bg` → تلوين هادئ عند المنتصف (~40%) →
  `--bg`»: كل حافة حزمة تصبح بلون الخلفية فيزول الشقّ بين الحزم وبين
  الترافيح و`/auth`، ويبقى عمقٌ لوني داخل كل حزمة. القيم عبر
  `color-mix(in oklch, …)` على التوكنات (بوابة الألوان) وإعادة تأليف الليل
  على `[data-theme='dark']`.
- **T4 — أجواء الصدفة الموثّقة + استمرارية الدخول**: أرضية جوّ ثابتة
  (`position: fixed` داخل `.content::before`، `aria-hidden`، خلف المحتوى على
  `--z-behind`): غسل دافئ من أعلى-inline-start + نَسَج النقاط بشفافية
  ≤ 0.16 — صفر CLS، صفر أثر على الهندسة، الليل مؤلَّف لا معكوس.
- **T5 — إغناء غطاء الضيف**: أشرطة `.sx-bands` ترتدي التدرج الدافئ ونَسَج
  النقاط بدل الكريمي المسطّح — البنية والأزمنة (900ms/700ms، أسماء
  `guest-reveal-*`) كما هي؛ العقود في `r312`/`r353` لا تُمس.
- **T6 — تنظيف التناغم**: منع `transition: all` (خصائص مسماة فقط)، توحيد
  انتقالات المقاعد التي تحوّم دون انتقال (سرد `.w369-*` و`shell/*`).

## 3. القيود الملزمة (AGENTS.md + بوابات CI)

- لا قيم خام: ألوان/أنصاف أقطار/مسافات/حركة عبر التوكنات فقط
  (`check-colors --strict` · `check-raw-css --strict` · `check-motion-tokens`).
- الاختبارات قانون: عقود `r353` (شرائح pt-open، لا غطاء عند السكون، RM
  `display:none`) و`r312` (تتابع الغطاء/الكشف) و`PageTransition.test` تعمل
  كما هي — التغيير بصري في داخل نفس المقاعد.
- حركة RM تنهار إلى الصفر (أحزمة base.css قائمة — لا إعادة تفعيل تحت RM).
- حزم CSS فقط — سقف bundle (JS) لا يُمس؛ ميزانية drift للنقل 800KB لكل
  مسار والزيجات المسموحة هي سلّم التوكنات (قائمة KNOWN_DURATIONS_MS).
- البكسل: تغييرات السكون (T3/T4) تعيد رسم الخط الأساسي عبر
  `pixel-baseline.yml` (workflow_dispatch، `update=true`) ثم إيداع الأثر مع
  السبب — لا تحيين يدوي ولا توليد خارج العرض المثبّت.
- الدفع: `verify.sh --fast` أخضر قبل كل دفع؛ لا دفع مباشر إلى main؛ لا
  force-push.

## 4. تسلسل الإيداعات

1. `docs(r392): the round plan — measured findings and the flow/harmony scope`
2. `motion(r392): universal press/hover default for bare buttons`
3. `motion(r392): page-enter rises 8px; named-property transition hygiene`
4. `gfx(r392): continuous band grounds — the mid-band swell seam kill`
5. `gfx(r392): shell atmosphere ground + auth continuity`
6. `gfx(r392): guest cover wears the warm ground`
7. `docs(r392): round record + CHANGELOG`
8. `test(pixel): re-baseline the 48 shots to the r392 look`

## 5. التحقق

- محلي: `npm run lint` · `npm run typecheck` · `npm test` · بوابات التصميم
  الست · `tokens:check` · `verify-parity-export` · `check-bundle-size`.
- بصري: لقطات قبل/بعد على بناء الإنتاج (landing كاملة، auth، صدف الطالب،
  الضيف أثناء التنقل) — النتيجة في سجل الجولة.
- أخطاء لا يمكن تشغيلها محليًا تُذكر بصدق في الـPR (WebKit غائب في البيئة).
