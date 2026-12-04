/**
 * SurfaceShowcase — r378 WP3 (D03): /campus's four product seats,
 * rendered LIVE from the platform's own tokens and primitives.
 *
 * The register's defect: the four seats were flat mock panels (stale
 * webp renders of the /__plates stage) whose figures contradicted
 * themselves — «78%» beside a «0.7%» bar, «20%» beside «0.2%» labels
 * (the unit bug: fractions fed to a 0..100 ProgressBar), and 390×243
 * frames of mostly empty paper. This component replaces the images
 * with the REAL UI grammar, composed in-page:
 *
 *   · every bar/label pair derives from ONE 0..1 fraction — the label
 *     is `formatPercent(f)` («78٪», the house spelling, no space) and
 *     the bar is the same f × 100, so a number can never contradict
 *     its bar (the r375 additive-units rule: fractions are 0..1, the
 *     display multiplies once at the formatter);
 *   · the fragments reuse the platform's own primitives (ProgressBar,
 *     Pill) on the public sheet's tokens — what the reader sees is the
 *     product's real grammar, never a picture of it;
 *   · honest demo data, disclosed: the labeled «مساحة عمل أُلارا
 *     التجريبية», static and self-consistent, no invented statistics
 *     about the product.
 */
import { Link } from 'react-router-dom';
import { ProgressBar, Pill } from '../primitives';
import { formatPercent } from '../../utils/numbers';
import { Glyph } from '../icons';
import '../../styles/campus-surfaces.css';

/* ── the demo workspace's one source of truth (fractions are 0..1) ── */

interface DemoStat { label: string; value: string; hint?: string }

const DEMO = {
  dashboard: {
    stats: [
      { label: 'مقرّرات هذا الفصل', value: '2' },
      { label: 'واجبات بانتظارك', value: '3', hint: 'أقربها غدًا 10:00' },
      { label: 'مفاهيم مُتقَنة', value: '41' },
      { label: 'فجوات التعلّم', value: '3', hint: 'راجعها قبل الاختبار' },
    ] as readonly DemoStat[],
    today: [
      { title: 'واجب: تحليل النصّ الأدبي', meta: 'يُسلَّم غدًا · الأدب الحديث', tone: 'amber', icon: 'book' as const },
      { title: 'محاضرة: مدخل إلى الإحصاء', meta: 'الأحد 9:00 · القاعة 3', tone: 'sky', icon: 'graduation' as const },
      { title: 'اختبار قصير: الجبر الخطّي', meta: 'بعد يومين · 20 دقيقة', tone: 'rose', icon: 'target' as const },
    ],
    masteryFraction: 0.78,
  },
  library: {
    query: 'خوارزميات الترتيب…',
    rows: [
      { title: 'مقدمة في الخوارزميات', author: 'د. سالم البوسيفي', year: '2024', readFraction: 0.6 },
      { title: 'هياكل البيانات بالأمثلة', author: 'أ. مريم العجيلي', year: '2023', readFraction: 0.35 },
      { title: 'تحليل الخوارزميات المتقدّم', author: 'د. أحمد كافو', year: '2022', readFraction: 0.9 },
    ],
  },
  player: {
    watchedFraction: 0.33,
    at: '03:20',
    duration: '09:58',
    checkpoint: { at: '03:20' },
    speed: '1.0×',
    quote: '«التعلّم الجشع يختار الأمثل محليًّا في كل خطوة»',
  },
  matrix: {
    concepts: [
      { name: 'البرمجة الديناميكية', fraction: 0.2 },
      { name: 'الخوارزميات الجشعة', fraction: 0.55 },
      { name: 'الفهارس', fraction: 0.4 },
      { name: 'الفرز السريع', fraction: 0.85 },
    ],
    recommended: 'الخوارزميات الجشعة',
  },
} as const;

/* ── the one bar+label pair: ONE fraction drives both, always ── */

function FractionBar({ fraction, label, dense }: { fraction: number; label: string; dense?: boolean }) {
  return (
    <div className="cs-frac" data-dense={dense ? 'true' : undefined}>
      <span className="cs-frac-label">{label}</span>
      {/* no visible label on the primitive — this row owns the label;
       * the bar itself carries the accessible name only */}
      <ProgressBar value={fraction * 100} showValue={false} ariaLabel={label} />
      <span className="cs-frac-value" dir="ltr">{formatPercent(fraction)}</span>
    </div>
  );
}

/* ── the four seats ─────────────────────────────────────────────── */

export function DashboardSeat() {
  const d = DEMO.dashboard;
  return (
    <div className="cs-seat cs-seat--lead">
      <SeatHead icon="star" title="لوحة الطالب" route="/student/dashboard" routeLabel="السطح الحقيقي" />
      <dl className="cs-stats">
        {d.stats.map((s) => (
          <div className="cs-stat" key={s.label}>
            <dt>{s.label}</dt>
            <dd>
              <b className="cs-stat-v" dir="ltr">{s.value}</b>
              {s.hint ? <span className="cs-stat-hint">{s.hint}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
      <ul className="cs-today">
        {d.today.map((t) => (
          <li className="cs-today-row" data-tone={t.tone} key={t.title}>
            <span className="cs-today-icon" aria-hidden="true"><Glyph name={t.icon} size={16} /></span>
            <span className="cs-today-title">{t.title}</span>
            <span className="cs-today-meta">{t.meta}</span>
          </li>
        ))}
      </ul>
      <FractionBar fraction={d.masteryFraction} label="إتقان مفاهيم الفصل" />
    </div>
  );
}

export function LibrarySeat() {
  const l = DEMO.library;
  return (
    <div className="cs-seat">
      <SeatHead icon="book" title="المكتبة الإلكترونية" route="/student/library" routeLabel="السطح الحقيقي" />
      <div className="cs-search">
        <span className="cs-search-glyph" aria-hidden="true"><Glyph name="search" size={16} /></span>
        <span className="cs-search-text">{l.query}</span>
        <Pill on>بحث</Pill>
      </div>
      <ul className="cs-books">
        {l.rows.map((r) => (
          <li className="cs-book" key={r.title}>
            <span className="cs-book-title">{r.title}</span>
            <span className="cs-book-meta">{r.author} · <bdi dir="ltr">{r.year}</bdi></span>
            <FractionBar fraction={r.readFraction} label="نسبة القراءة" dense />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlayerSeat() {
  const p = DEMO.player;
  return (
    <div className="cs-seat">
      <SeatHead icon="lecture" title="المحاضرة التفاعلية" route="/student/courses" routeLabel="السطح الحقيقي" />
      <div className="cs-player">
        <span className="cs-time" dir="ltr">{p.at}</span>
        <span className="cs-player-track" aria-hidden="true">
          <span className="cs-player-knob" style={{ inlineSize: `${p.watchedFraction * 100}%` }} />
        </span>
        <span className="cs-time" dir="ltr">{p.duration}</span>
      </div>
      <div className="cs-player-cards">
        <div className="cs-mini-card" data-ok="true">
          <span className="cs-mini-k">نقطة الفحص</span>
          <span className="cs-mini-v" dir="ltr">{p.checkpoint.at}</span>
          <span className="cs-mini-note">أجبتها بنجاح</span>
        </div>
        <div className="cs-mini-card">
          <span className="cs-mini-k">سرعة العرض</span>
          <span className="cs-mini-v" dir="ltr">{p.speed}</span>
          <span className="cs-mini-note">عادية</span>
        </div>
      </div>
      <p className="cs-quote">{p.quote}</p>
    </div>
  );
}

export function MatrixSeat() {
  const m = DEMO.matrix;
  return (
    <div className="cs-seat">
      <SeatHead icon="target" title="مصفوفة الإتقان" route="/student/matrix" routeLabel="السطح الحقيقي" />
      <ul className="cs-matrix">
        {m.concepts.map((c) => (
          <li className="cs-mx-row" key={c.name}>
            <span className="cs-mx-name">{c.name}</span>
            <FractionBar fraction={c.fraction} label={`إتقان ${c.name}`} dense />
          </li>
        ))}
      </ul>
      <p className="cs-rec">
        الدرس المُرشَّح التالي: <b>{m.recommended}</b> — يُرشَّح من مصفوفتك، لا من جدول ثابت.
      </p>
    </div>
  );
}

function SeatHead({ icon, title, route, routeLabel }: { icon: 'star' | 'book' | 'lecture' | 'target'; title: string; route: string; routeLabel: string }) {
  return (
    <div className="cs-head">
      <span className="cs-head-icon" aria-hidden="true"><Glyph name={icon} size={16} /></span>
      <h2 className="cs-head-title">{title}</h2>
      <Link className="cs-head-link" to={route}>{routeLabel}</Link>
    </div>
  );
}
