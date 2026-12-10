/**
 * apkRelease — r378 WP2 (D02): the /app distribution sheet's release
 * facts, read from the release ASSETS at BUILD time.
 *
 * Why build time: the browser cannot read them at runtime. GitHub's
 * release-download redirects carry no CORS headers (the first 302 hop
 * fails the fetch), and the REST API is rate-limited per IP — a page
 * that depended on it would show nothing exactly when a reader needs it
 * (and the hermetic e2e transport would count the failed request).
 * The repo's own build (Vercel deploy / CI) has no such limits, and the
 * values it bakes in are as fresh as the deploy itself.
 *
 * Sources (all rate-limit-free, no API):
 *   · size  — HEAD the direct APK URL → content-length (exact bytes)
 *   · sha256 — GET the release's SHA256SUMS.txt asset → the ulara.apk line
 *   · version — the rolling release's title from releases.atom
 *     («… v1.2.3 …»), falling back to the mobile app config's static
 *     version string
 *
 * The plugin regenerates `src/data/apk-release.generated.ts` and the
 * APK-direct QR (`public/media/app/qr-apk.svg`) at buildStart (the
 * tokens.generated.css convention: committed generated files, refreshed
 * by every build; dev and vitest read the committed copies and never
 * touch the network). Every value degrades to null on failure — the
 * page shows «—» and leans on the releases-page link (the order's
 * required fallback) instead of inventing a number.
 */
import type { Plugin } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, 'src/data/apk-release.generated.ts');
const QR_OUT = resolve(here, 'public/media/app/qr-apk.svg');

const APK_URL = 'https://github.com/ahmadmedo1012/ulara/releases/latest/download/ulara.apk';
const SUMS_URL = 'https://github.com/ahmadmedo1012/ulara/releases/latest/download/SHA256SUMS.txt';
const ATOM_URL = 'https://github.com/ahmadmedo1012/ulara/releases.atom';
const APP_CONFIG = resolve(here, '../apps/mobile/app.config.ts');

/* The APK-direct QR — r378 WP2 (D02): ONE <path> of per-module FILLED
 * RECTS (the r355 construction; the library's own svg output is
 * STROKE-based and renders as a plate when re-filled — the decode pin
 * in tests/e2e/app-download.e2e.ts caught it), crispEdges, a fixed
 * white scan plate + the approved ink, a 4-module quiet zone.
 * Deterministic for a fixed URL: every build writes the same bytes. */
function buildApkQrSvg(): string {
  const qr = QRCode.create(APK_URL, { errorCorrectionLevel: 'M' });
  const quiet = 4;
  const size = qr.modules.size;
  const data = qr.modules.data;
  let d = '';
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (data[y * size + x]) {
        const px = x + quiet;
        const py = y + quiet;
        d += `M${px},${py}H${px + 1}V${py + 1}H${px}z`;
      }
    }
  }
  const box = size + quiet * 2;
  return `<svg width="396" height="396" viewBox="0 0 ${box} ${box}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="رمز QR لرابط تنزيل حزمة أندرويد المباشر">
  <!-- Ulara app sheet QR — encodes the DIRECT APK download URL (the
       rolling «latest» release, r378 WP2). One path of filled module
       rects (the r355 construction), one quiet-zone plate, the approved
       ink on a fixed white scan surface. Regenerated at every build by
       frontend/apk-release-plugin.ts (deterministic for this URL). -->
  <rect width="${box}" height="${box}" fill="#FFFFFF"/>
  <path d="${d}" fill="#1A1713"/>
</svg>
`;
}

/* (not exported — the plugin's own shape; the deadcode ratchet counts
 * exported-but-never-imported types) */
interface ApkReleaseMeta {
  version: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  generatedAt: string;
}

async function timedFetch(url: string, init: RequestInit, ms: number): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, redirect: 'follow' });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function readSizeBytes(): Promise<number | null> {
  const res = await timedFetch(APK_URL, { method: 'HEAD' }, 10_000);
  const len = res?.ok ? Number(res.headers.get('content-length')) : NaN;
  return Number.isFinite(len) && len > 0 ? len : null;
}

async function readSha256(): Promise<string | null> {
  const res = await timedFetch(SUMS_URL, { method: 'GET' }, 10_000);
  if (!res?.ok) return null;
  const text = await res.text().catch(() => '');
  const m = /^([0-9a-f]{64})\s+ulara\.apk\s*$/m.exec(text);
  return m ? m[1]! : null;
}

async function readReleaseVersion(): Promise<string | null> {
  const res = await timedFetch(ATOM_URL, { method: 'GET' }, 10_000);
  if (res?.ok) {
    const xml = await res.text().catch(() => '');
    const title = /<title[^>]*>([^<]+)<\/title>/.exec(xml)?.[1] ?? '';
    const v = /v(\d+\.\d+\.\d+(?:-\d+[a-z0-9.-]*)?)/i.exec(title)?.[1];
    if (v) return v;
  }
  /* the mobile app config's static version (the value the release lane
   * itself reads through expo config) — regex, not import: the file is
   * CommonJS-adjacent TS outside frontend's root. */
  try {
    const src = readFileSync(APP_CONFIG, 'utf8');
    const m = /version:[^|]*\|\|\s*["']([^"']+)["']/.exec(src);
    if (m) return m[1]!;
  } catch { /* unreadable config — null, never a guess */ }
  return null;
}

function emit(meta: ApkReleaseMeta): void {
  const body = `/**
 * apk-release.generated.ts — r378 WP2 (D02): the release facts the /app
 * sheet shows. GENERATED at build time by frontend/apk-release-plugin.ts
 * (HEAD the APK → size, GET SHA256SUMS.txt → sha256, releases.atom →
 * version; the same plugin regenerates the APK-direct QR svg). Never
 * hand-edit; regenerate with \`npm run build -w frontend\`.
 * A null value means “not readable at build time” — the page shows «—»
 * and leans on the releases-page link. Committed copy = dev/vitest truth.
 */
export const APK_RELEASE_META = ${JSON.stringify(meta, null, 2)} as const;
`;
  /* r405 hygiene: the FACTS (version/size/sha256) decide the bytes; a
     bare generatedAt tick must never dirty the tree. If the committed
     file already carries the same facts, keep its timestamp instead of
     rewriting — a clean checkout stays clean after a build (the same
     convention as the deterministic QR below). */
  const facts = (m: ApkReleaseMeta) => `${m.version}|${m.sizeBytes}|${m.sha256}`;
  let existing: ApkReleaseMeta | null = null;
  try {
    existing = JSON.parse(readFileSync(OUT, 'utf8').match(/APK_RELEASE_META = ([\s\S]*?) as const;/)?.[1] ?? 'null');
  } catch { existing = null; }
  const bodyWith = (m: ApkReleaseMeta) =>
    body.replace(/export const APK_RELEASE_META = [\s\S]* as const;/,
      `export const APK_RELEASE_META = ${JSON.stringify(m, null, 2)} as const;`);
  if (existing && facts(existing) === facts(meta)) {
    writeFileSync(OUT, bodyWith(existing));
  } else {
    writeFileSync(OUT, bodyWith(meta));
  }
  /* the QR is deterministic — only rewrite when the bytes differ, so a
   * clean checkout stays clean after a build */
  const qr = buildApkQrSvg();
  let current: string | null = null;
  try {
    current = readFileSync(QR_OUT, 'utf8');
  } catch { /* first build on a fresh clone */ }
  if (current !== qr) writeFileSync(QR_OUT, qr);
}

export function apkRelease(): Plugin {
  return {
    name: 'ulara-apk-release',
    apply: 'build',
    async buildStart() {
      const [version, sizeBytes, sha256] = await Promise.all([
        readReleaseVersion(),
        readSizeBytes(),
        readSha256(),
      ]);
      const meta: ApkReleaseMeta = {
        version,
        sizeBytes,
        sha256,
        generatedAt: new Date().toISOString(),
      };
      emit(meta);
      this.info(
        `apk-release: version=${version ?? '—'} size=${sizeBytes ?? '—'} sha256=${sha256 ? `${sha256.slice(0, 12)}…` : '—'}`,
      );
    },
  };
}
