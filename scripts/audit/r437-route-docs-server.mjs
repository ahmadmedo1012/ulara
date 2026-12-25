#!/usr/bin/env node
/**
 * r437-route-docs-server — mirrors the vercel.json rewrites locally so
 * the route documents (login.html / register.html / …) can be measured
 * at their REAL URLs (the router must see /login, not /login.html).
 * Static file server + the exact rewrites ahead of the SPA catch-all.
 *
 * Usage:
 *   node scripts/audit/r437-route-docs-server.mjs [port] [distDir]              # http/1.1
 *   H2_CERT=cert.pem H2_KEY=key.pem node … [port] [distDir]                     # http/2 (TLS)
 *   DOCS_OFF=1 …                                                                # plain SPA catch-all (A/B)
 */
import { createServer } from 'node:http';
import { createSecureServer } from 'node:http2';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.argv[2] ?? 5391);
const DIST = process.argv[3] ?? new URL('../../frontend/dist', `file://${process.cwd()}`).pathname;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

/* vercel.json rewrites (exact, ahead of the catch-all) */
/* r441 — `/` maps to index.html because Vercel serves the filesystem
 * default document for `/` BEFORE consulting rewrites (measured on the
 * 0412d6d1/97d896f7 deploy URLs: the old `/` → landing.html rewrite
 * never fired; the plain index.html served). The root route doc patches
 * index.html in place; spa.html (the pristine document) is the catch-all
 * destination — mirroring vercel.json's actual routing. */
const DOCS = { '/': 'index.html', '/help': 'help.html', '/about': 'about.html', '/auth': 'auth.html', '/login': 'login.html', '/auth/register': 'register.html', '/register': 'register.html', '/forgot-password': 'forgot-password.html', '/colleges': 'colleges.html', '/colleges/leaderboard': 'colleges-leaderboard.html', '/campus': 'campus.html', '/capabilities': 'capabilities.html', '/contact': 'contact.html', '/legal/privacy': 'legal-privacy.html', '/legal/terms': 'legal-terms.html', '/legal/cookies': 'legal-cookies.html', '/legal/accessibility': 'legal-accessibility.html', '/legal/security': 'legal-security.html', '/legal/data': 'legal-data.html', '/student/courses': 'student-courses.html', '/student/dashboard': 'student-dashboard.html' };

async function serve(pathname) {
  /* /api mirrors Vercel's function contract: JSON error, never HTML */
  if (pathname.startsWith('/api/')) return { code: 404, type: 'application/json', body: Buffer.from(JSON.stringify({ error: 'not_found' })) };
  let file = null;
  if (!process.env.DOCS_OFF && DOCS[pathname]) {
    file = join(DIST, DOCS[pathname]);
  } else {
    const candidate = join(DIST, normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
    try {
      const s = await stat(candidate);
      if (s.isFile()) file = candidate;
      else if (s.isDirectory()) file = join(candidate, 'index.html');
    } catch { /* fall through */ }
    // /document/:filename is a viewer page, not a static PDF fetch. Keep
    // the exception to one flat PDF filename, like the client route gate.
    const viewerFilename = pathname.startsWith('/document/') ? pathname.slice('/document/'.length) : '';
    const isPdfViewerPath = viewerFilename.toLowerCase().endsWith('.pdf') &&
      !viewerFilename.includes('..') && !/[\\/]/.test(viewerFilename);
    if (!file && (!extname(pathname) || isPdfViewerPath)) file = join(DIST, 'spa.html');
  }
  if (!file) return { code: 404, type: 'text/plain', body: Buffer.from('not found') };
  let body = await readFile(file);
  const type = MIME[extname(file)] ?? 'application/octet-stream';
  const compressible = /javascript|css|html|svg|json/.test(type);
  if (compressible) body = gzipSync(body, { level: 6 });
  return { code: 200, type, body, gzip: compressible };
}

if (process.env.H2_CERT && process.env.H2_KEY) {
  /* NB: the stream handler goes through `.on('stream')` — the
     constructor-handler form activates Node's compat layer and the
     stream arrives as an Http2ServerRequest without .respond(). */
  createSecureServer({
    key: readFileSync(process.env.H2_KEY),
    cert: readFileSync(process.env.H2_CERT),
    settings: { maxConcurrentStreams: 128 },
  }).on('stream', async (stream, headers) => {
    try {
      const out = await serve(decodeURIComponent(new URL(headers[':path'], 'http://x').pathname));
      const head = { ':status': out.code, 'content-type': out.type, 'cache-control': 'no-store' };
      if (out.gzip) head['content-encoding'] = 'gzip';
      stream.respond(head);
      stream.end(out.body);
    } catch (e) {
      stream.respond({ ':status': 500, 'content-type': 'text/plain' });
      stream.end(String(e?.message ?? e));
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`route-docs h2 on https://127.0.0.1:${PORT}`));
} else {
  createServer(async (req, res) => {
    try {
      const out = await serve(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
      const head = { 'content-type': out.type, 'cache-control': 'no-store' };
      if (out.gzip) head['content-encoding'] = 'gzip';
      res.writeHead(out.code, head);
      res.end(out.body);
    } catch (e) {
      res.writeHead(500).end(String(e?.message ?? e));
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`route-docs on http://127.0.0.1:${PORT}`));
}
