/**
 * AppDownloadPage-date.test.tsx — r431 slice 16 (inventory-2 minor).
 *
 * The /app colophon stamp rendered the build stamp's raw ISO date
 * (`APK_RELEASE_META.generatedAt.slice(0, 10)` → «2026-12-14») inside
 * Arabic copy. The seat now routes through house formatDateAr
 * (lib/format.ts — day+month, ar-LY, Asia/Amman) with the slice-14
 * invalid guard `|| '—'`: formatDateAr returns '—' for null/empty
 * and '' (via formatDate's guard) for an unparseable string, so the
 * `|| '—'` keeps the absent convention with no raw ISO ever able to
 * surface. No prior unit suite rendered AppDownloadPage (the e2e
 * belt in tests/e2e/app-download.e2e.ts never asserted the stamp),
 * so this file is the page's unit home for the date seat.
 *
 * The fixed input is the committed generated stamp
 * («2026-12-14T20:27:03.016Z» in apk-release.generated.ts — the
 * plugin keeps it while the release facts are unchanged, r405
 * hygiene), which formatDateAr renders as «14 ديسمبر» in every
 * runner timezone (Asia/Amman is pinned inside the formatter).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { AppDownloadPage } from '../../src/pages/AppDownloadPage';
import { APK_RELEASE_META } from '../../src/data/apk-release.generated';
import { formatDateAr } from '../../src/lib/format';

/* ── static-source helpers (the fleet convention) ─────────────────── */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

beforeEach(() => {
  /* the live-version seat fetches /status — answer honestly offline
   * (non-ok → the page's error branch; the stamp renders regardless) */
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('r431 slice 16 — the /app stamp date speaks Arabic', () => {
  it('fixed input: the committed generatedAt formats to «14 ديسمبر», never its raw ISO slice', () => {
    expect(APK_RELEASE_META.generatedAt).toBe('2026-12-14T20:27:03.016Z');
    expect(APK_RELEASE_META.generatedAt.slice(0, 10)).toBe('2026-12-14');
    expect(formatDateAr(APK_RELEASE_META.generatedAt)).toBe('14 ديسمبر');
  });

  it('renders the Arabic stamp date and no raw ISO anywhere on the sheet', () => {
    const { container } = render(
      <MemoryRouter>
        <AppDownloadPage />
      </MemoryRouter>,
    );
    const stamp = container.querySelector('.lg-colophon-stamp');
    expect(stamp).toBeTruthy();
    expect(stamp!.textContent).toContain('آخر تحديث:');
    expect(stamp!.textContent).toContain('14 ديسمبر');
    expect(stamp!.textContent).not.toContain('2026-12-14');
    const body = document.body.textContent ?? '';
    expect(body).not.toContain('2026-12-14');
    expect(body).not.toContain(APK_RELEASE_META.generatedAt);
  });

  it('the absent-render guard holds: unparseable → «—» (slice-14 pattern), null → «—»', () => {
    expect(formatDateAr('not-a-date')).toBe('');
    expect(formatDateAr('not-a-date') || '—').toBe('—');
    expect(formatDateAr(null)).toBe('—');
    expect(formatDateAr(null) || '—').toBe('—');
  });

  it('source contract: the seat routes through formatDateAr with the guard — no ISO slice survives', () => {
    const live = stripComments(read('src/pages/AppDownloadPage.tsx'));
    expect(live).toContain("formatDateAr(APK_RELEASE_META.generatedAt) || '—'");
    expect(live).not.toContain('generatedAt.slice(0, 10)');
  });
});
