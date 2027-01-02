/**
 * MasteryAtlas — the matrix page's cross-course map (r413 T4).
 *
 * Design brief (5 lines):
 * 1. One glance answers «where is my mastery?» across every course, not
 *    one course at a time.
 * 2. Each course is one 100% bar split by mastery level, so the shape of
 *    the bar IS the answer; the count rides inside a wide enough segment.
 * 3. The words are the encoding (legend + aria-label); colour only
 *    anchors the eye — the same contract as the heat cells below.
 * 4. Choosing a course jumps to its own heat block (real navigation,
 *    no new data, no new route).
 * 5. Phones stack the name above a full-width bar; nothing scrolls
 *    sideways and nothing is hidden.
 *
 * Data comes from the matrix payload the page already loads; the page's
 * own pending / error / empty states own the region around it.
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import { formatInt } from '../../utils/numbers';
import '../../styles/student/mastery-atlas.css';

interface AtlasCourse {
  courseId: string;
  courseName: string;
  concepts: ReadonlyArray<{ level: number; attempts: number }>;
}

type LevelKey = 'strong' | 'good' | 'weak' | 'poor' | 'untouched';

const LEVELS: ReadonlyArray<{ key: LevelKey; label: string; range: string; tone: string }> = [
  { key: 'strong', label: 'إتقان', range: '80%+', tone: 'ok' },
  { key: 'good', label: 'جيد', range: '60–80%', tone: 'good' },
  { key: 'weak', label: 'يحتاج مراجعة', range: '40–60%', tone: 'warn' },
  { key: 'poor', label: 'ضعف', range: '<40%', tone: 'bad' },
  { key: 'untouched', label: 'لم يُختبر', range: '', tone: 'none' },
];

/* the compact unit after the total (Arabic plural: 1 / 3–10 / 11+) */
function unit(n: number): string {
  if (n === 1) return 'مفهوم';
  if (n >= 3 && n <= 10) return 'مفاهيم';
  return 'مفهوماً';
}

/* the same thresholds the heat cells use (levelClass in MatrixPage) */
function bucket(level: number, attempts: number): LevelKey {
  if (attempts === 0) return 'untouched';
  if (level >= 0.8) return 'strong';
  if (level >= 0.6) return 'good';
  if (level >= 0.4) return 'weak';
  return 'poor';
}

export default function MasteryAtlas({
  courses,
  onJump,
}: {
  courses: ReadonlyArray<AtlasCourse>;
  onJump: (courseId: string) => void;
}) {
  const words = useTenantWords({ passive: true });
  const rows = courses
    .filter((c) => c.concepts.length > 0)
    .map((c) => {
      const counts: Record<LevelKey, number> = { strong: 0, good: 0, weak: 0, poor: 0, untouched: 0 };
      for (const k of c.concepts) counts[bucket(k.level, k.attempts)] += 1;
      return { ...c, counts, total: c.concepts.length };
    });

  if (rows.length === 0) return null;

  return (
    <div className="atlas" role="group" aria-label={words.provider ? 'أطلس الإتقان عبر الدورات' : 'أطلس الإتقان عبر المقرّرات'}>
      <div className="atlas-head">
        <h3 className="atlas-title">أطلس الإتقان</h3>
        <p className="atlas-note">
          {words.provider ? 'كل شريط: توزيع مفاهيم الدورة على مستويات الإتقان. اختر دورة للانتقال إلى خرائطها.' : 'كل شريط: توزيع مفاهيم المقرّر على مستويات الإتقان. اختر مقرّرًا للانتقال إلى خرائطه.'}
        </p>
      </div>

      <ul className="atlas-legend" aria-hidden="true">
        {LEVELS.map((l) => (
          <li key={l.key} data-tone={l.tone}>
            <i />
            {l.label}
            {l.range ? <span className="atlas-legend-range">{l.range}</span> : null}
          </li>
        ))}
      </ul>

      <ul className="atlas-rows">
        {rows.map((r) => {
          const breakdown = LEVELS
            .map((l) => `${l.label} ${formatInt(r.counts[l.key])}`)
            .join('، ');
          return (
            <li key={r.courseId}>
              <button
                type="button"
                className="atlas-row"
                onClick={() => onJump(r.courseId)}
                aria-label={words.provider ? `${r.courseName}: ${formatInt(r.total)} مفاهيم — ${breakdown}. الانتقال إلى خرائط الدورة` : `${r.courseName}: ${formatInt(r.total)} مفاهيم — ${breakdown}. الانتقال إلى خرائط المقرّر`}
              >
                <span className="atlas-name">
                  <bdi className="atlas-name-text">{r.courseName}</bdi>
                  <small className="atlas-count">
                    {formatInt(r.total)} {unit(r.total)}
                  </small>
                </span>
                <span className="atlas-bar" aria-hidden="true">
                  {LEVELS.map((l) => {
                    const n = r.counts[l.key];
                    if (n === 0) return null;
                    return <i key={l.key} data-tone={l.tone} style={{ flexGrow: n }} />;
                  })}
                </span>
                {/* direct labels: only the levels this course actually has,
                    so the line stays one short read and never leans on hue */}
                <span className="atlas-breakdown" aria-hidden="true">
                  {LEVELS.filter((l) => r.counts[l.key] > 0).map((l) => (
                    <span key={l.key} data-tone={l.tone}>
                      <i />
                      {l.label} {formatInt(r.counts[l.key])}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
