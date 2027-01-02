import {
  Wallet, Building2, Phone, Mail, ArrowLeft, Info, Megaphone, MapPin,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Skeleton } from '../../components/primitives/States';
import { PageFrame, PageHeader, RowList, RowItem } from '../../components/patterns';
/* R359 (A3) — the sheet grammar: every region below the masthead is a
 * framed SheetSection (explicit index + Latin caption + Arabic title)
 * on the head rule. The Card wrappers + §B2 SectionBars retire; the
 * RowList steps + the fact/contact rows keep their anatomy inside the
 * frames. NO KpiBand here — the page deliberately renders no figures
 * (the money-path honesty contract below). */
import { SheetSection } from '../../components/patterns';
import { Icon } from '../../components/Icon';
import { useAuthStore } from '../../stores/auth.store';
import { useMyProfile } from '../../hooks/useResources';
import { toast } from '../../lib/toast';
/* R319 C1-C — visible-text hygiene on the identity row's data value
   (§B2): placeholder test names / revision codes never render as the
   student's faculty. */
import { sanitizeInstitutionName } from '../../utils/display-text';
/* R305 DS: the shared student vocabulary + this family's refinements. */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-supplemental.css';
/* R319 (c3-S2): the sheet system — the §B2 anatomy + the family's
 * harmonics (the copper disclosure rail keeps its r305s-next pin). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';

/* r405 — the family's header CTA touch floor (pointer-independent). */
import '../../styles/student/student-touchfloor.css';
import { useTenantWords } from '../../hooks/useTenantWords';
/**
 * Honest financial-affairs landing.
 *
 * The platform's data model has no Fee / Payment / Invoice entities (the
 * backend exposes no fee endpoints), and the university does not publish
 * fee amounts for local students — so this page deliberately renders no
 * card / checkout form and no figures: a fake money path would mislead
 * students about what they owe. The money-path quality pass therefore
 * targets honest identity states (loading / error + retry), bidi-isolated
 * contact runs, tabular numerals, and a clear "what to do today" path.
 */
export default function PaymentPage() {
  const words = useTenantWords();
  const user = useAuthStore((s) => s.user);
  const profile = useMyProfile();
  const fullName = user ? `${user.firstName} ${user.lastName}` : '—';
  const universityId = profile.data?.student?.universityId ?? null;
  const facultyName = sanitizeInstitutionName(profile.data?.student?.faculty?.name) || null;

  // There is deliberately no checkout flow to confirm (see docblock) —
  // the page's one action needing success feedback is a retry that
  // recovers the student's data after a failed load.
  const hadLoadError = useRef(false);
  useEffect(() => {
    if (profile.isError) hadLoadError.current = true;
    else if (profile.isSuccess && hadLoadError.current) {
      hadLoadError.current = false;
      toast.success('تم تحميل بياناتك الدراسية من الخادم.', { title: 'تمّ التحديث' });
    }
  }, [profile.isError, profile.isSuccess]);

  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PageHeader icon={Wallet}
        eyebrow={words.students}
        title="الشؤون الماليّة"
        description={words.provider ? 'حالة رسوم التدريب وكيفيّة سدادها.' : 'حالة رسومك الجامعيّة وكيفيّة سدادها.'}
        /* R342-08 — the header CTA pair (the D11/D8 measured seat;
           the phone band hides the topbar «اسأل AI» ≤920, D6): the
           university-services family's siblings — «دليل الجامعة»
           (the registrar facts) and «دليل الحرم
           الجامعيّ» (where to find the office). The in-section
           «المجتمع الجامعيّ» link keeps its seat in §05. */
        actions={words.provider ? undefined : (
          <>
            <Link to="/student/university" className="btn primary sm">
              <Icon icon={Building2} size={16} />
              دليل الجامعة
            </Link>
            <Link to="/student/map" className="btn ghost sm">
              <Icon icon={MapPin} size={16} />
              دليل الحرم الجامعيّ
            </Link>
          </>
        )}
      />

      {/* [01] — the identity facts (loading/error honest, mono LTR runs). */}
      <SheetSection title="بياناتك">
        <div className="grid-3" style={{ gap: 'var(--sp-3)' }}>
          <FactRow label="الاسم" value={fullName} />
          <FactRow label={words.provider ? 'رقم المتدرّب' : 'الرقم الجامعيّ'} value={universityId} mono pending={profile.isPending} />
          {!words.provider && <FactRow label="الكلّيّة" value={facultyName} pending={profile.isPending} />}
        </div>
        {profile.isError && (
          <div className="fact-error" role="alert">
            <Icon icon={Info} size={16} />
            <span>تعذّر تحميل بياناتك الدراسية من الخادم.</span>
            <button type="button" className="btn ghost sm" onClick={() => profile.refetch()}>
              إعادة المحاولة
            </button>
          </div>
        )}
      </SheetSection>

      {/* [02] — the honest fees disclosure: the page's ONE emphasized
          region rides the copper rail (.r305s-next) inside the frame. */}
      <SheetSection title="حالة الرسوم">
        <div className="r305s-next r305p-rail">
          <p className="text-sm text-muted" style={{ margin: 0, lineHeight: 'var(--lh-loose)' }}>
            {words.provider ? 'تكامل الدفع الإلكترونيّ مع نظام خزينة المركز قيد التطوير، والمنصّة لا تعرض أيّ مبالغ تقديريّة. رصيدك الفعليّ وسجلّ سدادك مصدرهما مكتب الشؤون الماليّة — حتّى ذلك الحين، خُطواتك اليوم:' : 'تكامل الدفع الإلكترونيّ مع نظام الخزينة الجامعيّة قيد التطوير، والمنصّة لا تعرض أيّ مبالغ تقديريّة. رصيدك الفعليّ وسجلّ سدادك مصدرهما مكتب الشؤون الماليّة — حتّى ذلك الحين، خُطواتك اليوم:'}
          </p>
        </div>
      </SheetSection>

      {/* [03] — the checklist is the RowList it always wanted to be:
          three honest, non-fake steps. Only the row with a REAL
          destination is a whole-row link (the community board); the
          other two are guidance whose target is the contacts card
          below and your own wallet — no invented checkout, no fake
          deep links. */}
      <SheetSection title="خطواتك اليوم" pad="none">
        <RowList aria-label="خطوات السداد اليوم">
          <RowItem
            leading={
              <span style={{ color: 'var(--accent)' }} aria-hidden>
                <Icon icon={Building2} size={18} />
              </span>
            }
            title="راجع مكتب الشؤون الماليّة"
            meta={words.provider ? 'في مركزك، أو تواصل معه عبر القنوات أدناه' : 'في كلّيّتك، أو تواصل معه عبر القنوات أدناه'}
          />
          <RowItem
            leading={
              <span style={{ color: 'var(--accent)' }} aria-hidden>
                <Icon icon={Wallet} size={18} />
              </span>
            }
            title={words.provider ? 'أحضر رقمك أو بطاقتك كمتدرّب' : 'أحضر رقمك الجامعيّ أو بطاقتك الجامعيّة'}
            meta="عند المراجعة أو السداد"
          />
          <RowItem
            to="/community"
            leading={
              <span style={{ color: 'var(--accent)' }} aria-hidden>
                <Icon icon={Megaphone} size={18} />
              </span>
            }
            title="تابع مواعيد الرسوم وإعلانات الإدارة الماليّة"
            meta={words.provider ? 'تُنشر على لوحة مجتمع المركز' : 'تُنشر على لوحة المجتمع الجامعيّ'}
          />
        </RowList>
      </SheetSection>

      {/* [04] — the office block: contacts + hours on the sheet's 7:5
          lateral division (one hairline between them at desktop). */}
      <SheetSection title={words.provider ? 'مكتب الشؤون الماليّة بالمركز' : 'مكتب الشؤون الماليّة بالجامعة'}>
        <div className="sg-split">
          <div className="flex-col gap-3">
            <ContactRow icon={Phone} label="الهاتف" value="+218 23 762659" mono />
            <ContactRow icon={Phone} label="هاتف بديل" value="+218 23 762882" mono />
            <ContactRow icon={Mail} label="البريد الإلكترونيّ" value="info@demo.ulara.ly" mono />
            <ContactRow icon={Building2} label="العنوان" value="مساحة عمل أُلارا · عيّنة" />
          </div>
          <div>
            <span className="sg-label">ساعات العمل</span>
            <div className="flex-col gap-2" style={{ marginBlockStart: 'var(--sp-2)' }}>
              <div className="list-row">
                <div className="list-row-body">
                  <div className="list-row-title">الأحد إلى الخميس</div>
                  <div className="list-row-sub">من 9:00 صباحاً حتى 2:00 مساءً</div>
                </div>
              </div>
              <div className="list-row">
                <div className="list-row-body">
                  <div className="list-row-title">الجمعة والسبت</div>
                  <div className="list-row-sub">إجازة أسبوعيّة</div>
                </div>
              </div>
            </div>
            <p className="text-xxs text-subtle" style={{ marginBlockStart: 'var(--sp-3)', lineHeight: 1.6 }}>
              {words.provider ? 'أوقات الدوام المعتمدة من الإدارة. قد تتغيّر خلال فترات الاختبارات والإجازات الرسميّة.' : 'الساعات المعتمدة من الإدارة. قد تتغيّر خلال فترات الاختبارات والإجازات الرسميّة.'}
            </p>
          </div>
        </div>
      </SheetSection>

      {/* [05] — where the official announcements actually live. */}
      <SheetSection title="إعلانات الإدارة الماليّة">
        <p className="text-sm text-muted" style={{ padding: 'var(--sp-3) 0' }}>
          {words.provider ? 'الإعلانات الرسميّة الخاصّة بالرسوم والمواعيد تُنشر على لوحة مجتمع المركز.' : 'الإعلانات الرسميّة الخاصّة بالرسوم والمواعيد تُنشر على لوحة المجتمع الجامعيّ.'}
        </p>
        <Link to="/community" className="btn primary sm">
          <Icon icon={ArrowLeft} size={16} />
          {words.provider ? 'فتح مجتمع المركز' : 'فتح المجتمع الجامعيّ'}
        </Link>
      </SheetSection>
    </PageFrame>
    </div>
  );
}

function FactRow({
  label, value, mono, pending,
}: { label: string; value: string | null; mono?: boolean; pending?: boolean }) {
  return (
    <div className="fact-tile">
      <span className="text-xxs text-subtle">{label}</span>
      {pending ? (
        <Skeleton width="62%" height={14} />
      ) : value === null ? (
        <span className="text-sm" title="غير متوفّر حاليّاً">—</span>
      ) : mono ? (
        <bdi dir="ltr" className="font-mono text-sm">{value}</bdi>
      ) : (
        <span className="text-sm" title={value}>{value}</span>
      )}
    </div>
  );
}

function ContactRow({ icon, label, value, mono }: {
  icon: typeof Building2; label: string; value: string; mono?: boolean;
}) {
  return (
    <div className="list-row">
      <div className="metric-icon" style={{ color: 'var(--accent)' }}>
        <Icon icon={icon} size={16} />
      </div>
      <div className="list-row-body">
        <div className="list-row-title">{label}</div>
        <div className="list-row-sub">
          {mono ? <bdi dir="ltr" className="font-mono">{value}</bdi> : value}
        </div>
      </div>
    </div>
  );
}
