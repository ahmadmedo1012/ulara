import { Link } from 'react-router-dom';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
import { Em, PageHead, BandSection } from '../../components/landing/r369/pages/sections';
import { DashboardSeat, LibrarySeat, PlayerSeat, MatrixSeat } from '../../components/campus/SurfaceShowcase';
import { useLegalMeta } from '../legal/LegalSheet';
import { Callout, FactRow, StickyToc } from '../public-kit/kit';
import '../../styles/public/public-editorial.css';
/* r424-a · A9 — world h1 rung (85px → 56px measured) + the rail
   retires below 1600px on this wide sheet (see sheet). */
import '../../styles/public/public-sheets-r424.css';
/* r424-a · A9 — the Em h1 rises word-by-word (rich kinetic contract). */
import { KineticHeading } from '../../components/kinetic/KineticHeading';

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
    title: 'بيئة العمل الرقمية',
    path: '/campus',
    ogImage: 'campus',
    description:
      'واجهات المنصّة نفسها مرسومة حيّة من مكوّناتها، وبيئة كل مؤسسة تُبنى من بياناتها بعد انضمامها.',
  });
  return (
    <PublicShell>
      <StickyToc
        label="محتويات الصفحة"
        items={[
          { id: 'campus-life', label: 'لوحة الطالب' },
          { id: 'campus-surfaces', label: 'أسطح المنصّة' },
          { id: 'campus-roles', label: 'أدوار المنصّة' },
        ]}
      />
      <div className="p369-t4">
        <PageHead
          n="04"
          icon="campus"
          kicker="بيئة العمل الرقمية"
          title={<KineticHeading>لا حرمَ جامعيًّا. بيئة <Em>رقمية</Em> تكتمل من بيانات مؤسستك</KineticHeading>}
          lead="أُلارا منصّة مستقلة متعددة المستأجرين: لا جامعة ولا حرم ولا صور جامعات. واجهاتها هنا حيّة ببيانات موسومة، وبيئة مؤسستك تكتمل من بياناتها."
          actions={(
            <>
              <Link to="/colleges" className="w369-btn w369-btn-primary">كيف تُبنى الكليات</Link>
              <Link to="/capabilities" className="w369-btn w369-btn-ghost">ما يعمل اليوم</Link>
            </>
          )}
        />
        <FactRow
          facts={[
            { n: '04', label: 'أسطح مرسومة حيّة', icon: 'campus' },
            { n: '05', label: 'أدوار، لكلٍّ واجهته', icon: 'users' },
          ]}
        />

        <section id="campus-life" aria-label="لوحة الطالب من واجهات المنصّة">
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
          <Callout icon="info" title="هذه لقطات من المنصّة نفسها">
            <p>
              كل مقعد هنا مرسوم من مكوّنات المنصّة ببيانات مساحة العرض التجريبية الموسومة بوضوح
              («مساحة عمل أُلارا التجريبية»). لا جامعة في هذه الواجهات ولا انتماء: أُلارا مستقلّة،
              وبيئة كل مؤسسة تُبنى من بياناتها.
            </p>
          </Callout>
        </section>

        <BandSection
          n="02"
          icon="users"
          kicker="لكل دور واجهته"
          title="أدوار المنصّة"
          id="campus-roles"
          body="الطالب والأستاذ والمسجل وأخصائي الجودة ومالك المنصّة: كلٌّ يعمل في بيئته داخل مؤسسته، وبعزل كامل بين المؤسسات."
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
