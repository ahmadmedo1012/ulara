/* og-family.mjs — per-page-family OG images (P6 completion): six
 * original Arabic light compositions in the world palette, one per
 * public page family, rendered with Chromium at 1200×630.
 *
 * r424-a · A13 (regeneration): the shipped renders were clipped at
 * the right edge (brand/title/lede/chip all bleeding off-canvas —
 * measured on every family asset). Root cause: the original render
 * waited a flat 250ms with NO webfont loaded (system fallback metrics
 * pushed the RTL text block past the edge). This pass loads the real
 * IBM Plex Sans Arabic / Reem Kufi faces from frontend/public/fonts,
 * waits for document.fonts.ready, and ASSERTS the text wrap fits the
 * 1200px canvas before capture. The world family joins the set with
 * the copy its defective asset carried (reconstructed from the
 * clipped original + the gallery alt text). */
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FONT_DIR = join(ROOT, 'frontend', 'public', 'fonts');
const OUT_DIR = join(ROOT, 'frontend', 'public', 'og');
const fontFace = (family, file, weight) =>
  `@font-face{font-family:'${family}';src:url('${pathToFileURL(join(FONT_DIR, file)).href}') format('woff2');font-weight:${weight};font-style:normal;}`;

const FAMILIES = [
  {
    file: 'ulara-og-product',
    accent: '#A3DBC6', accent2: '#C2B5F4',
    title: 'أُلارا <em>من الداخل.</em>',
    lede: 'شاشات حقيقية من المنصّة — لوحة الطالب، المقرر، الاختبار، والتصحيح.',
    chip: 'بيانات تجريبية موسومة',
  },
  {
    file: 'ulara-og-campus',
    accent: '#F6B7A0', accent2: '#A8CCF6',
    title: 'بيئة العمل <em>الرقمية.</em>',
    lede: 'الحرم الجامعي كما تعمل به المنصّة: الجداول، المكتبة، المحاضرات.',
    chip: 'واجهات مرسومة حيًّا',
  },
  {
    file: 'ulara-og-auth',
    accent: '#F7D774', accent2: '#A3DBC6',
    title: 'ابدأ مسارك <em>اليوم.</em>',
    lede: 'حساب واحد للمقررات والجداول والاختبارات والنتائج.',
    chip: 'ulara.app',
  },
  {
    file: 'ulara-og-colleges',
    accent: '#C2B5F4', accent2: '#F6B7A0',
    title: 'مؤسستك <em>تُبنى من بياناتها.</em>',
    lede: 'الكليات والشعب والمقررات تكتمل بعد انضمام مؤسستك.',
    chip: 'نماذج عرض موسومة',
  },
  {
    file: 'ulara-og-legal',
    accent: '#A8CCF6', accent2: '#F7D774',
    title: 'الخصوصية <em>أمانة.</em>',
    lede: 'سياسات واضحة مكتوبة بلغة بشرية: الخصوصية، الشروط، الأمان.',
    chip: 'وثائق كاملة على الموقع',
  },
  {
    /* r424-a · A13 — the world plate: copy read off the clipped
       original asset (title/lede/chip «ulara.app» partially legible,
       accents mint disc + yellow arc as rendered). */
    file: 'ulara-og-world',
    accent: '#A3DBC6', accent2: '#F7D774',
    title: 'جامعتك كلّها <em>في مسار واحد.</em>',
    lede: 'منصة أكاديمية متكاملة، عربية أولًا — من أول محاضرة إلى الشهادة.',
    chip: 'ulara.app',
  },
];

const html = (f) => `<!doctype html><html><head><meta charset="utf-8"><style>
  ${fontFace('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-arabic-400-normal.woff2', 400)}
  ${fontFace('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-latin-400-normal.woff2', 400)}
  ${fontFace('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-arabic-600-normal.woff2', 600)}
  ${fontFace('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-latin-600-normal.woff2', 600)}
  ${fontFace('Reem Kufi', 'reem-kufi-arabic-600-normal.woff2', 600)}
  ${fontFace('Reem Kufi', 'reem-kufi-latin-600-normal.woff2', 600)}
  ${fontFace('Reem Kufi', 'reem-kufi-arabic-700-normal.woff2', 700)}
  ${fontFace('Reem Kufi', 'reem-kufi-latin-700-normal.woff2', 700)}
  * { margin:0; box-sizing:border-box; }
  body { width:1200px; height:630px; overflow:hidden; direction:rtl;
    font-family:'IBM Plex Sans Arabic', sans-serif;
    background:#FBF6EC; color:#1E1A3C; position:relative; }
  .disc { position:absolute; left:-150px; bottom:-200px; width:520px; height:520px; border-radius:50%; background:${f.accent}; opacity:.5; }
  .arc { position:absolute; right:64px; top:56px; width:340px; height:340px; border-radius:0 0 0 100%; background:${f.accent2}; }
  .orbit { position:absolute; right:16px; top:106px; width:440px; height:440px; border-radius:50%; border:3px dashed rgba(30,26,60,.4); }
  .dots { position:absolute; left:88px; top:84px; width:170px; height:110px;
    background-image:radial-gradient(rgba(30,26,60,.35) 2.2px, transparent 2.2px); background-size:22px 22px; }
  .seal { position:absolute; left:250px; bottom:96px; width:92px; height:92px; border-radius:50%; background:#F7D774;
    display:grid; place-items:center; }
  .seal svg { width:54px; height:54px; }
  .wrap { position:absolute; right:132px; top:170px; width:580px; }
  .brand { font-family:'Reem Kufi','IBM Plex Sans Arabic',sans-serif; font-size:48px; font-weight:700; }
  .brand i { color:#B8680A; font-style:normal; }
  h1 { font-family:'Reem Kufi','IBM Plex Sans Arabic',sans-serif; font-size:64px; line-height:1.35; font-weight:600; margin:14px 0 22px; }
  h1 em { font-style:normal; color:#B8680A; }
  p { font-size:25px; line-height:1.8; color:#4B4768; max-width:34ch; }
  .chip { display:inline-block; margin-top:30px; padding:9px 24px; border-radius:999px; background:#1E1A3C; color:#FBF6EC; font-size:22px; font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.16), inset 0 -3px 0 rgba(0,0,0,.45), 0 0 0 1px #1E1A3C, 0 14px 24px -14px rgba(30,26,60,.5); }
</style></head><body>
  <div class="disc"></div><div class="arc"></div><div class="orbit"></div><div class="dots"></div>
  <div class="seal"><svg viewBox="0 0 24 24" fill="none"><path d="M4 13l5 5L20 6" stroke="#2B2654" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
  <div class="wrap">
    <div class="brand">أُلارا<i>.</i></div>
    <h1>${f.title}</h1>
    <p>${f.lede}</p>
    <span class="chip">${f.chip}</span>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const f of FAMILIES) {
  /* r424-a · A13: render from a real file:// document — setContent's
     about:blank origin BLOCKS file:// @font-face (measured status:
     error), silently falling back to system metrics. */
  const tmpHtml = join(tmpdir(), `${f.file}-og.html`);
  writeFileSync(tmpHtml, html(f));
  await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const fit = await page.evaluate(() => {
    const span = (sel) => {
      const e = document.querySelector(sel);
      const range = document.createRange();
      range.selectNodeContents(e);
      const rr = range.getBoundingClientRect();
      return [Math.round(rr.x), Math.round(rr.right)];
    };
    const r = document.querySelector('.wrap').getBoundingClientRect();
    return {
      wrap: [Math.round(r.left), Math.round(r.right), Math.round(r.bottom)],
      brand: span('.brand'), h1: span('h1'), lede: span('p'), chip: span('.chip'),
      fonts: [...document.fonts].filter((x) => x.status === 'loaded').length,
    };
  });
  const over = Object.entries(fit).filter(([k, v]) => Array.isArray(v) && (v[0] < 0 || v[1] > 1200));
  if (fit.wrap[0] < 0 || fit.wrap[1] > 1200 || fit.wrap[2] > 630 || over.length) {
    throw new Error(`${f.file} does not fit canvas: ${JSON.stringify({ fit, over })}`);
  }
  await page.screenshot({ path: join(OUT_DIR, `${f.file}-1200x630.png`) });
  rmSync(tmpHtml, { force: true });
  console.log('wrote', f.file, JSON.stringify(fit));
}
await browser.close();
console.log('OG family set complete');
