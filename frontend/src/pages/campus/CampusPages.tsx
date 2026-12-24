import { Link } from 'react-router-dom';
import { usePublicFragmentHistory } from '../../hooks/usePublicFragmentHistory';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
import { Em, PageHead, BandSection } from '../../components/landing/r369/pages/sections';
import { DashboardSeat, LibrarySeat, PlayerSeat, MatrixSeat } from '../../components/campus/SurfaceShowcase';
import { useLegalMeta } from '../legal/LegalSheet';
import { Callout, FactRow, StickyToc } from '../public-kit/kit';
import '../../styles/public/public-editorial.css';
/* r424-a · A9 — world h1 rung (85px → 56px measured) + the rail
   retires below 1600px on this wide sheet (see sheet). */
import '../../styles/public/public-sheets-r424.css';
import '../../styles/public/terminal-public-entry.css';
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
 *     («مساحة عمل أُلارا») — demo data, clearly marked;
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
  usePublicFragmentHistory(true, '.p369-main :is(#campus-life, #campus-surfaces, #campus-roles)');
  return (
    <PublicShell presentation="terminal-showcase">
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
          title={<KineticHeading>بيئة جامعية <Em>رقمية</Em> من بيانات مؤسستك</KineticHeading>}
          lead="استكشف واجهات أُلارا ببيانات تجريبية. بعد انضمام مؤسستك، تُبنى مساحة عملها من بياناتها."
          actions={(
            <>
              <a href="#campus-life" className="w369-btn w369-btn-primary">شاهد نموذج لوحة الطالب</a>
              <Link to="/colleges" className="w369-btn w369-btn-ghost">كيف تُبنى الكليات</Link>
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

        <section id="campus-life" tabIndex={-1} aria-label="لوحة الطالب من واجهات المنصّة">
          <div className="cs-lead">
            <p className="campus-preview-caption">مساحة عمل أُلارا · بيانات تجريبية</p>
            <DashboardSeat />
          </div>
        </section>
        <section id="campus-surfaces" aria-label="أسطح المنصّة: المكتبة والمحاضرة والمصفوفة">
          <div className="cs-grid">
            <LibrarySeat />
            <PlayerSeat />
            <MatrixSeat />
          </div>
          <Callout icon="info" title="عروض حيّة من مكوّنات أُلارا">
            <p>
              هذه هي المكوّنات المستخدمة في المنصّة. الأسماء والأرقام هنا من «مساحة عمل أُلارا»
              الموسومة «عيّنة»، ولا تمثّل أيّ جامعة أو شريك.
            </p>
          </Callout>
        </section>

        <BandSection
          n="02"
          icon="users"
          kicker="لكل دور واجهته"
          title="أدوار المنصّة"
          id="campus-roles"
          body="يعمل الطالب والأستاذ والمسجّل وأخصائي الجودة ضمن نطاق مؤسستهم وصلاحياتهم. أمّا مالك المنصّة فله واجهة لإدارة المنصّة ومؤسساتها."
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
