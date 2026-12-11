# SUBAGENT-A-VISUAL — المراجعة البصرية والهندسة الاستجابة (الجولة 2، r415)

التاريخ: 2026-12-11 · الفرع: `agent/deepai/visual-engineering-20261211` · شجرة العمل: `deepai-visual-wt`

المنهجية: خادم Vite للشجرة نفسها على `:5313` (المنفذ 5312 محجوز بخادم
قديم عمره 15 ساعة يخدم الشجرة الرئيسية — لم يُمَس) + ناقل التجهيزات
الهرمي (`tests/e2e/fixtures/mock-transport.ts`) عبر سكربت قياس مستخدم
مرة واحدة (tsx + playwright-core، chromium-1255). مصفوفة الالتقاط:
`/`, `/auth`, `/student/dashboard` (بذر `STUDENT_USER`), `/404` ×
{375×812, 1440×900} × {light, dark} — 16 إطارًا في
`frontend/tests/quality/visual/evidence/` (التزام M1: `4b9d9ce4`).
كل قيمة أدناه قياس حيّ بـ getComputedStyle/‎getBoundingClientRect —
لا قياس مُختلَق.

ملاحظة انحراف عن مكتوب المهمة: مشروع Playwright باسم `quality` **لا
وجود له** في `playwright.config.ts` (r413)، والملف
`tests/quality/shared/public-surface-baselines.quality.ts` غير موجود.
يُعالَج ذلك في M4 بإضافة مشروع `quality` إضافيّ لا يمسّ المشاريع
القائمة.

## النتائج

### F1 · MEDIUM · مُصلَح في M3 — أرضية ارتفاع سطر العربية under-floor على عنوان /404
- route: `/404` · viewport: 375 و1440 · theme: light وdark (النتيجة واحدة)
- selector: `h1.p369-h1` (القاعدة: `.p369-t5.p369-t5-err .p369-h1` في `styles/errors.css`)
- measured: fs 28px/lh 31.4px (نسبة 1.12) @375 · fs 46.1px/lh 51.6px (نسبة 1.12) @1440
- expected: أرضية أركابي `max(dsLh, 1.35×fs)` (AGENTS §6)
- fix: `line-height: var(--lh-tight)` → `var(--lh-normal)` (‎1.4، أقرب درج tokenي
  ≥1.35). قيد عقد r397 أعيد قياسه بعد الإصلاح: y للـCTA عند 1440×900 =
  826.16 → ≈852 < 900 (يبقى داخل الطيّة). /404 ليست ضمن صفحات الـpixel
  الاثنتي عشرة → صفر أثر على صور الـpixel المرجعية.

### F2 · MEDIUM · مُصلَح في M3 — قيمة line-height خام وأرضية under-floor على عنوان الشريط العلوي
- route: `/student/dashboard` (كل صفحات القشرة) · viewport: 375 و1440 · theme: الاثنتان
- selector: `.has-shell .topbar-title` (القاعدة في `styles/layout.css` ‎≈711)
- measured: fs 16px/lh 19.2px (نسبة 1.2) @375 · fs 32px/lh 38.4px (نسبة 1.2) @1440
- expected: أرضية 1.35 + حظر القيم الخام خارج أوراق الـtokens (AGENTS §6)
- fix: `line-height: 1.2` → `var(--lh-normal)`. مسألة القشرة لا تتغيّر
  (64px). ⚠️ إجراء مطلوب من المُكامِل: قيعان الـpixel لصفحات
  `student-dashboard` و`teacher/admin/quality/owner-dashboards` (390 و1280
  × سماتين) ستُزاح ~1.6px — تعيد التوليد عبر سير عمل `pixel-baseline.yml`
  المثبّت على المُصيّر المرجعي (هي ملك المُكامِل، لم أقمَسها).

### F3 · INFO · مُثبَت سليم — «الفراغ الميت» في قسم الحكاية صفحة الهبوط هو أثر التقاط لا عيبًا
- route: `/` · viewport: 375 · theme: light/dark
- selector: `section.w2-journey.r4-story` → `.w2-story-track` (ارتفاع 1272px) → `.w2-story-stage` (913px)
- measured: لقطة fullPage تُظهر شريطًا فارغًا ~600px؛ برفع إبار حقيقي
  (منحنى تمرير 25–85% من المسار) تُصيَر بطاقتا «قبل/بعد أُلارا»
  بمحتواهما الكامل — القسم مثبّت (pinned) وfullPage لا يمرّر السكرول.
- fix: لا شيء — يوثَّق لأن أي مراجعة أقراط لقطة-كاملة ستراه مجددًا.

### F4 · INFO · مُثبَت سليم — توسيط لسان الـCTA الثابت على الهاتف
- route: `/` · viewport: 375 · theme: light
- selector: `a.w2-sticky-cta` (56px، بعد data-past-hero)
- measured: صندوق النص 768.9→797.9 داخل شريط 756→812 — فجوة علوية
  12.9px وسفلية 14.1px (توسيط سليم؛ انطباع «القصّ» في اللقطة كان
  هامش الحبر وليس clipping).

### F5 · INFO · مُثبَت سليم — حلقات التركيز تصل بعد انتقالها، ليست مفقودة
- route: `/student/dashboard` · viewport: 375 و1440 · theme: light
- selector: `button.topbar-mobile-toggle`, `a.nav-item`
- measured (لوحة مفاتيح Tab حقيقية، بعد استقرار الانتقال): outline
  `solid 2px rgb(37,64,217)` + box-shadow `--w-ring` الملكي المزدوج
  (`0 0 0 3px #FBF6EC, 0 0 0 5px #2540D9`). قراءة 0px الأولى كانت
  توقيتَ انتقال (قاعدة rest في base.css تنمو إلى الحلقة عمدًا —
  r392). قاعدة عقد r305 (`outlineStyle !== 'none'`) محفوظة.

### F6 · DEFERRED — مسار العقد · نسبة 1.18 على عنوان الهبوط الضخم
- route: `/` · viewport: 375 و1440 · selector: `h1.w2-hero-title`
- measured: fs 63.8/lh 75.2 @375 · fs 135.4/lh 159.7 @1440 (نسبة 1.18 = `--w-lh-display`)
- السبب: درج العرض في عقد WORLD (`tokens/world-contract.css`) — تعديله
  قرار تصميمي يملكه قائد التصميم، لا إصلاحًا تحت المهمة. مذكور في
  HANDOFF المُكامِل.

### F7 · LOW · مُثبَت سليم — صفر فيض أفقي على مستوى المستند
- measured: `scrollWidth == clientWidth` (375 و1440) على المسارات الأربعة
  والسمتين. العناصر «الجارحة» كلها داخل مقصّات مقصودة (SVG الهبوط داخل
  overflow-hidden، الدرج الخارج عن الشاشة، قراءة المؤشر على ‎-9971px).

### F8 · LOW · مُثبَت سليم — قانون التتبّع الصفري
- measured: `letter-spacing: normal` (0) على كل العناوين المُعايَنة
  (`w2-hero-title`, `w2-section-title`, `topbar-title`, `p369-h1`) — القانون محفوظ.

## الملفات المُعدَّلة في M3 (لا مسار محمي فيها)
- `frontend/src/styles/errors.css` — F1
- `frontend/src/styles/layout.css` — F2
- `frontend/tests/quality/visual/lh-floor-css.test.ts` — حجّة vitest (jsdom) لقاعدتي الإصلاح

## إجراءات المُكامِل المطلوبة
1. إعادة توليد قيعان الـpixel بعد F2 (انظر أعلاه).
2. إن رُئيّ خفض نسبة العرض 1.18 (F6): قرار عقد من قائد التصميم.
