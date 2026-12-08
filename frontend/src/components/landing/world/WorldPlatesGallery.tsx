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

const SWATCHES = [
  ['--w-paper', 'ورق'], ['--w-paper-2', 'ورق ٢'], ['--w-paper-3', 'ورق ٣'],
  ['--w-ink', 'حبر'], ['--w-ink-2', 'حبر ٢'], ['--w-ink-3', 'حبر ٣'],
  ['--w-amber', 'كهرمان'], ['--w-amber-deep', 'كهرمان عميق'], ['--w-royal', 'أزرق ملكي'],
  ['--w-shape-peach', 'خوخي'], ['--w-shape-mint', 'نعناعي'], ['--w-shape-lilac', 'أرجواني'],
  ['--w-shape-sky', 'سماوي'], ['--w-shape-sun', 'شمس'], ['--w-shape-ink', 'حبر الشكل'],
] as const;

export default function WorldPlatesGallery() {
  return (
    <section className="w2-gallery" aria-label="معرض النظام العالمي">
      <nav className="w2-gallery-index" aria-label="أقسام المعرض">
        <a href="#g-tokens">الألوان</a>
        <a href="#g-controls">الأزرار</a>
        <a href="#g-shapes">الأشكال</a>
        <a href="#g-scenes">مشاهد الحالات</a>
        <a href="#g-og">صورة المشاركة</a>
      </nav>
      <header className="w2-gallery-head">
        <h1 className="w2-gallery-title">ألواح النظام العالمي</h1>
        <p className="w2-gallery-lede">
          معرض حيّ لعناصر الهوية: الألوان، الأزرار اللمسية، الأشكال الأصلية، ومشاهد الحالات الستّة عشر —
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

      <div className="w2-gallery-block" id="g-scenes">
        <h2>مشاهد الحالات (١٦)</h2>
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
          alt="صورة مشاركة أُلارا — جامعتك كلّها في مسار واحد"
          loading="lazy"
        />
      </div>
    </section>
  );
}
