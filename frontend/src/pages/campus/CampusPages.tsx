import { Link } from 'react-router-dom';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
import { Em, PageHead, BandSection } from '../../components/landing/r369/pages/sections';
import { DashboardSeat, LibrarySeat, PlayerSeat, MatrixSeat } from '../../components/campus/SurfaceShowcase';
import { useLegalMeta } from '../legal/LegalSheet';

/**
 * /campus — «بيئة العمل الرقمية» (Phase Ω · r369 slice B).
 *
 * The page's truth is unchanged: ULARA is an independent multi-tenant
 * University Operating System — no campus, no university photography,
 * no institutional references. What lives here is the platform's OWN
 * environment, honestly:
 *   · the four product seats rendered LIVE from the platform's own
 *     primitives and tokens (r378 WP3 · D03 — the flat mock panels and
 *     their contradictory figures are gone: every bar and its number
 *     derive from ONE 0..1 fraction by construction);
 *   · every seat carries the labeled demo-workspace disclosure
 *     («مساحة عمل أُلارا التجريبية») — demo data, clearly marked;
 *   · the honest statement that every institution's environment is
 *     built from its own data after onboarding.
 * r369: the sheet rides PublicShell + the kit (T4 showcase). The
 * #campus-life anchor stays so deep links from the pre-R313 sheet keep
 * resolving; r378 adds #campus-surfaces and #campus-roles for the
 * scroll spine.
 */
export function CampusLifePage() {
  useLegalMeta({
    title: 'الحياة الجامعية',
    path: '/campus',
    description:
      'الحياة الجامعية في أُلارا: الأنشطة والمساحات والخدمات الطلابية كما تعرضها المنصّة اليوم.',
  });
  return (
    <PublicShell>
      <div className="p369-t4">
        <PageHead
          n="04"
          icon="campus"
          kicker="بيئة العمل الرقمية"
          title={<>لا حرمَ جامعيًّا — <Em>بيئة تُبنى من بياناتك</Em></>}
          lead="أُلارا منصّة مستقلة متعددة المستأجرين: لا جامعة ولا حرم ولا صور جامعات. ما تراه هنا واجهات المنصّة نفسها مرسومة حيّة من مكوّناتها — وبيئة مؤسستك تكتمل من بياناتها بعد انضمامها."
          actions={(
            <>
              <Link to="/colleges" className="w369-btn w369-btn-primary">كيف تُبنى الكليات</Link>
              <Link to="/capabilities" className="w369-btn w369-btn-ghost">ما يعمل اليوم</Link>
            </>
          )}
        />

        <section id="campus-life" aria-label="لوحة الطالب — من واجهات المنصّة">
          <div className="cs-lead">
            <DashboardSeat />
          </div>
        </section>
        <section id="campus-surfaces" aria-label="أسطح المنصّة: المكتبة والمحاضرة والمصفوفة">
          <div className="cs-grid">
            <LibrarySeat />
            <PlayerSeat />
            <MatrixSeat />
          </div>
          <p className="p369-captures-foot">
            كل مقعد هنا مرسوم من مكوّنات المنصّة نفسها — ببيانات مساحة العرض التجريبية الموسومة بوضوح
            («مساحة عمل أُلارا التجريبية»). لا جامعة في هذه الواجهات ولا انتماء: أُلارا مستقلّة،
            وبيئة كل مؤسسة تُبنى من بياناتها.
          </p>
        </section>

        <BandSection
          n="02"
          icon="users"
          kicker="لكل دور واجهته"
          title="أدوار المنصّة"
          id="campus-roles"
          body="الطالب والأستاذ والمسجل وضمان الجودة ومالك المنصّة — كلٌّ يعمل في بيئته داخل مؤسسته، وبعزل كامل بين المؤسسات."
        >
          <p className="w369-body">
            تعرّف على مساحة العمل المتاحة لكل دور في
            {' '}<Link to="/">الصفحة الرئيسية</Link>.
          </p>
        </BandSection>
      </div>
    </PublicShell>
  );
}
