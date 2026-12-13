/**
 * WorldPlatesGallery — the `/__plates` WORLD section (lane 2, world rebuild).
 *
 * Exhibits the world system the way a design stage should: the palette,
 * the tactile control grammar, the shape primitives, and all 16 state
 * pieces rendered live from the kit's lazy registry. Sits ABOVE the
 * legacy r359 capture stage — the render-plates pipeline targets
 * [data-plate] nodes and is untouched.
 */
import { Illustration } from '../../illustrations/Illustration';
import { MK_ILLUSTRATION_NAMES } from '../../illustrations/names';
import { ArtArc, ArtBlob, ArtDots, ArtRibbon, ArtStack, HeroArt, PillarArt, SealArt, SeamArt } from './worldArt';
import { useLifeGate, usePointerVars } from './life/hooks';
/* r420 A7 (lazy-chunk audit) — the living-plate seats (.w2-lp-*
   grid/divider/dotfield/arc) live in landing/life.css, which a
   DIRECT /__plates load never fetches (landing chunk only, plus
   AppFlowDemo's ride on /app). The gallery frame itself rides
   plates.css (PlatesPage's import); the living plates now ride
   the component, deduped by Vite where landing carries them. */
import '../../../styles/landing/life.css';

const SWATCHES = [
  ['--w-paper', 'ورق'], ['--w-paper-2', 'ورق 2'], ['--w-paper-3', 'ورق 3'],
  ['--w-ink', 'حبر'], ['--w-ink-2', 'حبر 2'], ['--w-ink-3', 'حبر 3'],
  ['--w-amber', 'كهرمان'], ['--w-amber-deep', 'كهرمان عميق'], ['--w-royal', 'أزرق ملكي'],
  ['--w-shape-peach', 'خوخي'], ['--w-shape-mint', 'نعناعي'], ['--w-shape-lilac', 'أرجواني'],
  ['--w-shape-sky', 'سماوي'], ['--w-shape-sun', 'شمس'], ['--w-shape-ink', 'حبر الشكل'],
] as const;

export default function WorldPlatesGallery() {
  const patternGate = useLifeGate<HTMLDivElement>(0.4);
  const dotField = usePointerVars<HTMLDivElement>();
  return (
    <section className="w2-gallery" aria-label="معرض النظام العالمي">
      {/* r420 A7 (lead probe): the six index links were JSX siblings
          with no text-node separators and no sheet at all — raw
          textContent read glued («الألوانالأزرارالأشكال…») and the
          eyebrow rendered as one blue run. Separators now sit
          between links (aria-hidden dots: AT reads the link words
          spaced, sighted readers get the designed index line). */}
      <nav className="w2-gallery-index" aria-label="أقسام المعرض">
        {([['#g-tokens', 'الألوان'], ['#g-controls', 'الأزرار'], ['#g-shapes', 'الأشكال'], ['#g-life', 'الأنماط الحية'], ['#g-scenes', 'مشاهد الحالات'], ['#g-og', 'صورة المشاركة']] as const).map(([href, label], i, arr) => (
          <span key={href} className="w2-gallery-index-item">
            <a href={href}>{label}</a>
            {i < arr.length - 1 ? <span className="w2-gallery-index-sep" aria-hidden="true">·</span> : null}
          </span>
        ))}
      </nav>
      <header className="w2-gallery-head">
        <h1 className="w2-gallery-title">ألواح النظام العالمي</h1>
        <p className="w2-gallery-lede">
          معرض حيّ لعناصر الهوية: الألوان، الأزرار اللمسية، الأشكال الأصلية، ومشاهد الحالات الستّة عشر،
          كلها مرسومة من مكوّنات المنصّة نفسها.
        </p>
      </header>

      <div className="w2-gallery-block" id="g-tokens">
        <h2>الألوان</h2>
        <div className="w2-gallery-swatches">
          {SWATCHES.map(([token, label]) => (
            <div className="w2-swatch" key={token}>
              <span className="w2-swatch-chip" style={{ background: `var(${token})` }} aria-hidden="true" />
              <span className="w2-swatch-label">{label}</span>
              <code dir="ltr">{token}</code>
            </div>
          ))}
        </div>
      </div>

      <div className="w2-gallery-block" id="g-controls">
        <h2>الأزرار اللمسية</h2>
        <div className="w2-gallery-controls">
          <button type="button" className="w2-btn w2-btn--primary">زر أساسي</button>
          <button type="button" className="w2-btn w2-btn--accent">زر كهرماني</button>
          <button type="button" className="w2-btn w2-btn--quiet">زر هادئ</button>
          <span className="w2-chip">شارة</span>
          <span className="w2-chip w2-chip--ok">شارة نجاح</span>
          <span className="w2-chip w2-chip--amber">شارة تنبيه</span>
        </div>
      </div>

      <div className="w2-gallery-block" id="g-shapes">
        <h2>الأشكال الأصلية</h2>
        <div className="w2-gallery-shapes">
          <div className="w2-gallery-shape"><HeroArt className="w2-hero-art-svg" /></div>
          <div className="w2-gallery-shape"><PillarArt kind={0} /><PillarArt kind={1} /><PillarArt kind={2} /></div>
          <div className="w2-gallery-shape"><ArtStack /><ArtArc /><ArtBlob w={140} h={112} /></div>
          <div className="w2-gallery-shape"><ArtRibbon w={200} h={56} /><SealArt /><ArtDots w={6} h={4} /></div>
          <div className="w2-gallery-shape"><SeamArt /><SeamArt flip /></div>
        </div>
      </div>

      <div className="w2-gallery-block" id="g-life" ref={patternGate}>
        <h2>الأنماط الحية</h2>
        <p className="w2-gallery-note">
          الأنماط تجري وتتنفّس بقواعد ثابتة: طبقة واحدة متحركة لكل عيّنة، حلقات في نطاق 9–26 ثانية،
          وتوقّف كامل خارج الشاشة أو عند تقليل الحركة. المؤشر يحرّك حقل النقاط عبر متغيّر CSS واحد،
          بلا أي JavaScript لكل نقطة.
        </p>
        <div className="w2-lp-grid">
          <figure className="w2-lp">
            <div className="w2-lp-dotfield" ref={dotField} aria-hidden="true" />
            <figcaption>
              حقل نقاط يتفاعل مع المؤشر بقناع واحد
              <code dir="ltr"> mask-image: radial-gradient(at var(--mx) var(--my))</code>
            </figcaption>
          </figure>
          <figure className="w2-lp">
            <div className="w2-lp-divider" aria-hidden="true">
              <ArtRibbon w={220} h={56} />
              <span className="w2-lp-arc" data-life="breathe"><ArtArc size={72} /></span>
            </div>
            <figcaption>
              فاصل ينساب: الشريط يسير بنقاطه وقوس يتنفّس
              <code dir="ltr"> --life-ambient-drift (14s)</code>
            </figcaption>
          </figure>
          <figure className="w2-lp">
            <div className="w2-lp-ground" aria-hidden="true">
              <div className="w2-lp-ground-a"><SeamArt /></div>
              <div className="w2-lp-ground-b"><SeamArt flip /></div>
            </div>
            <figcaption>
              أرض متصلة بلا فواصل: الزخرفة تعبر الحدّ بقاعدة واحدة
              <code dir="ltr"> data-w2-reveal</code>
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="w2-gallery-block" id="g-scenes">
        <h2>مشاهد الحالات (16)</h2>
        <div className="w2-gallery-scenes">
          {MK_ILLUSTRATION_NAMES.map((name) => (
            <figure className="w2-gallery-scene" key={name}>
              <div className="w2-gallery-scene-art">
                <Illustration name={name} />
              </div>
              <figcaption dir="ltr">{name}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="w2-gallery-block" id="g-og">
        <h2>صورة المشاركة (OG)</h2>
        <img
          className="w2-gallery-og"
          src="/og/ulara-og-world-1200x630.png"
          alt="صورة مشاركة أُلارا: جامعتك كلّها في مسار واحد"
          width={1200}
          height={630}
          loading="lazy"
        />
      </div>
    </section>
  );
}
