# r377 measure — أدوات Sub-agent A (القياس والاختبارات)

السجل الرئيسي: **`cls-before-after.json`** (جدول قبل/بعد لكل عرض + مواصفة الإصلاح الدقيقة F1–F5 + خطوات إعادة الإنتاج).

## الأداة
- `cls-probe.mjs` + `cls-probe.impl.mts` — قياس CLS على `/colleges/:id` و`/student/courses/:offeringId` بثلاثة عروض × ثلاثة تشغيلات. نفس Observer الـr376 (`layout-shift` مع استثناء `hadRecentInput`)، يسجّل مصادر الإزاحة مع أبعاد قبل/بعد، يأخذ عينات ارتفاع الهيكل `[aria-busy="true"]`، ويقيس الارتفاعات المحلولة.

## قاعدة الصدق (مهمة)
- **`reserveAlive` يجب أن تكون `true` وإلا فالخلية باطلة وتُرمى.** قبل اكتشاف الحقن بالمراقب، كانت جميع محاكاة الـreserve ملغاة (الـCSS كان يُحقن قبل وجود `documentElement` فيفشل بصمت). كل الملفات المحفوظة هنا تم التحقق منها: `reserveAlive` حقيقية.
- لا `<img>` في الصفحتين — لا يوجد حجز صور.
- WebKit/Firefox يُعيدان `cls: 0` = عدم دعم لا صفر إزاحة.

## المسح متعدد المحركات
- مجلدات `sweep-webkit/` و`sweep-firefox/` (12 مساراً عاماً × 14 خلية = 168 خلية لكل محرك). تشغيل معزول لكل مسار (`--workers=1`) لأن التشغيل المتعدد أسقط متصفحات الـsandbox مرتين.
- طبقات `route/*.json` هي الأدلة؛ الأرقام المجمّعة داخل `cls-before-after.json`.

## ملفات محفوظة (قائمت الأدلة)
- `cls-before.json` — الحالة كما وُجدت (501).
- `cls-content.json` — بعد إصلاح الـfixtures، بدون حجز.
- `cls-after-sim.json` — بعد الحجز (reserve.css حيّ 18/18).
- `cls-after-sim-ib.json` — الحجز + `inline-block` على القيمة (طلاب فقط).
- `cls-sim-vw-live.json` — إثبات تثبيت غطاء الإقلاع (alive=6/6).
- `reserve.css` — مواصفة الإصلاح مُطبّقة harness-side (لا تُنشر في الـfrontend).
- `sweep-fixture-fix.json` — إثبات إغلاق 46 خطأً 501 (46→0).
