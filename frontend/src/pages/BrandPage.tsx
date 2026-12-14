/**
 * BrandPage — `/__brand` — the R323 brand system's own spec sheet
 * (§A1). The foreman's integration pass wires the route (App.tsx is
 * outside this task's ownership); the page ships self-contained so
 * wiring it is one import.
 *
 * Contents (docs/redesign/r323/brand/BRAND.md is the written contract;
 * this page is its live specimen):
 *   1. the construction plate — the U-vessel ON its 32-grid, coordinates
 *      labelled, drawn from the SAME constants the Logo renders
 *      (frontend/src/brand/mark.ts — no second geometry),
 *   2. the four variants (lockup · mark · wordmark · stacked),
 *   3. the four tones on their proper grounds,
 *   4. clear space = ½ mark height,
 *   5. the minimum sizes (mark 16 px, lockup 88 px),
 *   6. the colour tokens (paper · ink · crimson · engraved gold — the
 *      r397 «القرمزي والحبر والورق» canon; the star rides --mark-star),
 *   7. do / don't,
 *   8. the animated draw (the hairline vessel → the crimson cornerstone
 *      LAST).
 *
 * Dark-mode correctness is structural: every chrome colour is a system
 * token; the three literal brand hexes appear ONLY inside the swatch
 * tiles (as chip grounds + <data> text), which is their documented
 * seat. Raw <svg> here is the construction DRAWING — the same
 * brand-symbology category as StarMark/LibyaFlag, accepted by the
 * check-icons allowlist entry for this page.
 */
import type React from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { Logo } from '../brand';
import {
  MARK_COLORS,
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
  MARK_VIEWBOX,
} from '../brand/mark';
import '../styles/shared/brand.css';
import { EditorialBrandPlate } from '../components/landing/ink/editorial-brand';
import MotionShowcase from '../components/landing/world/MotionShowcase';

/* the grid the construction is judged on: hairlines every 4 units on the
 * 64-unit mark grid; the anchors below are the points the mark is built on. */
const GRID_LINES = Array.from({ length: 17 }, (_, i) => i * 4);
const LABELLED: ReadonlyArray<readonly [number, number, string]> = [
  [15, 13, '(15,13)'],
  [32, 52, '(32,52)'],
  [49, 32, '(49,32)'],
  [50.5, 14.5, '(50.5,14.5)'],
];

function ConstructionPlate(): React.JSX.Element {
  return (
    <figure className="r323b-plate">
      <EditorialBrandPlate />
      <svg
        className="r323b-grid-svg"
        viewBox="0 0 64 64"
        role="img"
        aria-label="لوحة الإنشاء: الشعار على شبكة 64 وحدة"
        focusable="false"
        style={{ display: 'block' }}
      >
        {/* the 64-unit grid, a hairline every 4 units */}
        <g stroke="var(--rule)" strokeWidth="0.2">
          {GRID_LINES.map((v) => (
            <line key={`v${v}`} x1={v} y1={0} x2={v} y2={64} />
          ))}
          {GRID_LINES.map((v) => (
            <line key={`h${v}`} x1={0} y1={v} x2={64} y2={v} />
          ))}
        </g>
        {/* the star's seat: the crosshair through its centre */}
        <g stroke="var(--rule-strong)" strokeWidth="0.25">
          <line x1={MARK_STAR.x - 13} y1={MARK_STAR.y} x2={MARK_STAR.x + 13} y2={MARK_STAR.y} />
          <line x1={MARK_STAR.x} y1={MARK_STAR.y - 13} x2={MARK_STAR.x} y2={MARK_STAR.y + 13} />
        </g>
        {/* the mark itself: the same constants <Logo> renders (one round
            stroke, one star) */}
        <path d={MARK_VESSEL_PATH} fill="none" stroke="var(--text-strong)" strokeWidth={MARK_VESSEL_STROKE} strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
        {/* r397: the star rides the canonical --mark-star seat (crimson on
            paper, lifted for the night) — the same token <Logo> renders;
            the retired var(--gold) paint was the pre-r397 identity. */}
        <g transform={`translate(${MARK_STAR.x} ${MARK_STAR.y}) rotate(${MARK_STAR.rotate})`}>
          <path d={MARK_STAR_PATH} fill="var(--mark-star)" stroke="var(--mark-star)" strokeWidth={MARK_STAR.stroke} strokeLinejoin="round" />
        </g>
        {/* coordinate labels (mono; Latin digits, LTR inside the plate) */}
        <g fill="var(--text-muted)" style={{ fontSize: '3px', fontFamily: 'var(--font-mono)' }}>
          {LABELLED.map(([gx, gy, label]) => (
            <text key={label} x={gx + 1.4} y={gy - 1.8}>
              {label}
            </text>
          ))}
        </g>
      </svg>
      <figcaption>
        MARK_VIEWBOX «{MARK_VIEWBOX}» · ضربة واحدة بعرض {MARK_VESSEL_STROKE} · وصلات round · نجمة واحدة قرمزية مائلة {Math.abs(MARK_STAR.rotate)}° عند ({MARK_STAR.x},{MARK_STAR.y})
      </figcaption>
    </figure>
  );
}

const VARIANT_ROWS: ReadonlyArray<readonly [string, React.JSX.Element, string]> = [
  [
    'lockup: الافتراضي',
    <Logo key="lockup" variant="lockup" size={32} />,
    'alt: <Logo /> · horizontal RTL — mark RIGHT, wordmark LEFT',
  ],
  [
    'mark: الرمز وحده',
    <Logo key="mark" variant="mark" size={32} />,
    'alt: <Logo variant="mark" /> · sidebar/badge seat',
  ],
  [
    'wordmark: الكلمة المفرّغة',
    <Logo key="wordmark" variant="wordmark" size={24} />,
    'alt: <Logo variant="wordmark" /> · size = the word ink height',
  ],
  [
    'stacked: التكوين الرأسي',
    <Logo key="stacked" variant="stacked" size={44} />,
    'alt: <Logo variant="stacked" /> · mark / أُلارا / ULARA',
  ],
];

const TONE_ROWS: ReadonlyArray<readonly [string, string, React.JSX.Element]> = [
  ['auto', 'currentColor للساق والكلمة + var(--mark-star) للنجمة، على أي أرضية نظام', <Logo key="t1" variant="lockup" size={28} />],
  ['ink', 'حبر صريح على ورق/صور فاتحة', <Logo key="t2" variant="lockup" size={28} tone="ink" />],
  ['paper', 'على الأرضيات الداكنة (صف دركي في الصفحة)', <Logo key="t3" variant="lockup" size={28} tone="paper" />],
  ['mono', 'لون واحد (طباعة، ختم، نقش)', <Logo key="t4" variant="mark" size={28} tone="mono" />],
];

const SWATCHES: ReadonlyArray<readonly [string, string, string, string]> = [
  ['الورق · paper', 'r323b-chip-paper', MARK_COLORS.paper, 'الأرضية (فاتح) + النسخ الساكنة'],
  ['الحبر · ink', 'r323b-chip-ink', MARK_COLORS.ink, 'الساق والكلمة، يركب currentColor (داكن: #F3F1E9)'],
  ['القرمزي · crimson', 'r323b-chip-sienna', MARK_COLORS.gold, 'النجمة والإشارة الوحيدة، var(--mark-star) (داكن: #EA564F)'],
  ['الذهبي النقشي · gold', 'r323b-chip-gold-engraved', MARK_COLORS.accentGold, 'درجة الإنجاز النقشية فقط: var(--gold) (داكن: #E0CFA6)'],
];

export default function BrandPage(): React.JSX.Element {
  usePageTitle('دليل الهوية');
  return (
    <main className="r323b-page" dir="rtl">
      <header>
        <Logo variant="lockup" size={40} />
        <h1>نظام العلامة</h1>
        <p className="r323b-mono">R323 · BRAND SYSTEM · /__brand</p>
        <p className="r323b-lead">
          الشعار حرف U مفتوح من الأعلى: إناء، كتاب مفتوح، وعاء للمعرفة.
          يُرسم بضربة حبر واحدة سميكة بأطراف round، وتجلس فوق ساقه اليمنى
          نجمة قرمزية واحدة مائلة. الألوان من الرموز: الحبر والقرمزي، ويتبدلان
          وحدهما في الوضع الداكن. المرجع المكتوب:{' '}
          <code>docs/redesign/r323/brand/BRAND.md</code>.
        </p>
      </header>

      {/* world/2 (T3.7 + T6.3): the WORLD system on the brand page —
          palette, lockups, OG family set, shape grammar, kit pointer. */}
      <section className="r323b-sec" aria-labelledby="r323b-world" id="world-system">
        <h2 id="r323b-world">
          النظام العالمي <span className="r323b-mono">· WORLD SYSTEM</span>
        </h2>
        <p className="r323b-lead">
          سطح العلامة العام يعمل بالعقد العالمي المشترك: ورق دافئ وحبر عميق وإشارة
          كهرمانية، أزرار لمسية بالوصفة الموحّدة، وأشكال مسطّحة أصلية من لوحة
          <span className="r323b-mono" dir="ltr"> --w-shape-*</span>، معروضة حيًّا في
          {' '}<a href="/__plates">معرض الألواح</a>.
        </p>
        <div className="r323b-world-grid">
          <figure className="r323b-plate">
            <div className="r323b-lockups">
              {/* r430 A2 — explicit dimensions (the files carry only
                  viewBoxes, so the imgs collapsed to a sliver until
                  decode — measured on /__brand): the lockup ratio is
                  its 131.51×64 viewBox, the stacked its 220×272. */}
              <img src="/brand/lockup.svg" alt="شعار أُلارا الأفقي" width={262} height={128} loading="lazy" />
              <img src="/brand/lockup-stacked.svg" alt="شعار أُلارا المكدّس" width={220} height={272} loading="lazy" />
            </div>
            <figcaption>الشعارات المرخّصة: أفقي ومكدّس، ملفات SVG أصلية في
              <span className="r323b-mono" dir="ltr"> public/brand/</span>.</figcaption>
          </figure>
          <figure className="r323b-plate">
            <div className="r323b-lockups r323b-lockups-icons">
              <img src="/brand/icon-192.png" alt="أيقونة التطبيق 192" width={192} height={192} loading="lazy" />
              <img src="/brand/icon-512.png" alt="أيقونة التطبيق 512" width={512} height={512} loading="lazy" />
              <img src="/brand/icon-192-maskable.png" alt="أيقونة قابلة للإخفاء 192" width={192} height={192} loading="lazy" />
            </div>
            <figcaption>أيقونات التطبيق والمساحة الآمنة (maskable): مصادر PNG من نفس الشبكة.</figcaption>
          </figure>
        </div>
        <div className="r323b-world-og">
          {['ulara-og-world', 'ulara-og-product', 'ulara-og-campus', 'ulara-og-auth', 'ulara-og-colleges', 'ulara-og-legal'].map((n) => (
            <figure className="r323b-og-item" key={n}>
              <img src={`/og/${n}-1200x630.png`} alt={`صورة مشاركة: ${n}`} width={1200} height={630} loading="lazy" />
              <figcaption dir="ltr" className="r323b-mono">{n}</figcaption>
            </figure>
          ))}
        </div>
        <p className="r323b-lead">
          مجموعة صور المشاركة لكل عائلة صفحات (الأصل المشترك
          <span className="r323b-mono" dir="ltr"> /brand/ulara-og.jpg</span> يخدم
          <span className="r323b-mono" dir="ltr"> index.html</span>)، وهي جميعها رسوم أصلية
          بلغة العالم نفسها.
        </p>
      </section>

      {/* 1 · construction */}
      <section className="r323b-sec" aria-labelledby="r323b-cons">
        <h2 id="r323b-cons">
          الإنشاء على شبكة 32 <span className="r323b-mono">· CONSTRUCTION</span>
        </h2>
        <ConstructionPlate />
      </section>

      {/* 2 · variants */}
      <section className="r323b-sec" aria-labelledby="r323b-vars">
        <h2 id="r323b-vars">
          النسخ الأربع <span className="r323b-mono">· VARIANTS</span>
        </h2>
        <div>
          {VARIANT_ROWS.map(([name, specimen, alt]) => (
            <div className="r323b-row" key={name}>
              <span className="r323b-specimen">{specimen}</span>
              <span>
                <strong>{name}</strong>
                <br />
                <span className="r323b-mono">{alt}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 3 · tones */}
      <section className="r323b-sec" aria-labelledby="r323b-tones">
        <h2 id="r323b-tones">
          النغمات <span className="r323b-mono">· TONES</span>
        </h2>
        <div>
          {TONE_ROWS.map(([tone, why, specimen]) => (
            <div
              className={`r323b-row ${tone === 'paper' ? 'r323b-ground-ink' : ''}`}
              key={tone}
            >
              <span className="r323b-specimen">{specimen}</span>
              <span>
                <strong>
                  tone=&quot;{tone}&quot;
                </strong>
                <br />
                <span className="r323b-mono">{why}</span>
              </span>
            </div>
          ))}
        </div>
        <p>
          المقعد `var(--mark-star)` يعيد ضبط نفسه في النسق الداكن (القرمزي
          المضيء #EA564F). لا «نسخة داكنة» ثانية من الشعار، ولا خلفية
          ملوّنة تحت الرمز أبدًا.
        </p>
      </section>

      {/* 4 · clear space */}
      <section className="r323b-sec" aria-labelledby="r323b-clear">
        <h2 id="r323b-clear">
          الفراغ الأمان <span className="r323b-mono">· CLEAR SPACE = ½ MARK</span>
        </h2>
        <div className="r323b-plate">
          <figure className="r323b-clear-fig">
            <span className="r323b-clearspace">
              <Logo variant="mark" size={16} />
            </span>
            <figcaption>
              الإطار المتقطع هو الحد الأدنى: ½ ارتفاع الرمز من كل جهة (هنا
              8px حول رمز 16px)؛ لا نص ولا حافة ولا شعرة جدول داخله.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 5 · min sizes */}
      <section className="r323b-sec" aria-labelledby="r323b-min">
        <h2 id="r323b-min">
          الحد الأدنى <span className="r323b-mono">· MIN SIZES · MARK 16PX · LOCKUP 88PX</span>
        </h2>
        <div className="r323b-ladder">
          <figure>
            <Logo variant="mark" size={16} />
            <figcaption className="r323b-mono">mark · 16px (الحد الأدنى)</figcaption>
          </figure>
          <figure>
            <Logo variant="mark" size={24} />
            <figcaption className="r323b-mono">mark · 24px</figcaption>
          </figure>
          <figure>
            <Logo variant="mark" size={32} />
            <figcaption className="r323b-mono">mark · 32px</figcaption>
          </figure>
          <figure>
            <Logo variant="lockup" size={88} />
            <figcaption className="r323b-mono">lockup · 88px (الحد الأدنى)</figcaption>
          </figure>
          <figure>
            <Logo variant="stacked" size={64} />
            <figcaption className="r323b-mono">stacked · 64px</figcaption>
          </figure>
        </div>
      </section>

      {/* 6 · colours */}
      <section className="r323b-sec" aria-labelledby="r323b-colors">
        <h2 id="r323b-colors">
          الألوان الأساسية <span className="r323b-mono">· COLOUR TOKENS</span>
        </h2>
        <div className="r323b-swatches">
          {SWATCHES.map(([name, chipClass, hex, role]) => (
            <div className="r323b-swatch" key={hex}>
              {/* r397: the chip ground reads the SAME constant the <data>
                  publishes (the page's documented literal seat) — the stale
                  shared/brand.css chip literals (#FBF6EC/#1E1A3C/#F29A1F,
                  the retired Ink & Lapis kit) no longer paint. Recorded for
                  the lead in the r397 LEDGER. */}
              <div className={`chip ${chipClass}`} aria-hidden="true" style={{ background: hex }} />
              <dl>
                <dt>{name}</dt>
                <dd>
                  <data value={hex}>{hex}</data>
                </dd>
                <dd>{role}</dd>
              </dl>
            </div>
          ))}
        </div>
        <p>
          لا تدرّجات، لا توهّج، ولا نحاسي؛ الرمزان المتقاعدان
          موثّقان في <code>AUDIT.md §2</code>، ولا لون رابع خارج العائلات الخمس
          (الورق · الحبر · القرمزي · الذهبي النقشي · الانقسام). البوابة:
          اختبار <code>r323-brand-system.test.ts</code>.
        </p>
      </section>

      {/* 7 · do / don't */}
      <section className="r323b-sec" aria-labelledby="r323b-dd">
        <h2 id="r323b-dd">
          افعل / لا تفعل <span className="r323b-mono">· DO / DON'T</span>
        </h2>
        <div className="r323b-dd">
          <div>
            <span className="r323b-mono">DO · افعل</span>
            <ul className="r323b-do">
              <li>ابدأ من الشبكة: شبكة الـ64 وحدة، والمراسي نقاط على الضربة.</li>
              <li>ضربة واحدة متّصلة بأطراف ووصلات round، بلا ظل.</li>
              <li>نجمة قرمزية واحدة فوق الساق اليمنى (50.5,14.5).</li>
              <li>الفراغ الأمان ½ ارتفاع الرمز؛ الحد الأدنى 16px / 88px.</li>
              <li>currentColor + var(--mark-star)، والداكن يتكيف وحده.</li>
              <li>inline SVG فقط، مع title و data-logo على الجذر.</li>
            </ul>
          </div>
          <div>
            <span className="r323b-mono">DON'T · لا تفعل</span>
            <ul className="r323b-dont">
              <li>لا تدرّج، لا توهّج، لا ظل، ولا لون خارج عائلات الهوية الخمس.</li>
              <li>لا وصلات miter؛ الشعار ضربة واحدة بأطراف round.</li>
              <li>لا تدوير للشعار ولا تغيير نسبه (ميل النجمة جزء من الرسم).</li>
              <li>لا حشو للحرف U ولا نجمة بلون مختلف.</li>
              <li>لا تباعد أحرف على العربية (الكلمة مخطّطة جاهزة، والضمة إلزامية في أُلارا).</li>
              <li>لا هويات قديمة (StarMark / BrandMark / نجم EdgeTab / لوحة الإقلاع)؛ قائمة R323-PENDING تبدّل في التكامل.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 8 · animation */}
      <section className="r323b-sec" aria-labelledby="r323b-anim">
        <h2 id="r323b-anim">
          الرسم المتحرك <span className="r323b-mono">· ANIMATED · STAR LAST</span>
        </h2>
        <div className="r323b-anim">
          <Logo variant="lockup" size={44} animated />
        </div>
        <div className="r323b-anim" data-testid="brand-live">
          <Logo variant="mark" size={96} live />
        </div>
        <p>
          <code>animated</code> يرسم الحرف U بضربة واحدة ثم تظهر النجمة بدورة قصيرة؛ و
          <code>live</code> يضيف تنفّس النجمة لشاشات التحميل. تحت <code>prefers-reduced-motion</code> لا يتحرك
          شيء: الشعار كامل من اللحظة الأولى.
        </p>
      </section>

      {/* LIFE ROUND: the motion system itself — the three springs, the
          ambient band, and the magnetic pull, live from the contract
          engine. */}
      <MotionShowcase />
    </main>
  );
}
