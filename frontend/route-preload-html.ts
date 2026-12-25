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
 *   · `<link rel="modulepreload">` for the route's JS chunk AND its
 *     whole STATIC import closure (r437: on /login the chunk wave
 *     itself started at 2.25s on slow-4G — the chunk's own deps were
 *     discovered only after it evaluated; the closure now rides the
 *     entry's wave in parallel),
 *   · `<link rel="stylesheet" media="print" onload=…>`? — no: the
 *     route CSS rides the chunk import and the sheets are render-affecting;
 *     it is preloaded with `as="style"` only (the chunk import still
 *     applies it, the preload just moves the fetch earlier) — and with
 *     `crossorigin` (r441): the app's sheet loader fetches CSS in CORS
 *     mode (the async-css pattern's links carry crossorigin), so a
 *     preload WITHOUT it is a dead preload — the browser warns
 *     «request credentials mode does not match» and re-fetches the
 *     sheet (measured on the live root doc, deploy 3f5164a6).
 *   · for routes that never render Jomhuria (help/about), the 43KB
 *     monumental-face preload is STRIPPED — those documents stop
 *     donating their first ~270ms of pipe to a face they never paint
 *     (the landing document keeps it: the h1 IS Jomhuria).
 *   · r438 wave 5: routes whose LCP element is the kh hero (the auth
 *     funnel) seat the kh rise's OWN face — Reem Kufi Arabic 700 (9KB).
 *     MEASURED (slow-4G+4×CPU, h2): the kh hero paints Reem Kufi 700
 *     (the .auth-form-title display seat), and that face rode no
 *     preload — it was discovered only when the kinetic heading
 *     mounted (~3.07s), gating the rise; the LCP read 3.64–3.80s.
 *     Seated, the face rides the entry wave, the @font-face resolves
 *     from cache at mount, and the r437 fonts.ready gate releases the
 *     rise ~1.5s earlier. The r427 "auth paints the monumental face"
 *     premise retires with the measurement: NO visible login seat
 *     paints Jomhuria — computed families at 390 read Reem Kufi
 *     600/700 (brand + hero) + IBM Plex 400/600/700 (everything
 *     else) — so the 43KB Jomhuria preload strips from the auth
 *     documents too.
 *
 * No inline scripts → the CSP script hashes are untouched
 * (check:csp-hash stays green). Vercel serves the documents through
 * three exact rewrites ahead of the SPA catch-all (vercel.json).
 *
 * Deterministic for a given build: the emitted bytes depend only on
 * the bundle's hashed names.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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
  /** r438 wave 5 — extra font-face preloads this route's LCP paints
   *  (the kh rise waits document.fonts.ready — every face it paints
   *  must ride the entry wave, never a post-paint discovery hop) */
  preloadFonts?: string[];
  /** r441 — authed cold-start docs: the shell chunk whose closure must
   *  ride the SAME preload wave. The route chunk's own closure never
   *  includes the shell (the router that discovers the route lives
   *  INSIDE the shell), so an authed cold start walks three serial
   *  waves on slow-3G (entry → shell → route) — the p4 throttle probe
   *  measured /student/courses' core-content paint at 12400ms against
   *  its 12000ms budget exactly this way. Preloading the shell + route
   *  closures in the entry wave collapses the discovery hops. */
  shellPrefix?: string;
}> = [
  /* r441 — the root document's serving TRUTH: Vercel serves the
   * filesystem default document (index.html) for `/` BEFORE consulting
   * rewrites — the `/` → /landing.html rewrite NEVER fired on any
   * deployment (measured on the 0412d6d1 and 97d896f7 deploy URLs: `/`
   * served the plain index.html while /landing.html sat un-served at
   * 200 + wave; the LCP red it caused is the r441 N7 slice). The root
   * spec therefore patches index.html IN PLACE — the document that
   * actually serves — and the pristine SPA document moves to spa.html
   * as the catch-all destination so deep links keep the plain doc. The
   * never-served landing.html retires; the dead `/` rewrite goes from
   * vercel.json in the same change. */
  { route: '/', file: 'index.html', chunkPrefix: 'LandingPage', keepJomhuria: true },
  /* /about and /help share the PublicPages chunk (App.tsx lazy-imports
     both doors from ./pages/PublicPages) — one document per route, the
     same chunk preloaded in each. */
  { route: '/help', file: 'help.html', chunkPrefix: 'PublicPages', keepJomhuria: false },
  { route: '/about', file: 'about.html', chunkPrefix: 'PublicPages', keepJomhuria: false },
  /* r437 — the auth funnel joins: the login cell's LCP measured 3.66s
     (kh-word painted at 3.66s; its chunk wave started at 2.25s), and
     the document head start is the source fix. r438 wave 5 re-measure:
     the kh hero paints Reem Kufi 700 — that face is the seat — and NO
     visible auth seat paints Jomhuria (the r427 keep retires), so the
     monumental preload strips and the kh face seats. */
  // The canonical login route needs the same cold-start preload wave.
  { route: '/auth', file: 'auth.html', chunkPrefix: 'AuthPage', keepJomhuria: false,
    preloadFonts: ['/fonts/reem-kufi-arabic-700-normal.woff2'] },
  { route: '/login', file: 'login.html', chunkPrefix: 'AuthPage', keepJomhuria: false,
    preloadFonts: ['/fonts/reem-kufi-arabic-700-normal.woff2'] },
  // The canonical registration URL and the legacy alias share this document.
  { route: '/auth/register', file: 'register.html', chunkPrefix: 'RegisterPage', keepJomhuria: false,
    preloadFonts: ['/fonts/reem-kufi-arabic-700-normal.woff2'] },
  { route: '/forgot-password', file: 'forgot-password.html', chunkPrefix: 'ForgotPasswordPage', keepJomhuria: false,
    preloadFonts: ['/fonts/reem-kufi-arabic-700-normal.woff2'] },
  /* r442 — the remaining public SEO surfaces join the document set
     (sitemap's chrome-less sheet): guests get a chrome-less container
     (App.tsx: CollegesLayout renders the shell ONLY for signed-in
     users), so the monumental preload they inherited from index.html
     was 43KB of pure waste on the cold path — the same argument the
     r437 fold applied to /about and /help. The kh faces stay the
     default head preloads (Plex 400 + Reem 600) — these sheets paint
     body + heading text only. Canonical/og:url re-key per route (the
     inherited `https://ulara.vercel.app/` self-reference told crawlers
     every sheet was a duplicate of /). /colleges/:id stays on the SPA
     hop — a static document per dynamic id is unbounded. */
  { route: '/colleges', file: 'colleges.html', chunkPrefix: 'CollegePages', keepJomhuria: false },
  { route: '/colleges/leaderboard', file: 'colleges-leaderboard.html', chunkPrefix: 'CollegePages', keepJomhuria: false },
  { route: '/campus', file: 'campus.html', chunkPrefix: 'CampusPages', keepJomhuria: false },
  { route: '/capabilities', file: 'capabilities.html', chunkPrefix: 'CapabilityPages', keepJomhuria: false },
  { route: '/contact', file: 'contact.html', chunkPrefix: 'PublicPages', keepJomhuria: false },
  { route: '/legal/privacy', file: 'legal-privacy.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  { route: '/legal/terms', file: 'legal-terms.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  { route: '/legal/cookies', file: 'legal-cookies.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  { route: '/legal/accessibility', file: 'legal-accessibility.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  { route: '/legal/security', file: 'legal-security.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  { route: '/legal/data', file: 'legal-data.html', chunkPrefix: 'LegalPages', keepJomhuria: false },
  /* r441 — the AUTHED cold-start docs join (the throttle probe's
   * finding): the student's two most-used cold entries (bookmark /
   * refresh landings) get their shell + route closures preloaded in
   * the entry wave. The app shell never paints Jomhuria (only the
   * landing hero + the public footer do), so the monumental preload
   * strips like every chrome-less sheet. A guest hitting these URLs
   * downloads the shell wave once and is routed to /login client-side
   * — the same trade the r442 public set already made. */
  { route: '/student/courses', file: 'student-courses.html', chunkPrefix: 'CoursesPage', shellPrefix: 'AppShell', keepJomhuria: false },
  { route: '/student/dashboard', file: 'student-dashboard.html', chunkPrefix: 'DashboardPage', shellPrefix: 'AppShell', keepJomhuria: false },
];

export function routePreloadHtml(): Plugin {
  let chunkByModulePrefix = new Map<string, RenderedChunk>();
  let chunkByFile = new Map<string, RenderedChunk>();
  return {
    name: 'ulara-route-preload-html',
    apply: 'build',
    generateBundle(_options, bundle) {
      chunkByModulePrefix = new Map();
      chunkByFile = new Map();
      for (const fileName of Object.keys(bundle)) {
        const item = bundle[fileName];
        if (item.type !== 'chunk') continue;
        chunkByModulePrefix.set(item.name, item);
        chunkByFile.set(fileName, item);
      }
    },
    writeBundle() {
      const dist = resolve(here, 'dist');
      const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
      /* r441 — the SPA fallback document: the catch-all rewrite's
       * destination moves from /index.html to /spa.html (vercel.json,
       * same change) because the ROOT spec now patches index.html in
       * place — the document Vercel actually serves for `/`. Snapshot
       * the pristine document BEFORE the loop so deep links (and every
       * route without its own doc) keep exactly today's plain SPA
       * document: no wave, no double-fetch, byte-identical behaviour.
       * The write precedes the loop so it always captures the pristine
       * bytes even if a future spec were to target index.html again. */
      writeFileSync(join(dist, 'spa.html'), indexHtml);
      for (const spec of ROUTES) {
        // the route chunk: the lazy module's chunk (name == the module's
        // declared name, e.g. LandingPage). Its deps ride the entry graph.
        const chunk = chunkByModulePrefix.get(spec.chunkPrefix);
        if (!chunk) {
          // the route tree renamed? skip silently — index.html fallback
          // still serves the route (the SPA hop), just without the head start.
          continue;
        }
        // r441 — the authed shell chunk (optional): same discovery story,
        // one wave earlier. A drifted shell name degrades to the route-only
        // doc (the SPA fallback still works; only the head start shrinks).
        const shell = spec.shellPrefix ? chunkByModulePrefix.get(spec.shellPrefix) : undefined;
        if (spec.shellPrefix && !shell) {
          console.warn(`[route-preload-html] shell chunk "${spec.shellPrefix}" not found for ${spec.route} — emitting route-only doc`);
        }
        let html = indexHtml;
        if (!spec.keepJomhuria) {
          html = html.replace(
            /\s*<link rel="preload" href="\/fonts\/jomhuria-arabic-400-normal\.woff2"[^>]*\/>/,
            '\n    <!-- r427 D2: no Jomhuria preload here — this route never paints the monumental face; the @font-face still fetches it if a seat ever renders. -->',
          );
        }
        /* The route chunk plus its whole STATIC import closure, breadth-
           first (deps discovered only after the chunk evaluated — the
           second wave measured 2.25s on /login slow-4G). Dynamic
           imports stay lazy by design; fetch-preload the route's
           render-affecting CSS as=style (the chunk import still
           applies it, the preload only moves the fetch earlier).

           r437 honing, measured twice on slow-4G+4xCPU (h2, gz):
           the closure rides ONE wave with the entry, but at DEFAULT
           priority it starves the fonts + main sheet (the plate's
           handoff then re-lays-out, CLS ×6). So the whole closure
           carries fetchpriority="low" — parallel with the entry wave,
           weighted behind the head's own seats — and every file the
           head ALREADY seats (the main sheet twin, the font preloads)
           is skipped, never double-fetched. */
        const seated = new Set(
          [...indexHtml.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]!.replace(/^\//, '')),
        );
        const files: string[] = [];
        const frontiers = [chunk.fileName, ...(shell ? [shell.fileName] : [])];
        const seen = new Set<string>(frontiers);
        let frontier = frontiers;
        while (frontier.length) {
          const next: string[] = [];
          for (const f of frontier) {
            if (!seated.has(f)) files.push(f);
            for (const dep of chunkByFile.get(f)?.imports ?? []) {
              if (!seen.has(dep)) {
                seen.add(dep);
                next.push(dep);
              }
            }
          }
          frontier = next;
        }
        const css = [
          ...new Set(files.flatMap((f) => [...(chunkByFile.get(f)?.viteMetadata?.importedCss ?? [])])),
        ].filter((f) => !seated.has(f));
        /* r441 — phantom-facade guard: rolldown keeps CSS-wrapper facade
           chunks (public-sheets-r424.js & co) in the generateBundle map
           while emitting only their .css sidecar to disk — a modulepreload
           link to such a name is a guaranteed 404 (measured: exactly one
           console error per cell on /capabilities, /colleges, /campus in
           the p4 sweep, P1 ×42). The closure walk still traverses them
           (their viteMetadata.importedCss is how the route's sheets are
           collected) — only the emitted links are guarded by disk
           existence, so a link can never name a file the build dropped. */
        const emitted = (f: string) => existsSync(join(dist, f));
        const preloads = [
          ...files.filter(emitted).map((f) => `<link rel="modulepreload" href="/${f}" fetchpriority="low" />`),
          ...css.filter(emitted).map((f) => `<link rel="preload" href="/${f}" as="style" crossorigin fetchpriority="low" />`),
          ...(spec.preloadFonts ?? [])
            .filter((f) => !seated.has(f.replace(/^\//, '')))
            .map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin />`),
        ].join('\n    ');
        html = html.replace('</head>', `    <!-- r427 D2 / r437 / r438 — the route's own chunk + its static import closure preload in PARALLEL with the entry (the sequential SPA hop measured 2.25s of second wave on /login slow-4G); the kh face rides the same wave (r438 wave 5: post-paint discovery of Reem Kufi 700 gated the LCP at 3.64s) -->\n    ${preloads}\n  </head>`);
        /* r442 — the document's identity re-keys to its own route: the
           inherited canonical/og:url self-referenced `/`, telling crawlers
           every sheet (including /about and /help, r437's set) was a
           duplicate of the landing. The root document keeps its `/`. */
        if (spec.route !== '/') {
          const routeUrl = `https://ulara.vercel.app${spec.route}`;
          html = html
            .replace('rel="canonical" href="https://ulara.vercel.app/"', `rel="canonical" href="${routeUrl}"`)
            .replace('property="og:url" content="https://ulara.vercel.app/"', `property="og:url" content="${routeUrl}"`);
        }
        writeFileSync(join(dist, spec.file), html);
      }
    },
  };
}
