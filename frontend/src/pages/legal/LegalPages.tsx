/**
 * LegalPages — R320 §D (c2-LEGAL) · the six policy sheets.
 *
 * /legal/privacy [L-01] · /legal/terms [L-02] · /legal/cookies [L-03]
 * /legal/accessibility [L-04] · /legal/security [L-05] · /legal/data [L-06]
 *
 * THE LAW (PAGES-GAP §6, binding): every sentence is written FROM the
 * code's actual behavior — the REAL storage inventory (§2), the REAL
 * auth mechanics, the REAL hosting + AI-provider story — never from a
 * template of a company we are not. No GDPR/ISO/SOC claims anywhere
 * (none are certified). Every unknown legal fact carries the visible
 * `[يُستكمل قبل الإطلاق]` marker AND a mirrored row in
 * docs/redesign/r320/LEGAL-TODO.md (rows 1-18) — the two can never
 * drift apart. Arabic display strings carry no tashkeel; Latin runs
 * (keys, cookie names, routes) ride dir=ltr mono <bdi> runs.
 */
import { Link } from 'react-router-dom';
import {
  CodeRun,
  LegalCell,
  LegalSectionBar,
  LegalSheet,
  PendingTag,
  useLegalMeta,
} from './LegalSheet';
import { Callout } from '../public-kit/kit';
import { LegalAlsoSee } from './LegalSheet';
/* r424-a · A5 — document scrollbar under Lenis (scoped :has(.lg)). */
import '../../styles/public/public-chrome-r424.css';

/** The suite's build stamp — LEGAL-TODO row 9's interim rule: the build
 * stamps the REAL date the pages land; a pre-launch review pass
 * re-stamps at launch. */
export const LEGAL_UPDATED = '2026-10-27';

/** The belt's honesty vocabulary for the security page — the shipped
 * controls the unit belt sweeps for, so a copy edit that drops one is
 * a deliberate act (edit this list IN THE SAME COMMIT, with the page). */
export const SECURITY_MARKER_KEYS = ['argon2', '12-72', '15m', '7d', '403', 'CSP'] as const;

/* ═══ [L-01] سياسة الخصوصية ═════════════════════════════════════════ */

export function PrivacyPage() {
  useLegalMeta({
    title: 'سياسة الخصوصية',
    path: '/legal/privacy',
    ogImage: 'legal',
    description: 'ما تجمعه منصّة أُلارا من بيانات، ولماذا، وأين تُخزَّن، وحقوقك، مكتوبة من سلوك المنصّة الفعلي لا من قوالب.',
  });

  return (
    <LegalSheet
      title="سياسة الخصوصية"
      lede="هذه الصفحة تصف ما تجمعه أُلارا فعلًا، مكتوبة من سلوك المنصّة كما هو اليوم.
بلا مبالغة وبلا وعود؛ وما لا نعرفه بعد نكتبه بوضوح: [يُستكمل قبل الإطلاق]."
      updated={LEGAL_UPDATED}
      icon="shield"
    >
      <LegalSectionBar index={1} title="ما الذي نجمعه" id="privacy-collect" />
      <LegalCell>
        <p className="lg-p">
          عند إنشاء حساب نجمع <strong>البريد الإلكتروني، الاسم الأول والأخير، الدور</strong> (طالب أو أستاذ أو مسجل عام…)
          ولون الصورة الرمزية وحروفها الأولى. للطالب: الكلية والقسم والسنة الدراسية ورقم التسجيل. وللأستاذ: المسمّى الأكاديمي.
        </p>
        <p className="lg-p">
          <strong>كلمة المرور لا تُخزَّن نصًا أبدًا</strong>: تُحوَّل عند إنشائها إلى تجزئة عبر خوارزمية <CodeRun>argon2</CodeRun>.
        </p>
        <p className="lg-p">
          وما تكتبه داخل المنصّة يُخزَّن مع حسابك: الرسائل المباشرة والإشعارات، محادثاتك مع المساعد الأكاديمي،
          البحوث والمواد التي ترفعها، وإجاباتك في الاختبارات. وتحتفظ المنصّة بسجلّ تدقيق لعملياتها (من فعل ماذا ومتى).
        </p>
      </LegalCell>

      <LegalSectionBar index={2} title="لماذا نجمعه" id="privacy-why" />
      <LegalCell>
        <p className="lg-p">
          لغرض واحد: تشغيل منصّة تعليمية تجريبية. تسجيلك في المقررات، متابعة تقدّمك ومصفوفة إتقانك،
          الرسائل بينك وبين أساتذتك وزملائك، تصحيح الاختبارات، وحفظ موادك. لا نبيع بياناتك ولا نشاركها
          لأي غرض آخر، ولا نُشغّل أي أدوات تحليلات أو إعلانات.
        </p>
      </LegalCell>

      <LegalSectionBar index={3} title="أين يُخزَّن" id="privacy-where" />
      <LegalCell>
        <p className="lg-p">
          خدمة الويب تعمل على <strong>Vercel (fra1)</strong>، وقاعدة البيانات <CodeRun>PostgreSQL</CodeRun> مُدارة على
          <strong> Neon</strong>. الملفات المرفوعة (البحوث والمواد) تُخزَّن في مخزن يحدده المشغّل: قرص محلي، أو مخزن
          متوافق مع <CodeRun>S3</CodeRun>، أو داخل قاعدة البيانات نفسها. لا خوادم أخرى تُستقبل بياناتك.
        </p>
      </LegalCell>

      <LegalSectionBar index={4} title="مدة الاحتفاظ" id="privacy-retention" />
      <LegalCell>
        <p className="lg-p">
          الآليات الموجودة اليوم صريحة: رمز الوصول ينتهي خلال <CodeRun>15m</CodeRun> ورمز تحديث الجلسة خلال
          <CodeRun>7d</CodeRun>، وسجل قرارك على لافتة التخزين يبقى حتى تغيير قرارك.
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>
            سياسة الاحتفاظ الكاملة بالبيانات وطلب حذف الحساب <PendingTag />؛ وحتى ذلك الحين تُعامل جميع
            البيانات كبيانات عرض تجريبية.
          </p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={5} title="حقوقك" id="privacy-rights" />
      <LegalCell>
        <p className="lg-p">
          يمكنك تعديل بيانات ملفك من صفحتك داخل المنصّة، وتغيير كلمة مرورك في أي وقت (تُنهي التغييرة جلساتك
          على كل الأجهزة). ولطلب تصدير بياناتك أو حذف حسابك فالطريق اليوم هو قناة التواصل (القسم 08).
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>آلية تنفيذ التصدير والحذف ومدة الاستجابة <PendingTag />.</p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={6} title="الأطراف الثالثة" id="privacy-third-parties" />
      <LegalCell>
        <p className="lg-p">
          طرف واحد محتمل فقط: <strong>المساعد الأكاديمي</strong>. وهو ميزة اختيارية تعمل عبر مزوّد متوافق مع <CodeRun>OpenAI</CodeRun> يحدده المشغّل بالإعداد، ويُوسم المزوّد بصدق في الواجهة
          (<CodeRun>openai</CodeRun> أو <CodeRun>openrouter</CodeRun> أو <CodeRun>groq</CodeRun> حسب المضيف الفعلي).
          عند تعطيل المزوّد تعمل أداة محلية بسيطة داخل الخادم دون إرسال أي بيانات إلى الخارج.
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>المزوّد الفعلي المُعد في الإنتاج <PendingTag />، وشروط معالجة المزوّد لمحتوى المحادثات <PendingTag />.</p>
        </Callout>
        <p className="lg-p">
          غير ذلك: لا تحليلات، لا إعلانات، لا برامج تتبّع، ولا خطوط من خدمات خارجية؛ الصفحة تحمّل خطوطها من المنصّة نفسها.
        </p>
      </LegalCell>

      <LegalSectionBar index={7} title="ملفات تعريف الارتباط والتخزين المحلي" id="privacy-storage" />
      <LegalCell>
        <p className="lg-p">
          تكتب أُلارا على جهازك <strong>كوكي واحدًا</strong> (كوكي الجلسة <CodeRun>ulara_refresh</CodeRun>) و
          <strong>تسعة مفاتيح تخزين محلي</strong>: لكل مفتاح غرض معلن، والجدول الكامل مع ما يُحذف عند الرفض في <Link to="/legal/cookies" className="lg-link">صفحة التخزين المحلي</Link>.
        </p>
      </LegalCell>

      <LegalSectionBar index={8} title="التواصل" id="privacy-contact" />
      <LegalCell>
        <p className="lg-p">
          التسجيل المبكر من صفحة البداية هو قناة التواصل المتاحة حاليًا، ولا بريد عام في مرحلة الإطلاق
          التجريبي. التفاصيل في <Link to="/contact" className="lg-link">صفحة التواصل</Link>.
        </p>
      </LegalCell>

      <LegalSectionBar index={9} title="آخر تحديث" id="privacy-updated" />
      <LegalCell>
        <p className="lg-p">
          آخر تحديث لهذه الصفحة: <CodeRun>{LEGAL_UPDATED}</CodeRun>. تُراجع السياسة وتُختم من جديد قبل
          الإطلاق الفعلي وقبل أي تعديل جوهري.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/privacy" />

    </LegalSheet>
  );
}

/* ═══ [L-02] شروط الاستخدام ═════════════════════════════════════════ */

export function TermsPage() {
  useLegalMeta({
    title: 'شروط الاستخدام',
    path: '/legal/terms',
    ogImage: 'legal',
    description: 'شروط استخدام منصّة أُلارا التعليمية التجريبية: ما هي المنصّة وما ليست، وقواعد الحساب والمحتوى.',
  });

  return (
    <LegalSheet
      title="شروط الاستخدام"
      lede="شروط قصيرة وصادقة لمنصّة تجريبية: نقول ما هي أُلارا بالضبط، وما ليست، وما الذي نطلبه منك مقابل حسابك."
      updated={LEGAL_UPDATED}
      icon="file"
    >
      <LegalSectionBar index={1} title="ما هي أُلارا" id="terms-what" />
      <LegalCell>
        <p className="lg-p">
          أُلارا منصّة تعليمية تقنية مستقلّة. لا تنتمي إلى أيّ مؤسّسة تعليمية ولا تمثّلها؛
          وبيانات العرض داخلها تخصّ «مساحة عمل أُلارا التجريبية»: مساحة اصطناعية بالكامل لأغراض العرض، لا تحاكي أي جامعة.
        </p>
        <p className="lg-p">
          <strong>أُلارا ليست جامعة معتمدة ولا تمنح درجات</strong>: لا شهادات ولا صكوك أكاديمية، وما يظهر
          داخلها من كليات ومقررات ونتائج هو محتوى عرض تجريبي.
        </p>
      </LegalCell>

      <LegalSectionBar index={2} title="الحساب" id="terms-account" />
      <LegalCell>
        <p className="lg-p">
          كلمة المرور يجب أن تكون بين <CodeRun>12</CodeRun> و<CodeRun>72</CodeRun> محرفًا، وتُرفض الكلمات
          الشائعة المسجَّلة في قائمة المنع. أنت مسؤول عن حسابك وعمّا يُكتب منه.
        </p>
        <p className="lg-p">
          للتجربة ننشر <strong>حسابات اختبار</strong> على نطاق <CodeRun>@test.ly</CodeRun> بكلمة مرور واحدة
          معروفة، وهي حسابات عرض مكشوفة بتصميمها: لا تضع فيها أي بيانات حقيقية ولا تتوقع لها خصوصية.
        </p>
      </LegalCell>

      <LegalSectionBar index={3} title="المحتوى" id="terms-content" />
      <LegalCell>
        <p className="lg-p">
          ما ترفعه وتكتبه أنت (بحوثك، موادك، رسائلك) يبقى لك. وبيانات العرض (الجامعة التجريبية ومحتواها)
          اصطناعية بالكامل، والفصل بينهما موثّق في <Link to="/legal/data" className="lg-link">صفحة البيانات</Link>.
        </p>
      </LegalCell>

      <LegalSectionBar index={4} title="الخدمة كما هي" id="terms-as-is" />
      <LegalCell>
        <p className="lg-p">
          المنصّة تجريبية وتُقدَّم <strong>«كما هي»</strong>: قد تتغير الميزات أو تتوقف بعض الخدمات دون إشعار،
          ولا نقدّم أي ضمانات بشأن استمرارية الخدمة أو خلوّها من الأخطاء.
        </p>
      </LegalCell>

      <LegalSectionBar index={5} title="المشغّل والقانون الحاكم" id="terms-operator" />
      <LegalCell>
        <p className="lg-p">
          تُشغَّل أُلارا حاليًا كمشروع تقني تجريبي مستقل.
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>الهوية القانونية للمشغّل <PendingTag />، والقانون الحاكم لهذه الشروط <PendingTag />.</p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={6} title="تعديل الشروط" id="terms-changes" />
      <LegalCell>
        <p className="lg-p">
          قد نحدّث هذه الشروط مع تطوير المنصّة، وتاريخ آخر تحديث في أسفل الصفحة هو المرجع. آخر تحديث:
          {' '}<CodeRun>{LEGAL_UPDATED}</CodeRun>.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/terms" />

    </LegalSheet>
  );
}

/* ═══ [L-03] ملفات تعريف الارتباط والتخزين المحلي ══════════════════ */

/** The REAL storage inventory — PAGES-GAP §2, each row cited to its
 * writer. The table the cookies page is WRITTEN FROM: same keys, same
 * purposes, same purge story as the code. */
export const STORAGE_LEDGER = [
  { key: 'ulara.consent', purpose: 'قرارك على لافتة التخزين (موافق/أرفض)', kind: 'أساسي', purge: 'لا: هو القرار نفسه' },
  { key: 'ulara.consent.record', purpose: 'سجل القرار مع طابعه الزمني (JSON)', kind: 'أساسي', purge: 'لا' },
  { key: 'ulara-theme', purpose: 'اختيارك للمظهر: فاتح أو داكن أو النظام', kind: 'أساسي', purge: 'لا' },
  { key: 'ula-theme-profile', purpose: 'ذاكرة المظهر قبل تحميل الصفحة', kind: 'أساسي', purge: 'لا' },
  { key: 'ula-auth', purpose: 'جلسة الدخول: المستخدم ورمز الوصول القصير وسياق المؤسسة', kind: 'أساسي', purge: 'لا' },
  { key: 'ula-ui', purpose: 'طيّ الشريط الجانبي وآخر اللوحات المفتوحة (4 على الأكثر)', kind: 'تفضيل', purge: 'نعم' },
  { key: 'ula-doc-side-w', purpose: 'عرض اللوحة الجانبية في عارض المستندات', kind: 'تفضيل', purge: 'نعم' },
  { key: 'ula-academic-links', purpose: 'روابطك الأكاديمية التي تحفظها بنفسك، بياناتك أنت', kind: 'بيانات مستخدم', purge: 'لا: لا تُدمَّر أبدًا' },
  { key: 'ula-auth::probe', purpose: 'فحص توفر التخزين، يُكتب ويُحذف في اللحظة نفسها', kind: 'عابر', purge: 'ينظّف نفسه' },
] as const;

export function CookiesPage() {
  useLegalMeta({
    title: 'ملفات تعريف الارتباط والتخزين المحلي',
    path: '/legal/cookies',
    ogImage: 'legal',
    description: 'الكوكي الوحيد ومفاتيح التخزين المحلي التسعة التي تكتبها منصّة أُلارا: الجدول الكامل وما يُحذف عند الرفض.',
  });

  return (
    <LegalSheet
      title="ملفات تعريف الارتباط والتخزين المحلي"
      lede="هذه هي القائمة الكاملة لما تكتبه أُلارا على جهازك: كوكي واحد وتسعة مفاتيح تخزين محلي. لا شيء غيرها، ولا تحليلات ولا تتبّع."
      updated={LEGAL_UPDATED}
      icon="settings"
    >
      <LegalSectionBar index={1} title="المبدأ" id="cookies-principle" />
      <LegalCell>
        <p className="lg-p">
          كل التخزين المحلي يبقى على جهازك ولا يُرسل إلى الخادم إلا ما يلزم طلبك نفسه. لا نحمّل أي سكربتات
          تحليلات أو إعلانات أو تتبّع من أي طرف ثالث. الخطوط نفسها مستضافة داخل المنصّة.
        </p>
      </LegalCell>

      <LegalSectionBar index={2} title="جدول المفاتيح" id="cookies-table" />
      <LegalCell>
        <div className="lg-table-wrap">
          <table className="lg-table">
            <caption className="lg-table-caption">مفاتيح التخزين المحلي التي تكتبها المنصّة: القائمة كاملة</caption>
            <thead>
              <tr>
                <th scope="col">المفتاح</th>
                <th scope="col">الغرض</th>
                <th scope="col">الصنف</th>
                <th scope="col">الحذف عند الرفض</th>
              </tr>
            </thead>
            <tbody>
              {STORAGE_LEDGER.map((row) => (
                /* R321 §A4 — data-label feeds the ≤767 card
                 * transformation (legal.css §5): each td names its
                 * column so the mono ::before can carry the label when
                 * the thead is re-seated as per-row card lines. */
                <tr key={row.key}>
                  <td className="lg-table-key" dir="ltr" data-label="المفتاح">{row.key}</td>
                  <td data-label="الغرض">{row.purpose}</td>
                  <td data-label="الصنف">{row.kind}</td>
                  <td data-label="الحذف عند الرفض">{row.purge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="lg-p">
          «يُحذف عند الرفض» تعني: عند الضغط على «أرفض» في لافتة التخزين تُمسح مفاتيح التفضيلات التي تعيد
          المنصّة اشتقاقها تلقائيًا، بينما تُترك بياناتك أنت كما هي (التفصيل في القسم 04).
        </p>
      </LegalCell>

      <LegalSectionBar index={3} title="الكوكي الوحيد" id="cookies-the-cookie" />
      <LegalCell>
        <p className="lg-p">
          كوكي واحد فقط: <CodeRun>ulara_refresh</CodeRun>، يحمل رمز تحديث الجلسة بسمات <CodeRun>httpOnly</CodeRun>
          (لا تقرؤه سكربتات الصفحة) و<CodeRun>sameSite=strict</CodeRun>، ومحصور في المسار <CodeRun>/api/v1/auth</CodeRun>،
          وينتهي خلال <CodeRun>7d</CodeRun> مع دوران الرمز. حذفك له من المتصفح يعني تسجيل خروجك من هذا الجهاز.
        </p>
      </LegalCell>

      <LegalSectionBar index={4} title="الرفض وما يحدث عنده" id="cookies-reject" />
      <LegalCell>
        <p className="lg-p">
          عند الرفض تُحذف مفاتيح التفضيلات <CodeRun>ula-ui</CodeRun> و<CodeRun>ula-doc-side-w</CodeRun>،
          وكلاهما تُعيد المنصّة اشتقاقه من قيمه الافتراضية عند الحاجة فلا يتعطل شيء. ويُحفظ قرار الرفض نفسه
          حتى لا تُسأل في كل زيارة.
        </p>
        <p className="lg-p">
          أما <CodeRun>ula-academic-links</CodeRun> (روابطك الأكاديمية المحفوظة) <strong>فلا يُمس أبدًا عند
          الرفض</strong>: بياناتك التي كتبتَها بنفسك تبقى ملكك، والرفض لا يدمّر محتوى المستخدم. وكذلك تبقى
          جلسة الدخول واختيار المظهر وذاكرته.
        </p>
      </LegalCell>

      <LegalSectionBar index={5} title="المتصفح" id="cookies-browser" />
      <LegalCell>
        <p className="lg-p">
          يمكنك في أي وقت مسح التخزين المحلي والكوكيز من إعدادات متصفحك. أدوات المنصّة نفسها لا تحتاج
          أكثر من الجدول أعلاه لتعمل من جديد.
        </p>
      </LegalCell>

      <LegalSectionBar index={6} title="آخر تحديث" id="cookies-updated" />
      <LegalCell>
        <p className="lg-p">
          آخر تحديث لهذه الصفحة: <CodeRun>{LEGAL_UPDATED}</CodeRun>. الجدول يُحدَّث في الوقت نفسه مع أي مفتاح
          جديد يضيفه التطوير.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/cookies" />

    </LegalSheet>
  );
}

/* ═══ [L-04] بيان إمكانية الوصول ═══════════════════════════════════ */

export function AccessibilityPage() {
  useLegalMeta({
    title: 'بيان إمكانية الوصول',
    path: '/legal/accessibility',
    ogImage: 'legal',
    description: 'ما تطبّقه منصّة أُلارا فعلًا لإمكانية الوصول: لوحة مفاتيح، تقليل الحركة، تباين، وما لم يُقيَّم بعد.',
  });

  return (
    <LegalSheet
      title="بيان إمكانية الوصول"
      lede="هذا البيان يذكر ما يشحنه التطبيق فعلًا اليوم، ولا يدّعي اجتياز أي معيار رسمي قبل أن يحدث."
      updated={LEGAL_UPDATED}
      icon="users"
    >
      <LegalSectionBar index={1} title="ما نطبّقه اليوم" id="a11y-ships" />
      <LegalCell>
        <ul className="lg-list">
          <li>الاتجاه: الواجهة من اليمين إلى اليسار (<CodeRun>rtl</CodeRun>) من الأساس، لا كطبقة مترجمة.</li>
          <li>روابط «تخطَّ إلى المحتوى» في كل سطح، وترتيب تنقّل منطقي بلوحة المفاتيح مع حلقات تركيز ظاهرة.</li>
          <li>أرضية لمس لا تقل عن <CodeRun>44px</CodeRun> للأهداف التفاعلية على الشاشات الصغيرة.</li>
          <li>احترام إعداد «تقليل الحركة» في النظام: تنهار الحركات إلى ظهور هادئ.</li>
          <li>بوابات تباين تعمل ضمن فحوص التكامل المستمرة على الحالتين الفاتحة والداكنة.</li>
          <li>اقتران خطّي <CodeRun>IBM Plex Sans Arabic</CodeRun> للنص و<CodeRun>Geist Mono</CodeRun> للأرقام والرموز.</li>
        </ul>
      </LegalCell>

      <LegalSectionBar index={2} title="الحدود المعروفة" id="a11y-limits" />
      <LegalCell>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>
            لم يُجرَ تقييم رسمي لإمكانية الوصول بعد، ومستوى الالتزام المستهدف (مثل <CodeRun>WCAG 2.1 AA</CodeRun>)
            <PendingTag />. لا نعلن اجتياز معيار لم نُختبر عليه رسميًا.
          </p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={3} title="الإبلاغ عن عائق" id="a11y-report" />
      <LegalCell>
        <p className="lg-p">
          إن واجهت عائقًا فأخبرنا عبر <Link to="/contact" className="lg-link">قناة التواصل</Link>، فوصف الخطوة
          والمتصفح يساعدنا على الإصلاح أسرع.
        </p>
      </LegalCell>

      <LegalSectionBar index={4} title="آخر تحديث" id="a11y-updated" />
      <LegalCell>
        <p className="lg-p">
          آخر تحديث لهذه الصفحة: <CodeRun>{LEGAL_UPDATED}</CodeRun>.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/accessibility" />

    </LegalSheet>
  );
}

/* ═══ [L-05] الأمن والإفصاح المسؤول ════════════════════════════════ */

export function SecurityPage() {
  useLegalMeta({
    title: 'الأمن والإفصاح المسؤول',
    path: '/legal/security',
    ogImage: 'legal',
    description: 'الضوابط الأمنية المطبَّقة فعلًا في منصّة أُلارا: تجزئة كلمات المرور، دوران الجلسات، الحدود، وما لا ندّعيه.',
  });

  return (
    <LegalSheet
      title="الأمن والإفصاح المسؤول"
      lede="قائمة الضوابط التي يشحنها النظام فعلًا. لا شهادات ولا اعتمادات، ولا ندّعي ما ليس لدينا."
      updated={LEGAL_UPDATED}
      icon="lock"
    >
      <LegalSectionBar index={1} title="الضوابط المطبَّقة" id="sec-controls" />
      <LegalCell>
        <ul className="lg-list">
          <li>كلمات المرور تُجزَّأ بـ <CodeRun>argon2</CodeRun>، وسياستها <CodeRun>12-72</CodeRun> محرفًا مع قائمة منع للكلمات الشائعة.</li>
          <li>رمز وصول قصير (<CodeRun>15m</CodeRun>) ورمز تحديث (<CodeRun>7d</CodeRun>) يدور عند كل تجديد، وتغيير كلمة المرور يُبطل جلسات كل الأجهزة فورًا.</li>
          <li>رمز التحديث في كوكي <CodeRun>httpOnly</CodeRun> بسمة <CodeRun>sameSite=strict</CodeRun> محصور في <CodeRun>/api/v1/auth</CodeRun>، فلا يستطيع أي سكربت في الصفحة قراءته.</li>
          <li>تحديد معدل المحاولات لكل عنوان IP، وقفل الحساب مؤقتًا بعد المحاولات الفاشلة المتكررة.</li>
          <li>الأذونات تُفرض في الخادم لكل مسار حسب الدور والقدرة: الوصول المرفوض يعيد <CodeRun>403</CodeRun> من الخادم نفسه، لا من الواجهة فقط.</li>
          <li>رؤوس سياسة أمان المحتوى (<CodeRun>CSP</CodeRun>) تُرسل مع الصفحة.</li>
        </ul>
      </LegalCell>

      <LegalSectionBar index={2} title="ما لا ندّعيه" id="sec-no-claims" />
      <LegalCell>
        <p className="lg-p">
          لا شهادة <CodeRun>ISO</CodeRun> ولا <CodeRun>SOC</CodeRun> ولا اعتماد <CodeRun>GDPR</CodeRun>؛ لا يوجد
          أي منها اليوم ولا نضع شعاراتها. إن أُضيف اعتماد فعلًا يومًا ما فسيُعلن هنا مع وثيقته.
        </p>
      </LegalCell>

      <LegalSectionBar index={3} title="الإفصاح المسؤول" id="sec-disclosure" />
      <LegalCell>
        <p className="lg-p">
          إن رصدت ثغرة فبلّغنا عبر <Link to="/contact" className="lg-link">قناة التواصل</Link>، فنقدّر الإبلاغ
          المسؤول ونتعامل معه بجدّية.
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>سياسة الإفصاح التفصيلية (النطاق ومدة الاستجابة والملاذ الآمن) <PendingTag />.</p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={4} title="آخر تحديث" id="sec-updated" />
      <LegalCell>
        <p className="lg-p">
          آخر تحديث لهذه الصفحة: <CodeRun>{LEGAL_UPDATED}</CodeRun>.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/security" />

    </LegalSheet>
  );
}

/* ═══ [L-06] البيانات وبيانات العرض ════════════════════════════════ */

export function DataPage() {
  useLegalMeta({
    title: 'البيانات وبيانات العرض',
    path: '/legal/data',
    ogImage: 'legal',
    description: 'الفصل بين البيانات الاصطناعية المبذورة وبياناتك الحقيقية داخل منصّة أُلارا التجريبية.',
  });

  return (
    <LegalSheet
      title="البيانات وبيانات العرض"
      lede="صفحة واحدة تفصل بين نوعين من البيانات داخل أُلارا: بيانات العرض الاصطناعية، وبياناتك الحقيقية التي كتبتها أنت."
      updated={LEGAL_UPDATED}
      icon="layers"
    >
      <LegalSectionBar index={1} title="ما الذي نجمعه: النوعان" id="data-types" />
      <LegalCell>
        <p className="lg-p">
          <strong>بيانات مبذورة اصطناعية بالكامل:</strong> «مساحة عمل أُلارا التجريبية» بكلياتها ومقرراتها
          وخططها الدراسية، والمستخدمون التجريبيون وحسابات الاختبار <CodeRun>@test.ly</CodeRun> ونتائجهم؛
          كلها وُلدت من سكربت البذرة لأغراض العرض ولا تمثّل أي شخص أو مؤسسة حقيقية.
        </p>
        <p className="lg-p">
          <strong>بياناتك الحقيقية:</strong> ما تدخله أنت عند التسجيل (بريدك واسمك وملفك الأكاديمي)، وما
          تكتبه أو ترفعه داخل المنصّة: رسائلك، بحوثك، موادك، إجاباتك.
        </p>
      </LegalCell>

      <LegalSectionBar index={2} title="كيف تعرف الفرق" id="data-ledger" />
      <LegalCell>
        <p className="lg-p">
          سجلّ القدرات <Link to="/capabilities" className="lg-link">«ما يعمل اليوم»</Link> يفصل بصدق بين ما
          يعمل حقيقة وما هو محاكاة أو قيد التطوير. والمبدأ نفسه يسري على البيانات: ما لم يُذكر أنه حقيقي
          فهو عرض تجريبي.
        </p>
      </LegalCell>

      <LegalSectionBar index={3} title="أين تُخزَّن ومدة الاحتفاظ" id="data-retention" />
      <LegalCell>
        <p className="lg-p">
          النوعان في المكان نفسه: خدمة الويب على <strong>Vercel (fra1)</strong> وقاعدة <CodeRun>PostgreSQL</CodeRun>
          على <strong>Neon</strong> (التفصيل في <Link to="/legal/privacy" className="lg-link">سياسة الخصوصية</Link>).
        </p>
        <Callout icon="clock" title="ما لم يُستكمل بعد">
          <p>تُعامل جميع البيانات كبيانات عرض تجريبية حتى استكمال سياسة الاحتفاظ <PendingTag />.</p>
        </Callout>
      </LegalCell>

      <LegalSectionBar index={4} title="الأطراف الثالثة" id="data-third" />
      <LegalCell>
        <p className="lg-p">
          المساعد الأكاديمي وحده قد يغادر الخادم (مزوّد متوافق مع <CodeRun>OpenAI</CodeRun> حسب الإعداد، أو
          أداة محلية عند تعطيله)، والتفصيل في سياسة الخصوصية. لا تحليلات ولا إعلانات.
        </p>
      </LegalCell>

      <LegalSectionBar index={5} title="آخر تحديث" id="data-updated" />
      <LegalCell>
        <p className="lg-p">
          آخر تحديث لهذه الصفحة: <CodeRun>{LEGAL_UPDATED}</CodeRun>.
        </p>
      </LegalCell>
          <LegalAlsoSee current="/legal/data" />

    </LegalSheet>
  );
}
