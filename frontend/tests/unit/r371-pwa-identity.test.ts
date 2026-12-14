/**
 * r371 — the installed-app identity, pinned to ONE ground.
 *
 * Measured drift: index.html announced the cream first frame (#F6F0E4), while
 * the manifest (splash + status bar of an installed PWA) and the offline card
 * still carried the retired paper #F2F1EC — and the offline card still painted
 * the retired royal #2540D9, the square `border-radius: 0` and the IBM Plex
 * stack. A phone user saw the old identity at exactly the two moments the
 * product has no JS to soften: installation and disconnection.
 *
 * This file pins the three surfaces to the design-token source of truth, so
 * the next identity move cannot leave one of them behind.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

const CREAM = '#FBF6EC'; // r401 world re-key
const NIGHT = '#141126'; // r401 world re-key
const FRAME = '#1F1A3A';

describe('r371 — install and offline surfaces speak the r369 canon', () => {
  it('the manifest background is the night ground and its theme the night surface', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    const html = read('index.html');
    expect(manifest.background_color).toBe(NIGHT);
    expect(manifest.theme_color).toBe(FRAME);
    // the light theme-color meta is the browser-chrome twin of that ground
    expect(html).toContain(`content="${CREAM}" media="(prefers-color-scheme: light)"`);
    expect(manifest.display).toBe('standalone');
    expect(manifest.lang).toBe('ar');
    expect(manifest.dir).toBe('rtl');
  });

  it('the offline card paints the cream/night grounds and the amber signal', () => {
    const offline = read('public/offline.html');
    expect(offline).toContain(`--bg: ${CREAM}`);
    expect(offline).toContain(`--bg: ${NIGHT}`);
    expect(offline).toContain('--amber: #B8680A'); // r401 world re-key: the amber-deep glyph register
    // honest retry action, still a real link
    /* r405 merge pin: real reload <button> (public lane click law), was dead <a href="">
       r424-a · A10: reload rides the CSP-hashed inline script (the
       onclick attribute is blocked by prod script-src) + 'online'
       auto-retry — pinned in r327-pwa-sw.test.ts, mirrored here. */
    expect(offline).toContain('<button type="button" id="retry">أعد المحاولة</button>');
    expect(offline).not.toContain('onclick=');
    // notch-safe: the card pads by the device insets it can see
    expect(offline).toContain('env(safe-area-inset-top)');
    expect(offline).toContain('viewport-fit=cover');
  });

  it('no retired identity survives on the offline card', () => {
    const offline = read('public/offline.html');
    expect(offline).not.toContain('#2540D9'); // royal — info/link only now
    expect(offline).not.toContain('#F2F1EC'); // the retired paper ground
    expect(offline).not.toContain('border-radius: 0'); // the retired square
    /* r424-a · A10: the Plex ban is RETIRED — the plate now loads the
       self-hosted Plex/Reem faces for error-sheet parity (they ride
       the SW runtime font cache; system-ui remains the fallback).
       The retired identity stays retired: royal blue + old paper. */
    expect(offline).toContain('@font-face { font-family: "IBM Plex Sans Arabic"');
  });

  it('iOS can open the home-screen icon as an app window (standalone trio)', () => {
    const html = read('index.html');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="أُلارا" />');
    expect(html).toContain('apple-mobile-web-app-status-bar-style');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/brand/icon-180.png" />');
  });
});
