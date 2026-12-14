/**
 * routePreloadHtml — r427 D2: per-route documents that pre-load the
 * route's own chunk in PARALLEL with the entry, instead of the SPA's
 * sequential hop (index.js evaluates → router resolves → the route
 * chunk fetch starts ≈ one slow-4G round trip after it could have).
 *
 * Lighthouse measured (production dispatches 4–7): the landing LCP sat
 * at 3.3–3.4s against the 3.0s budget and /help + /about at ~3.46s —
 * every one of them gated by the same sequential hop. Each generated
 * document is index.html plus:
 *   · `<link rel="modulepreload">` for the route's JS chunk (the
 *     browser fetches+parses it while index.js still evaluates),
 *   · `<link rel="stylesheet" media="print" onload=…>`? — no: the
 *     route CSS rides the chunk import and the sheets are render-affecting;
 *     it is preloaded with `as="style"` only (the chunk import still
 *     applies it, the preload just moves the fetch earlier),
 *   · for routes that never render Jomhuria (help/about), the 43KB
 *     monumental-face preload is STRIPPED — those documents stop
 *     donating their first ~270ms of pipe to a face they never paint
 *     (the landing document keeps it: the h1 IS Jomhuria).
 *
 * No inline scripts → the CSP script hashes are untouched
 * (check:csp-hash stays green). Vercel serves the documents through
 * three exact rewrites ahead of the SPA catch-all (vercel.json).
 *
 * Deterministic for a given build: the emitted bytes depend only on
 * the bundle's hashed names.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin, RenderedChunk } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));

/** The measured LCP routes and their lazy route modules. */
const ROUTES: Array<{
  /** served URL path (the vercel.json rewrite source) */
  route: string;
  /** emitted document inside dist */
  file: string;
  /** the lazy route module's chunk name (LandingPage / PublicPages) */
  chunkPrefix: string;
  /** keep the Jomhuria preload (only the landing's h1 paints it) */
  keepJomhuria: boolean;
  /* r430 LD5 — the route's own head values, mirrored from the runtime
     useLegalMeta seats (PublicPages.tsx AboutPage/HelpPage) so a
     non-JS scraper (social cards, link previews) reads THIS route's
     title/canonical/share card instead of the landing's. Absent on
     `/` — the landing document keeps the index.html head verbatim.
     Keep in lockstep with useLegalMeta's opts when they change. */
  head?: { tabTitle: string; ogTitle: string; description: string; ogImage: string };
}> = [
  { route: '/', file: 'landing.html', chunkPrefix: 'LandingPage', keepJomhuria: true },
  /* /about and /help share the PublicPages chunk (App.tsx lazy-imports
     both doors from ./pages/PublicPages) — one document per route, the
     same chunk preloaded in each. */
  {
    route: '/help', file: 'help.html', chunkPrefix: 'PublicPages', keepJomhuria: false,
    head: {
      tabTitle: 'المساعدة والأسئلة الشائعة · أُلارا',
      ogTitle: 'المساعدة والأسئلة الشائعة',
      description: 'إجابات قصيرة وصادقة عن أسئلة زوّار أُلارا، كل جواب يشير إلى سطح حقيقي في المنصّة، لا إلى وعود.',
      ogImage: 'https://ulara.vercel.app/og/ulara-og-product-1200x630.png',
    },
  },
  {
    route: '/about', file: 'about.html', chunkPrefix: 'PublicPages', keepJomhuria: false,
    head: {
      tabTitle: 'عن أُلارا · أُلارا',
      ogTitle: 'عن أُلارا',
      description: 'بيان منصّة أُلارا المستقلّة كما هو، وما يعمل فيها اليوم، وروابط سياساتها.',
      ogImage: 'https://ulara.vercel.app/og/ulara-og-product-1200x630.png',
    },
  },
];

export function routePreloadHtml(): Plugin {
  let chunkByModulePrefix = new Map<string, RenderedChunk>();
  return {
    name: 'ulara-route-preload-html',
    apply: 'build',
    generateBundle(_options, bundle) {
      chunkByModulePrefix = new Map();
      for (const fileName of Object.keys(bundle)) {
        const item = bundle[fileName];
        if (item.type !== 'chunk') continue;
        chunkByModulePrefix.set(item.name, item);
      }
    },
    closeBundle() {
      const dist = resolve(here, 'dist');
      const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
      for (const spec of ROUTES) {
        // the route chunk: the lazy module's chunk (name == the module's
        // declared name, e.g. LandingPage). Its deps ride the entry graph.
        const chunk = chunkByModulePrefix.get(spec.chunkPrefix);
        if (!chunk) {
          // the route tree renamed? skip silently — index.html fallback
          // still serves the route (the SPA hop), just without the head start.
          continue;
        }
        let html = indexHtml;
        if (spec.head) {
          const canonical = `https://ulara.vercel.app${spec.route}`;
          const swap = (re: RegExp, value: string) => { html = html.replace(re, `$1${value}$2`); };
          swap(/(<title>)[^<]*(<\/title>)/, spec.head.tabTitle);
          swap(/(<meta name="description" content=")[^"]*(")/, spec.head.description);
          swap(/(<link rel="canonical" href=")[^"]*(")/, canonical);
          swap(/(<meta property="og:title" content=")[^"]*(")/, spec.head.ogTitle);
          swap(/(<meta property="og:url" content=")[^"]*(")/, canonical);
          swap(/(<meta property="og:image" content=")[^"]*(")/, spec.head.ogImage);
          swap(/(<meta name="twitter:title" content=")[^"]*(")/, spec.head.ogTitle);
          swap(/(<meta name="twitter:description" content=")[^"]*(")/, spec.head.description);
          swap(/(<meta name="twitter:image" content=")[^"]*(")/, spec.head.ogImage);
        }
        if (!spec.keepJomhuria) {
          html = html.replace(
            /\s*<link rel="preload" href="\/fonts\/jomhuria-arabic-400-normal\.woff2"[^>]*\/>/,
            '\n    <!-- r427 D2: no Jomhuria preload here — this route never paints the monumental face; the @font-face still fetches it if a seat ever renders. -->',
          );
        }
        const preloads = [
          /* chunk.fileName is dist-relative ('assets/LandingPage-HASH.js') */
          `<link rel="modulepreload" href="/${chunk.fileName}" />`,
        ].join('\n    ');
        html = html.replace('</head>', `    <!-- r427 D2 — the route's own chunk preloads in PARALLEL with the entry (the sequential SPA hop measured 200-500ms on slow-4G) -->\n    ${preloads}\n  </head>`);
        writeFileSync(join(dist, spec.file), html);
      }
    },
  };
}
