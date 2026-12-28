/**
 * Static asset & loading-performance guards (WS-F5).
 *
 * These lock in the fixes that are invisible to component tests:
 *  - self-hosted IBM Plex fonts (no render-blocking Google Fonts <link>)
 *  - every @font-face url resolves to a real file in public/fonts
 *  - hero art is an optimized <picture> (WebP ≤ 250 KB), not the old
 *    2 MB PNG
 *  - theme-color metas match the real canvas tokens
 *
 * File assertions plus an inert CSSOM check of the inline boot surface.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
/** Drop /* … *‌/ comment blocks so header prose can't skew counts. */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('self-hosted fonts (perf fix: render-blocking Google Fonts)', () => {
  it('index.html has no Google Fonts request chain', () => {
    const html = read('index.html');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
  });

  it('index.html preloads the critical Arabic body face without blocking on secondary fonts', () => {
    const html = read('index.html');
    const preloads = [...html.matchAll(/<link rel="preload" href="(\/fonts\/[^"]+)" as="font" type="font\/woff2" crossorigin\s*\/>/g)];
    expect(preloads.map((match) => match[1])).toEqual(['/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2']);
  });

  it('every @font-face in fonts.css points to an existing woff2 file', () => {
    const css = stripComments(read('src/styles/fonts.css'));
    const urls = [...css.matchAll(/url\('?(\/fonts\/[^)']+\.woff2)'?\)/g)].map((m) => m[1]!);
    // r397 — 22 faces: Jomhuria 400 (2) + Reem Kufi 500/600/700 (6)
    // + Amiri 400/700 (4) + IBM Plex Sans Arabic 400-700 (8) + Geist Mono 400/500 (2)
    // r398 — +4: Aref Ruqaa 400/700 (4, the script voice — arabic + latin)
    expect(urls.length).toBe(30); // r453's Geist and Terminal Geist Mono, each split into Latin + Latin Extended
    for (const u of urls) {
      const file = path.join(root, 'public', u.replace(/^\//, ''));
      expect(existsSync(file), `${u} missing from public/fonts`).toBe(true);
    }
  });

  it('every font face declares a font-display policy (swap | optional)', () => {
    const css = stripComments(read('src/styles/fonts.css'));
    const faces = css.match(/@font-face\s*\{/g)?.length ?? 0;
    // r397 — 23 faces: Jomhuria 400 (2) + Reem Kufi 500/600/700 (6)
    // + Amiri 400/700 (4) + IBM Plex Sans Arabic 400-700 (8) + Geist Mono 400/500 (2)
    // + the F-012b metric-matched fallbacks (2, local() only: Plex + Geist)
    // + the F-012b-ext Amiri twins (4, local() only, per weight × range)
    // + the F-012b-ext2 Plex range split (1 more local() face).
    // r398 — +4 swap faces: Aref Ruqaa 400/700 arabic+latin (the script voice).
    expect(faces).toBe(37); // r453's two Terminal Latin faces, each split into two ranges
    // r397 F-012 (deliberate contract update, LEDGER): the CLS-critical
    // display families (Jomhuria + Reem Kufi — 8 subset blocks) ride
    // font-display: optional (guaranteed-no-shift; measured /help 0.117→0,
    // /capabilities 0.143→0, /__brand 360 0.196→0.011); body (IBM Plex),
    // numerals (Geist Mono) and editorial (Amiri) keep swap. The INVARIANT
    // kept: every face declares a policy — none left on the UA default.
    // F-012b (deliberate, LEDGER): the +1 swap face is the local
    // metric-matched fallback (no url — the woff2 census above stays 22).
    // F-012b-ext (deliberate, LEDGER): +4 swap faces = the Amiri twins
    // (local() only, per weight × range).
    expect(css.match(/font-display:\s*(?:swap|optional)/g)?.length).toBe(faces);
    expect(css.match(/font-display:\s*optional/g)?.length).toBe(8); // Jomhuria 2 + Reem Kufi 6
    expect(css.match(/font-display:\s*swap/g)?.length).toBe(29);    // Includes the two r453 Terminal Latin faces
  });

  it('r420a9: the Geist Mono faces are latin-range only — Arabic joins fall through the stack whole-run', () => {
    // Measured defect (390px captures): the latin-subset Geist Mono
    // faces declared NO unicode-range, so they claimed Arabic
    // codepoints they do not carry and Chromium's per-cluster
    // fallback broke Arabic joining in every mono seat (eyebrows,
    // KPI deltas rendered as disconnected letterforms). The latin
    // range below is the same one the other latin subsets declare;
    // no Geist face may claim the Arabic block.
    const css = stripComments(read('src/styles/fonts.css'));
    const blocks = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]!);
    const geist = blocks.filter((b) => b.includes("'Geist Mono"));
    expect(geist.length).toBe(3); // Fallback local + 400 + 500 webfonts
    for (const block of geist) {
      expect(block).toContain('unicode-range: U+0000-00FF');
      expect(block).not.toMatch(/U\+0[6-8]/);
    }
  });

  it('fonts.css is imported before tokens.css in main.tsx', () => {
    const main = read('src/main.tsx');
    const fonts = main.indexOf("import './styles/fonts.css'");
    const tokens = main.indexOf("import './styles/tokens/tokens.css'");
    expect(fonts).toBeGreaterThanOrEqual(0);
    expect(tokens).toBeGreaterThanOrEqual(0);
    expect(fonts).toBeLessThan(tokens);
  });
});

describe('r188 brand reset — campus photography retired (no real-university imagery)', () => {
  it('every main_photo campus cut is gone (the whole photo family)', () => {
    // The retired real-university campus imagery (main_photo.{png,jpg,webp}
    // + the 750w/card cuts) stays deleted — the folio landing ships a
    // vector manuscript figure, and no public surface may re-introduce
    // photography of a real campus.
    for (const f of [
      'main_photo.png', 'main_photo.jpg', 'main_photo.webp',
      'main_photo-750.webp', 'main_photo-card.webp',
    ]) {
      expect(existsSync(path.join(root, 'public', f)), `${f} must stay deleted (r188)`).toBe(false);
    }
  });

  it('r369 — the landing carries no raster hero and no photo (the mascot is retired)', () => {
    /* the r369 identity has no mascot: the hero art is inline SVG/CSS only,
     * no <picture>, no campus raster. */
    const page = read('src/pages/LandingPage.tsx');
    const landing = read('src/components/landing/r369/index.tsx');
    expect(page).not.toContain('<picture>');
    expect(page).not.toContain('main_photo');
    expect(landing).not.toContain('<picture>');
    expect(landing).not.toContain('<image');
  });

  it('r198 — the retired landing raster family stays deleted', () => {
    // The r191 art-direction assets (hero scenes, orbit rings, vision
    // backdrops, product/role card renders) died with the poster
    // rebuild — only the two brand keepers remain in public/brand.
    for (const f of [
      'hero-scene.webp', 'hero-scene-720.webp', 'hero-scene.jpg',
      'orbit-ring.webp', 'orbit-ring-480.webp', 'orbit-ring.jpg',
      'vision-bg.webp', 'vision-bg-768.webp',
      'card-content.webp', 'card-content-480.webp',
      'card-assessment.webp', 'card-assessment-480.webp',
      'card-ai.webp', 'card-ai-480.webp',
      'journey-student.webp', 'journey-student-480.webp',
      'journey-teacher.webp', 'journey-teacher-480.webp',
      'journey-institution.webp', 'journey-institution-480.webp',
    ]) {
      expect(existsSync(path.join(root, 'public/brand', f)), `${f} must stay deleted (r198)`).toBe(false);
    }
    // The retired scene components never come back (new names may —
    // the r162 pin holds on the r188 tombstones).
    for (const f of [
      'src/components/landing/KnowledgeMap.tsx',
      'src/components/landing/OrbitPath.tsx',
      'src/components/landing/TestimonialSection.tsx',
    ]) {
      expect(existsSync(path.join(root, f)), `${f} must stay deleted (r198)`).toBe(false);
    }
  });

  it('no stylesheet ships a campus photo as a CSS background', () => {
    for (const f of readdirSync(path.join(root, 'src/styles'))) {
      if (!f.endsWith('.css')) continue;
      const css = read(`src/styles/${f}`);
      expect(css, `${f} references retired campus photography`).not.toMatch(
        /url\(['"]?\/main_photo[^)]*\)/,
      );
    }
  });
});

describe('welcome-card background + dead brand assets (audit 11-g P2-3 / P1-4 → r188)', () => {
  it('student welcome card paints token recipes, not photography (r188)', () => {
    // The retired campus-photo overlay is gone with the brand reset —
    // the welcome-card family grounds on accent-soft token recipes.
    const css = read('src/styles/student.css');
    expect(css).not.toContain("url('/main_photo-card.webp')");
    expect(css).not.toContain("url('/main_photo.webp')");
  });

  it('no stylesheet ships the full-res hero as a CSS background', () => {
    // CSS backgrounds cannot do responsive srcset — the 99.6 KB hero must
    // only ever be consumed via the <picture> art on the landing page.
    for (const f of readdirSync(path.join(root, 'src/styles'))) {
      if (!f.endsWith('.css')) continue;
      const css = read(`src/styles/${f}`);
      expect(css, `${f} references the full-res hero as a background`).not.toMatch(
        /url\('\/main_photo\.(webp|jpg)'\)/,
      );
    }
  });

  it('dead brand assets stay deleted; the three referenced keepers remain', () => {
    const dead = [
      'ulara-logo-full.jpg',
      'ulara-logo.jpg',
      'ulara-logo-md.jpg',
      'ulara-logo-sm.jpg',
      'zu-campus.jpg',
      'zu-campus-sm.jpg',
    ];
    for (const f of dead) {
      expect(existsSync(path.join(root, 'public/brand', f)), `${f} should stay deleted`).toBe(false);
    }
    // keepers (r188): og:image/twitter (index.html → ulara-og.jpg) +
    // BrandMark / favicon (ulara-mark.svg). The retired ZU crest
    // (zu-mark.svg) and the old logo sheet (ulara-logo-lg.jpg) joined
    // the dead list — no real-university asset remains on disk.
    for (const f of ['ulara-og.jpg', 'ulara-mark.svg']) {
      expect(existsSync(path.join(root, 'public/brand', f)), `${f} must remain`).toBe(true);
    }
    for (const f of ['zu-mark.svg', 'ulara-logo-lg.jpg']) {
      expect(existsSync(path.join(root, 'public/brand', f)), `${f} must stay deleted (r188 brand reset)`).toBe(false);
    }
  });
});

describe('initial paint and browser chrome', () => {
  it('keeps each browser chrome theme on its shared canvas token', () => {
    const html = read('index.html');
    const { color } = JSON.parse(read('../shared/design-tokens.json'));
    for (const mode of ['dark', 'light']) {
      const paper = color.semantic[mode].terminalCanvas.toLowerCase();
      expect(html).toContain(`<meta name="theme-color" content="${paper}" media="(prefers-color-scheme: ${mode})"`);
      expect(html).toContain(`'${paper}'`);
    }
    expect(html.match(/#F6F8FA/g)?.length ?? 0).toBe(0);
    expect(html).not.toContain('#070B16');
    expect(html).not.toContain('#16140F');
    expect(html).not.toContain('#F3EEE4');
  });

  it('paints the same two-layer Petrol grid before React in both themes', () => {
    const html = new DOMParser().parseFromString(read('index.html'), 'text/html');
    expect(html.querySelector('.ula-boot-plate')).not.toBeNull();
    const { color } = JSON.parse(read('../shared/design-tokens.json'));
    // Mount only inline CSS, never the document's scripts.
    const style = document.createElement('style');
    style.textContent = Array.from(html.querySelectorAll('style'), (node) => node.textContent).join('\n');
    const swatch = document.createElement('div');
    swatch.style.backgroundColor = color.semantic.dark.terminalCanvas;
    document.head.append(style);
    const plate = document.createElement('div');
    plate.className = 'ula-boot-plate';
    const previousTheme = document.documentElement.getAttribute('data-theme');
    document.body.append(plate);
    try {
      const rules = Array.from(style.sheet!.cssRules);
      const base = rules.filter((rule): rule is CSSStyleRule =>
        rule instanceof CSSStyleRule && rule.selectorText === '.ula-boot-plate',
      );
      expect(base).toHaveLength(1);
      const declaration = base[0]!.style;
      // CSSOM parses the shorthand with commas inside the gradients. Its
      // final-layer color is independent of the browser chrome's theme.
      expect(declaration.getPropertyValue('background-color')).toBe(swatch.style.backgroundColor);
      const layers = declaration.getPropertyValue('background-image');
      expect(layers.match(/linear-gradient\(/g)).toHaveLength(2);
      expect(layers).toMatch(/^linear-gradient\(90deg, .*?\), linear-gradient\((?!\d+deg,).*?\), none$/);
      expect(declaration.getPropertyValue('background-size')).toBe('64px 64px, 64px 64px, auto');

      for (const mode of ['light', 'dark']) {
        document.documentElement.setAttribute('data-theme', mode);
        const surface = getComputedStyle(plate);
        expect(surface.backgroundColor).toBe(swatch.style.backgroundColor);
        expect(surface.backgroundImage).toBe(layers);
      }
    } finally {
      if (previousTheme === null) document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', previousTheme);
      plate.remove();
      style.remove();
    }
  });
});
