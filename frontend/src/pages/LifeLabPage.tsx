/**
 * LifeLabPage — `/__design/life` — the LIFE LAB (lane 1, P1).
 *
 * The test-bed the integrator and lanes 2/3 use: every spring side by
 * side with its live curve (drawn from the linear() points themselves),
 * stagger/reveal/count/ambient/pointer demos, the FLIP list helper, a
 * shared-element demo, the word-level kinetic heading, type specimens,
 * and the contract tokens rendered as data. Toggles: theme, direction,
 * and a reduced-motion SIMULATION that works by writing the same custom
 * properties the engine reads — the demo path IS the real path.
 *
 * Everything here is compositor-only and polite: ambient shapes run
 * through ambientLoop (offscreen/hidden/RM pause), pointer effects are
 * fine-pointer-only, and nothing animates while body text is being read.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  revealOnce,
  scrollProgress,
  springTo,
  staggerIn,
  type SpringName,
} from '../lib/life/life';
import {
  useAmbient,
  useCountUp,
  usePointerLife,
  useReducedMotion,
} from '../lib/life/useLife';
import { useFlipList } from '../lib/life/flip';
import {
  supportsSharedTransitions,
  useSharedElement,
  withSharedTransition,
} from '../lib/life/shared';
import { LifeHeading } from '../components/motion/LifeHeading';
import { Button } from '../components/primitives';
import { formatInt, formatPct1 } from '../utils/numbers';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/life/life-lab.css';

/* ── helpers ────────────────────────────────────────────────────── */

function readPoints(name: SpringName): number[] {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(`--life-spring-${name}`)
    .trim();
  const m = raw.match(/linear\(([^)]*)\)/);
  if (!m || m[1] === undefined) return [];
  return m[1]
    .split(',')
    .map((v) => parseFloat(v.trim()))
    .filter((v) => Number.isFinite(v));
}

const SPRINGS: Array<{ name: SpringName; k: number; c: number; overshoot: string; note: string }> = [
  { name: 'gentle', k: 170, c: 26, overshoot: '0%', note: 'الاستقرار والدخول' },
  { name: 'snappy', k: 380, c: 30, overshoot: '2.3%', note: 'التحكم والقوائم' },
  { name: 'lively', k: 240, c: 17, overshoot: '12.7%', note: 'الوصول والنجاح — نادرًا وبسعة صغيرة' },
];

function SpringLane({
  spec,
  runId,
}: {
  spec: (typeof SPRINGS)[number];
  runId: number;
}) {
  const ballRef = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<number[]>([]);
  const [dur, setDur] = useState('');

  useEffect(() => {
    setPoints(readPoints(spec.name));
    setDur(
      getComputedStyle(document.documentElement)
        .getPropertyValue(`--life-spring-${spec.name}-dur`)
        .trim(),
    );
  }, [spec.name]);

  useEffect(() => {
    if (!runId) return;
    const el = ballRef.current;
    if (!el) return;
    const track = el.parentElement;
    if (!track) return;
    const travel = track.clientWidth - 44;
    el.style.transform = 'translateX(0px)';
    void springTo(el, [{ transform: 'translateX(0px)' }, { transform: `translateX(${travel}px)` }], spec.name);
  }, [runId, spec.name]);

  // Curve drawn from the actual linear() points — the reviewer sees the
  // real physics, not an approximation.
  const W = 280;
  const H = 96;
  const pad = 10;
  const maxV = Math.max(1, ...points) * 1.04;
  const path = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * (W - 2 * pad) + pad;
    const y = H - pad - (v / maxV) * (H - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="ll-card ll-lane">
      <h3>‏{spec.name} · k={spec.k} c={spec.c}</h3>
      <span className="ll-chip">تخطّي {spec.overshoot} · {spec.note}</span>
      <svg className="ll-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`منحنى النابض ${spec.name}`}>
        <line x1={pad} y1={H - pad - ((1 / maxV) * (H - 2 * pad))} x2={W - pad} y2={H - pad - ((1 / maxV) * (H - 2 * pad))} stroke="currentColor" strokeOpacity="0.18" strokeDasharray="4 4" />
        {path.length > 1 && (
          <polyline points={path.join(' ')} fill="none" stroke="var(--w-amber, #F29A1F)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        )}
      </svg>
      <div className="ll-track" dir="ltr">
        <div className="ll-ball" ref={ballRef} />
      </div>
      <div className="ll-meta">
        <span dir="ltr">‏--life-spring-{spec.name}</span>
        <span dir="ltr"><bdi>{dur || '—'}</bdi></span>
      </div>
    </div>
  );
}

/* ── ambient (one group per viewport — the budget in the flesh) ─── */

function AmbientShape({
  size,
  radius,
  color,
  top,
  insetInlineStart,
  freq,
  phase,
}: {
  size: number;
  radius: string;
  color: string;
  top: number;
  insetInlineStart: number | string;
  freq: number;
  phase: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useCallback(
    (t: number) => {
      const el = ref.current;
      if (!el) return;
      const amp = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--life-ambient-amplitude'),
      ) || 10;
      const y = Math.sin((t / freq) * Math.PI * 2 + phase) * amp;
      const s = 1 + Math.sin((t / (freq * 1.73)) * Math.PI * 2 + phase) * 0.035;
      el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    },
    [freq, phase],
  );
  useAmbient(frame);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`ll-shape ${color}`}
      style={{
        inlineSize: size,
        blockSize: size,
        borderRadius: radius,
        top,
        insetInlineStart,
      }}
    />
  );
}

/* ── scroll-linked section progress (engine: scrollProgress) ────── */

function SectionProgress() {
  const barRef = useRef<HTMLDivElement>(null);
  const secRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = secRef.current;
    if (!el) return;
    return scrollProgress(el, (p) => {
      if (barRef.current) barRef.current.style.transform = `scaleX(${p.toFixed(3)})`;
    });
  }, []);
  return (
    <div ref={secRef}>
      <div className="ll-track ll-sec-track">
        <div
          ref={barRef}
          style={{
            position: 'absolute',
            insetBlockStart: 0,
            insetInlineStart: 0,
            height: '100%',
            inlineSize: '100%',
            background: 'var(--w-amber, #F29A1F)',
            transform: 'scaleX(0)',
            transformOrigin: '50% 50%',
          }}
        />
      </div>
    </div>
  );
}

/* ── FLIP demo ───────────────────────────────────────────────────── */

const FLIP_ROWS = ['التحليل البرمجي', 'قواعد البيانات', 'الذكاء الاصطناعي', 'شبكات الحاسب', 'الأمن السيبراني'];

function FlipDemo() {
  const [rows, setRows] = useState(FLIP_ROWS);
  const listRef = useFlipList<HTMLUListElement>();
  const nextId = useRef(FLIP_ROWS.length + 1);
  return (
    <div className="ll-card">
      <span className="ll-chip">useFlipList · FLIP عبر النابض snappy</span>
      <ul className="ll-flip" ref={listRef}>
        {rows.map((r) => (
          <li className="ll-flip-row" key={r}>
            <strong aria-hidden="true">◦</strong>
            {r}
          </li>
        ))}
      </ul>
      <div className="ll-controls ll-mbs-3">
        <button type="button" className="ll-control" onClick={() => setRows((rs) => (rs.length > 0 ? [...rs.slice(1), rs[0] as string] : rs))}>
          تدوير
        </button>
        <button type="button" className="ll-control" onClick={() => setRows((rs) => [...rs.slice().reverse()])}>
          عكس
        </button>
        <button
          type="button"
          className="ll-control"
          onClick={() => setRows((rs) => [...rs, `مقرّر تجريبي ${nextId.current++}`])}
        >
          إضافة
        </button>
        <button type="button" className="ll-control" onClick={() => setRows((rs) => (rs.length > 1 ? rs.slice(0, -1) : rs))}>
          حذف أخير
        </button>
      </div>
      <p className="ll-note" style={{ marginBlockEnd: 0 }}>
        الصفوف تنزلق إلى مكانها الجديد بدل أن تختفي وتظهر. الحذف خارج نطاق FLIP هنا عمدًا — الخروج يُتحرك بنمط التأجيل (unmount delayed) وليس بالإخفاء بعد الحذف.
      </p>
    </div>
  );
}

/* ── shared-element demo ────────────────────────────────────────── */

function SharedDemo() {
  const [open, setOpen] = useState(false);
  const cardRef = useSharedElement<HTMLDivElement>('lab-hero', !open);
  const overlayRef = useSharedElement<HTMLDivElement>('lab-hero', open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const openIt = () => withSharedTransition(() => setOpen(true));
  const closeIt = () => withSharedTransition(() => setOpen(false));

  return (
    <div className="ll-card">
      <span className="ll-chip">useSharedElement · View Transitions (بديل: بلا تحرك)</span>
      <div
        ref={cardRef}
        className="ll-shared-face"
        onClick={openIt}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') openIt();
        }}
      >
        <strong>بطاقة المقرّر</strong>
        <p className="ll-note ll-note-tight">
          انقر: العنصر نفسه يسافر إلى موضعه المفصّل — لا قفزات ولا تكرار.
        </p>
      </div>
      {open && (
        <div className="ll-overlay" onClick={closeIt}>
          <div
            ref={overlayRef}
            className="ll-overlay-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="تفاصيل المقرّر"
          >
            <h3 style={{ marginTop: 0 }}>تفاصيل المقرّر</h3>
            <p className="ll-note">
              العنصر المشترك يحمل نفس view-transition-name على الطرفين؛ بينهما يعمل التحديث داخل
              document.startViewTransition. في المتصفحات دون دعم يحدث التحديث فورًا بلا تحرك — لا انكسار.
            </p>
            <Button variant="primary" size="sm" onClick={closeIt}>
              إغلاق (Esc)
            </Button>
          </div>
        </div>
      )}
      {!supportsSharedTransitions() && (
        <p className="ll-note" style={{ marginBlockEnd: 0 }}>
          هذا المتصفح بلا دعم View Transitions — التحديث يمر فورًا (السلوك البديل الرسمي).
        </p>
      )}
    </div>
  );
}

/* ── count-up demo ──────────────────────────────────────────────── */

function CountDemo() {
  const aRef = useCountUp<HTMLSpanElement>(486, formatInt);
  const bRef = useCountUp<HTMLSpanElement>(61.8, formatPct1);
  return (
    <div className="ll-card">
      <span className="ll-chip">useCountUp · المُنسّق الرقمي الواحد (أرقام لاتينية 0-9)</span>
      <p className="ll-num-xl">
        <span ref={aRef}>{formatInt(486)}</span>
      </p>
      <p className="ll-num-lg">
        <span ref={bRef}>{formatPct1(61.8)}</span>٪
      </p>
      <p className="ll-note ll-note-tight">
        يعدّ مرة واحدة عند الوصول إلى المنفذ، بمنحنى ease-out، عبر المُنسّق الرقمي الموحّد. تخفيض الحركة: القيمة النهائية فورًا. المحتوى يُشحن مرئيًا — العدّ يعيد كتابة القيمة عند الظهور (قاعدة البيت)، لا يُخفي شيئًا أبدًا.
      </p>
    </div>
  );
}

/* ── button morph demo (loading → success → idle) ───────────────── */

function MorphDemo() {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'success'>('idle');
  const timers = useRef<Array<number>>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const run = () => {
    if (phase !== 'idle') return;
    setPhase('loading');
    timers.current.push(
      window.setTimeout(() => setPhase('success'), 900),
      window.setTimeout(() => setPhase('idle'), 2400),
    );
  };
  return (
    <div className="ll-card">
      <span className="ll-chip">Button · loading → success → idle</span>
      <div className="ll-controls ll-mbe-2">
        <Button
          variant={phase === 'success' ? 'success' : 'primary'}
          loading={phase === 'loading'}
          disabled={phase !== 'idle'}
          onClick={run}
        >
          {phase === 'success' ? 'تم الحفظ' : 'حفظ التغييرات'}
        </Button>
      </div>
      <p className="ll-note ll-note-tight">
        العقد الحالي: data-loading عبر motion.css. الطور الأخير يستخدم variant=success — الحالة تُروى بالمحتوى واللون، لا بومضة.
      </p>
    </div>
  );
}

/* ── pointer demo (fine pointers only) ──────────────────────────── */

function PointerDemo() {
  const tiltRef = usePointerLife<HTMLDivElement>('tilt');
  const magRef = usePointerLife<HTMLButtonElement>('magnet');
  return (
    <div className="ll-card">
      <span className="ll-chip">pointerLife · tilt + magnet — مؤشر دقيق فقط</span>
      <div ref={tiltRef} className="ll-tilt-face">
        بطاقة تميل حتى ±4° نحو المؤشر
      </div>
      <button ref={magRef} type="button" className="ll-control" style={{ border: '1px solid var(--w-amber, #F29A1F)' }}>
        CTA مغناطيسي (±6px)
      </button>
      <p className="ll-note ll-note-tight">
        لا يعمل على اللمس إطلاقًا (coarse pointer)، ويُسقط مع prefers-reduced-motion. على الأجهزة اللمسية يظهر هذا العرض ساكنًا — وهذا هو العقد.
      </p>
    </div>
  );
}

/* ── stagger demo ───────────────────────────────────────────────── */

function StaggerDemo() {
  const gridRef = useRef<HTMLDivElement>(null);
  const run = useCallback(() => {
    const tiles = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-life-item]') ?? []);
    if (!tiles.length) return;
    tiles.forEach((t) => {
      t.style.opacity = '0';
    });
    void staggerIn(tiles, 'gentle');
  }, []);
  useEffect(() => {
    const root = gridRef.current;
    if (!root) return;
    return revealOnce([root], run);
  }, [run]);
  return (
    <div className="ll-card">
      <span className="ll-chip">staggerIn · سقف التتابع 480ms</span>
      <div className="ll-tiles" ref={gridRef}>
        {Array.from({ length: 12 }, (_, i) => (
          <div className="ll-tile" key={i} data-life-item>
            {i + 1}
          </div>
        ))}
      </div>
      <button type="button" className="ll-control" onClick={run}>
        إعادة التشغيل
      </button>
      <p className="ll-note ll-note-tight">
        السقف يمنع تتابعًا لا نهائيًا: المجموعة الكبيرة تضغط التأخير لتبقى تحت 480ms مهما زاد عدد العناصر.
      </p>
    </div>
  );
}

/* ── reveal-on-view demo ────────────────────────────────────────── */

function RevealDemo() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return revealOnce([el], (vis) => vis[0]?.classList.add('ll-in'));
  }, []);
  return (
    <div className="ll-card" data-ll-reveal ref={ref}>
      <span className="ll-chip">revealOnce · يظهر مرة واحدة ولا يعود يختفي</span>
      <p className="ll-note" style={{ marginBlockEnd: 0 }}>
        توأم التخفيض: على prefers-reduced-motion يظهر المحتوى فورًا (revealOnce يشغّل مباشرة، وCSS يفرض الظهور دفاعيًا).
      </p>
    </div>
  );
}

/* ── tokens table ───────────────────────────────────────────────── */

const TOKEN_NAMES = [
  '--life-spring-gentle-dur',
  '--life-spring-snappy-dur',
  '--life-spring-lively-dur',
  '--life-stagger',
  '--life-stagger-max',
  '--life-rise',
  '--life-rise-sm',
  '--life-scale-from',
  '--life-parallax-near',
  '--life-parallax-far',
  '--life-tilt-max',
  '--life-magnet',
  '--life-ambient-drift',
  '--life-ambient-breathe',
  '--life-ambient-amplitude',
  '--life-shimmer',
  '--life-route-dur',
  '--life-shared-dur',
];

function TokensTable() {
  const [rows, setRows] = useState<Array<[string, string]>>([]);
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    setRows(TOKEN_NAMES.map((n) => [n, cs.getPropertyValue(n).trim() || '—']));
  }, []);
  return (
    <table className="ll-tok">
      <thead>
        <tr>
          <th scope="col">الرمز</th>
          <th scope="col">القيمة الحيّة</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([n, v]) => (
          <tr key={n}>
            <td dir="ltr">{n}</td>
            <td dir="ltr">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ── the page ───────────────────────────────────────────────────── */

export default function LifeLabPage() {
  usePageTitle('مختبر الحياة');
  const [runId, setRunId] = useState(0);
  const [rm, setRm] = useState(false);
  const [dark, setDark] = useState(
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark',
  );
  const [dir, setDir] = useState<'rtl' | 'ltr'>(typeof document !== 'undefined' && document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl');
  const realRm = useReducedMotion();

  // RM simulation: writes the SAME properties the engine reads. Restored
  // on unmount; the OS preference remains authoritative for real users.
  useEffect(() => {
    document.documentElement.classList.toggle('life-rm-force', rm);
    return () => document.documentElement.classList.remove('life-rm-force');
  }, [rm]);

  // Page scroll progress — rAF-throttled, passive, transform-only.
  useEffect(() => {
    const bar = document.getElementById('ll-progress-bar');
    if (!bar) return;
    if (realRm) {
      bar.style.transform = 'scaleX(1)';
      return;
    }
    let raf = 0;
    const calc = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      bar.style.transform = `scaleX(${p.toFixed(3)})`;
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on, { passive: true });
    calc();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      window.cancelAnimationFrame(raf);
    };
  }, [realRm]);

  // Theme: the contract keys off :root[data-theme] — the lab writes it
  // on <html> exactly like the app's own theme switch, restoring on exit.
  const prevTheme = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (prevTheme.current === undefined) prevTheme.current = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    return () => {
      if (prevTheme.current === undefined) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = prevTheme.current;
    };
  }, [dark]);

  return (
    <div className="ll-root" dir={dir}>
      <div className="ll-progress" aria-hidden="true" id="ll-progress-bar" />
      <header className="ll-head">
        <div>
          <p className="ll-eyebrow">ULARA · LIFE LAB</p>
          <h1 className="ll-title">مختبر الحياة</h1>
          <p className="ll-lead">
            عقد الحركة الحيّ: ثلاثة نوابض فيزيائية حقيقية مُعيّنة إلى <bdi dir="ltr">linear()</bdi>، تتابع بسقف،
            أرقام تعدّ عبر المُنسّق الواحد، حلقات محيطية مهذّبة، وإدراك مؤشر بمؤشر دقيق فقط.
            هذا هو مرجع المقارنة الذي تستخدمه الممرّات الأخرى والمُدمِج.
          </p>
        </div>
      </header>

      <div className="ll-controls" role="group" aria-label="ضوابط المختبر">
        <button type="button" className="ll-control" aria-pressed={runId > 0} onClick={() => setRunId((n) => n + 1)}>
          شغّل كل النوابض
        </button>
        <button type="button" className="ll-control" aria-pressed={dark} onClick={() => setDark((d) => !d)}>
          المظهر: {dark ? 'داكن' : 'فاتح'}
        </button>
        <button type="button" className="ll-control" aria-pressed={dir === 'ltr'} onClick={() => setDir((d) => (d === 'rtl' ? 'ltr' : 'rtl'))}>
          الاتجاه: {dir === 'rtl' ? 'RTL' : 'LTR'}
        </button>
        <button
          type="button"
          className="ll-control"
          aria-pressed={rm}
          onClick={() => setRm((v) => !v)}
          title="المحاكاة تكتب نفس الخصائص التي يقرأها المحرك"
        >
          محاكاة تقليل الحركة {rm ? '(مفعّلة)' : ''}
        </button>
        {realRm && <span className="ll-chip">تفضيل النظام: تقليل الحركة مفعّل — المحرك يلتزم فورًا</span>}
      </div>

      <section className="ll-section" aria-labelledby="ll-springs-h">
        <h2 id="ll-springs-h">النوابض الثلاثة</h2>
        <p className="ll-note">
          فيزياء نابض حقيقية (stiffness/damping) مُعيّنة إلى <bdi dir="ltr">CSS linear()</bdi> — لا مدد سحرية ولا منحنيات يدوية.
          gentle للاستقرار، snappy للتحكم، lively للوصول النادر بسعة صغيرة.
        </p>
        <div className="ll-grid">
          {SPRINGS.map((s) => (
            <SpringLane key={s.name} spec={s} runId={runId} />
          ))}
        </div>
      </section>

      <section className="ll-section" aria-labelledby="ll-choreo-h">
        <h2 id="ll-choreo-h">الرقصات: تتابع، ظهور، عدّ</h2>
        <p className="ll-note">
          كل ما يظهر يمر عبر staggerIn/revealOnce؛ وكل رقم يعدّ مرة واحدة عبر useCountUp بالمُنسّق الرقمي الموحّد.
        </p>
        <div className="ll-grid">
          <StaggerDemo />
          <CountDemo />
          <RevealDemo />
          <MorphDemo />
        </div>
      </section>

      <section className="ll-section" aria-labelledby="ll-ambient-h">
        <h2 id="ll-ambient-h">المحيط الحيّ — مجموعة واحدة لكل منفذ</h2>
        <p className="ll-note">
          الأشكال تتنفس بطوارئ مختلفة (9s–26s، لا تزامن أبدًا) عبر ambientLoop: تتوقف خارج الشاشة،
          عند إخفاء التبويب، ومع تقليل الحركة. الحد الأقصى: مجموعتان محيطيتان لكل منفذ — هذه المنصة مجموعة واحدة.
        </p>
        <div className="ll-stage" role="img" aria-label="منصة أشكال حية تتنفس ببطء">
          <AmbientShape size={104} radius="50%" color="ll-shape--sun" top={22} insetInlineStart="58%" freq={26} phase={0} />
          <AmbientShape size={64} radius="var(--w-r-lg, 16px)" color="ll-shape--mint" top={72} insetInlineStart="8%" freq={14} phase={2.1} />
          <AmbientShape size={48} radius="var(--w-r-pill, 999px)" color="ll-shape--sky" top={40} insetInlineStart="32%" freq={9} phase={4.4} />
        </div>
      </section>

      <section className="ll-section" aria-labelledby="ll-flip-h">
        <h2 id="ll-flip-h">القوائم والعناصر المشتركة</h2>
        <SectionProgress />
        <div className="ll-grid">
          <FlipDemo />
          <SharedDemo />
          <PointerDemo />
        </div>
      </section>

      <section className="ll-section" aria-labelledby="ll-type-h">
        <h2 id="ll-type-h">النص الحيّ والسلم الطباعي</h2>
        <p className="ll-note">
          الكلمات فقط — العربية لا تُقطّع أبدًا إلى حروف؛ تشكّل الكلمة يبقى سليمًا داخل غلاف كلمة واحدة.
          تقليل الحركة: نص عادي بلا أغلفة.
        </p>
        <div className="ll-card">
          <LifeHeading as="h3" className="ll-title">
            الحركة معنى، والنص حيّ
          </LifeHeading>
          <div className="ll-type-wrap">
            <div className="ll-type-sample">
              <small dir="ltr">--w-fs-display / --w-lh-display</small>
              <span style={{ fontSize: 'var(--w-fs-display, 2.75rem)', lineHeight: 'var(--w-lh-display, 1.2)', fontWeight: 800 }}>أُلارا</span>
            </div>
            <div className="ll-type-sample">
              <small dir="ltr">--w-fs-h1 / --w-lh-h1</small>
              <span style={{ fontSize: 'var(--w-fs-h1, 2rem)', lineHeight: 'var(--w-lh-h1, 1.3)', fontWeight: 800 }}>نظام تشغيل الجامعة</span>
            </div>
            <div className="ll-type-sample">
              <small dir="ltr">--w-fs-body / --w-lh-body + tabular numerals</small>
              <p style={{ fontSize: 'var(--w-fs-body, 1rem)', lineHeight: 'var(--w-lh-body, 1.7)', margin: 0 }}>سجّل أُلارا يحفظ الأرقام بأرقام لاتينية مجدولة: {formatInt(2340)} طالبًا، ونسبة إتمام {formatPct1(61.8)}٪، وتصنيف {formatInt(7)} من {formatInt(10)}.
              </p>
            </div>
            <div className="ll-type-sample">
              <small>text-wrap: balance — بلا أيتام في العناوين</small>
              <p style={{ fontSize: 'var(--w-fs-h3, 1.25rem)', fontWeight: 700, textWrap: 'balance', margin: 0 }}>
                الفصل الخامس: ستة مقررات وسبعة عشر ائتمانًا في جدول واحد
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="ll-section" aria-labelledby="ll-tokens-h">
        <h2 id="ll-tokens-h">رموز العقد — القيم الحيّة كما يقرأها المحرك</h2>
        <TokensTable />
      </section>

      <footer className="ll-foot">
        <span><bdi dir="ltr">/__design/life</bdi> · عقد الحياة v1 — يتطور عبر الممر 1 فقط · </span>
        <Link to="/__design">العودة إلى ورقة العينات <bdi dir="ltr">/__design</bdi></Link>
      </footer>
    </div>
  );
}
