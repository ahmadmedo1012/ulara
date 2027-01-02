import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  GraduationCap, Award, Users2, Clock, Star,
  Code, Database, Palette, Languages, Briefcase,
  type LucideIcon, Globe
} from 'lucide-react';
import { ErrorState, Skeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { PageFrame, PageHeader, FilterBar } from '../../components/patterns';
/* R359 (A3) — the sheet grammar: the KPI band of real payload counts +
 * the framed catalog section replace the §B2 SectionBar register (the
 * roster exemplar's recomposition). The thumb-card grid keeps its
 * anatomy inside the frame; level/certificate states ride the flat
 * sg-flag chip (never tinted Badges). */
import { SheetSection, KpiBand, SheetEmpty } from '../../components/patterns';
import { useMoocs, type MoocCourse } from '../../hooks/useResources';
import { formatInt, formatNum } from '../../utils/numbers';
import { matchesNormalizedQuery } from '../../lib/search';
import { countAr } from '../../lib/format';
/* R305 DS: the shared student vocabulary + this family's refinements. */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-supplemental.css';
/* R319 (c3-S1): the sheet system — the §B2 component anatomy + the
 * academic family's harmonics (the mooc thumb-cards' hairline re-seat). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';
import { useTenantWords } from '../../hooks/useTenantWords';

const moocIcon = (cat: string): LucideIcon => {
  if (cat === 'prog') return Code;
  if (cat === 'data' || cat === 'db') return Database;
  if (cat === 'design') return Palette;
  if (cat === 'lang') return Languages;
  if (cat === 'business') return Briefcase;
  return GraduationCap;
};

/** Arabic labels for the API level enum (audit 0-d — the raw English
 *  value used to render in the badge). Unknown values fall back to the
 *  raw string isolated in a bdi. */
const LEVEL_LABEL: Record<string, string> = {
  BEGINNER: 'مبتدئ',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'متقدم',
};

function levelLabel(level: string): ReactNode {
  const known = LEVEL_LABEL[level];
  if (known) return known;
  return <bdi>{level}</bdi>;
}

/** Shape-matched loading skeleton for the external-course card grid
 *  (audit 0-d P2 — bare spinner where thumb cards fit). */
function MoocGridSkeleton() {
  return (
    <div className="grid-3" aria-busy="true" aria-live="polite">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div className="thumb-card" key={i} aria-hidden>
          <div className="thumb-card-image mooc-card-image">
            <Skeleton width={48} height={48} rounded="var(--r-lg)" />
          </div>
          <div className="thumb-card-body">
            <Skeleton width="80%" height={16} />
            <Skeleton width="50%" height={12} />
            <div style={{ marginTop: 'var(--sp-3)' }}>
              <Skeleton width="70%" height={12} />
            </div>
            <div style={{ marginTop: 'var(--sp-3)' }}>
              <Skeleton width="100%" height={36} rounded="var(--r-md)" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MoocCard({ m, index }: { m: MoocCourse; index: number }) {
  const Cmp = moocIcon(m.category);
  // One-shot confirmation pulse when the student opens the registration
  // page (the authored moment): the CTA acknowledges the action while
  // the external tab opens. Pure feedback — no state is faked.
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div className="thumb-card mooc-card" style={{ '--cc-i': index } as CSSProperties}>
      <div className="thumb-card-image mooc-card-image">
        <span>
          <Icon icon={Cmp} size={32} strokeWidth={1.6} />
        </span>
      </div>
      <div className="thumb-card-body">
        <div className="thumb-card-title" title={m.title}>{m.title}</div>
        <div className="thumb-card-sub" title={m.organization}>{m.organization}</div>

        <div className="mooc-card-meta">
          <span><Icon icon={Clock} size={16} aria-hidden /> <bdi>{m.durationHours}س</bdi></span>
          <span><Icon icon={Star} size={16} strokeWidth={2.2} aria-hidden /> <bdi>{m.rating}</bdi></span>
          <span><Icon icon={Users2} size={16} aria-hidden /> <bdi>{formatNum(m.enrolled)}</bdi></span>
        </div>

        {/* R359 — the level/certificate states ride the flat hairline
            flag (status as content, never a tinted Badge fill). */}
        <div className="flex items-center justify-between" style={{ marginTop: 'var(--sp-2)' }}>
          <span className="sg-flag">{levelLabel(m.level)}</span>
          {m.hasCertificate && (
            <span className="sg-flag"><Icon icon={Award} size={16} aria-hidden /> شهادة</span>
          )}
        </div>

        {/* Real external course page when the record has one —
            otherwise no dead CTA. */}
        {m.externalUrl ? (
          <a
            className={`btn primary mooc-cta${confirmed ? ' confirmed' : ''}`}
            href={m.externalUrl}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`فتح صفحة التسجيل في «${m.title}» على موقع ${m.organization}`}
            onClick={() => setConfirmed(true)}
          >
            سجّل الآن
          </a>
        ) : null}
      </div>
    </div>
  );
}

export default function MoocPage() {
  const words = useTenantWords();
  /* r416 (role-workspaces audit): the hook now returns the server
   * envelope — `rows` is the loaded page (≤50), `meta.total` is the
   * catalog's true size. The KPI and the counted-results line read
   * the true total; the grid keeps rendering the loaded slice with an
   * honest cap note when more rows exist beyond the take (the r184
   * books contract — the loaded slice must never present itself as
   * the whole catalog). */
  const { data, isPending, isError, error, refetch } = useMoocs();
  const rows = useMemo(() => data?.data ?? [], [data]);
  const total = data?.meta.total ?? rows.length;
  const capped = total > rows.length;

  /* Client-side search over the loaded catalog — title + organization,
     through the shared Arabic-aware normalizer (the same foldings the
     global search applies). No new hooks, no server round-trip. */
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return rows;
    return rows.filter(
      (m) => matchesNormalizedQuery(m.title, q) || matchesNormalizedQuery(m.organization, q),
    );
  }, [rows, query]);
  const searching = query.trim().length > 0;

  /* R359 — the band's honest numerals: the catalog size, the distinct
   * categories actually present, and the courses that carry a
   * certificate — all derived from the same payload the grid renders. */
  const categoryCount = useMemo(
    () => new Set(rows.map((m) => m.category)).size,
    [rows],
  );
  const certificateCount = useMemo(
    () => rows.filter((m) => m.hasCertificate).length,
    [rows],
  );

  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PageHeader icon={Globe}
        eyebrow={words.students}
        title="دورات خارجية"
        keepDescription description={words.provider ? 'دورات من منصّات تعليم عالمية وبرامج تدريبية معتمدة. التسجيل يتم على موقع المنصّة نفسها.' : 'دورات من منصّات تعليم عالمية وبرامج تدريبية معتمدة. التسجيل يتم على موقع المنصّة نفسها.'}
      />

      {isPending ? (
        <SheetSection title="الدورات المتاحة">
          <MoocGridSkeleton />
        </SheetSection>
      ) : isError ? (
        <SheetSection title="الدورات المتاحة">
          <ErrorState error={error} onRetry={() => refetch()} />
        </SheetSection>
      ) : !rows.length ? (
        /* R359: the empty catalog is the sheet's reserved-but-empty
           region — the hairline placeholder frame. */
        <SheetSection title="الدورات المتاحة">
          <SheetEmpty
            code="NO-COURSES"
            title="لا توجد دورات خارجية مرتبطة"
            desc={words.provider ? 'تربط إدارة المركز دورات Coursera ودورات edX المعتمدة بدوراتك؛ راجع المرشد لمعرفة المعتمد هذه الدفعة.' : 'تربط إدارة المؤسسة دورات Coursera ودورات edX المعتمدة بمقرّراتك؛ راجع المرشد الأكاديمي لمعرفة المعتمد هذا الفصل.'}
          />
        </SheetSection>
      ) : (
        <>
          {/* R359 — the KPI band: real counts from the loaded catalog. */}
          <KpiBand
            items={[
              {
                label: words.provider ? 'دورات مرتبطة بدوراتك' : 'دورات مرتبطة بمقرّراتك',
                /* r416: the true catalog size from the server envelope —
                   the loaded ≤50 slice understated the board before. */
                value: total,
              },
              {
                label: 'فئات معرفية على الكتالوج',
                value: categoryCount,
              },
              {
                label: 'دورات بشهادة إتمام',
                value: certificateCount,
              },
            ]}
          />

          <FilterBar
            search={{
              value: query,
              onChange: setQuery,
              placeholder: 'ابحث بالعنوان أو الجهة…',
            }}
          />

          {/* R359 — the catalog sheet: the counted-results line rides
              the head rule's aside slot (the settled total, and the
              filtered subset while searching — live under aria). */}
          <SheetSection
            title="الدورات المتاحة"
            aside={(
              <p className="r305s-meta-row" aria-live="polite" style={{ margin: 0 }}>
                <span className="r305s-chip r305s-chip--accent">
                  <span className="r305s-chip-dot" aria-hidden />
                  {searching ? (
                    <bdi>{formatInt(filtered.length)} من {formatInt(rows.length)} دورة معروضة</bdi>
                  ) : (
                    <bdi>{countAr(total, ['دورة خارجية واحدة', 'دورتان خارجيتان', 'دورات خارجية', 'دورة خارجية'])}</bdi>
                  )}
                </span>
              </p>
            )}
          >
            {capped && !searching && (
              /* r416: the honest cap disclosure — the board holds more
                 rows than the take; the loaded slice is not the whole. */
              <p className="r305s-meta-row" role="note">
                تُعرض أول {formatInt(rows.length)} دورة من {formatInt(total)} — توسيع اللوحة قيد التطوير.
              </p>
            )}
            {searching && filtered.length === 0 ? (
              /* R359: the no-hits search answer is the hairline
                 placeholder frame. */
              <SheetEmpty
                code="NO-MATCH"
                title="لا نتائج مطابقة للبحث"
                desc="جرّب كلمة أقصر، أو ابحث باسم الجهة التي تقدّم الدورة."
              />
            ) : (
              <div className="grid-3 mooc-grid">
                {filtered.map((m, i) => <MoocCard key={m.id} m={m} index={i} />)}
              </div>
            )}
          </SheetSection>
        </>
      )}
    </PageFrame>
    </div>
  );
}
