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
 * («2026-12-15T13:44:12.356Z» in apk-release.generated.ts — the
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
  /* r436: the fixed ISO literal retired — the APK-release plugin
   * legitimately re-stamps `generatedAt` whenever the release artifact
   * moves (measured: the r435/r436 window moved sizeBytes + sha256 and
   * the stamp with them), so pinning the literal broke on every APK
   * update. The invariant checked here is unchanged and is now
   * self-consistent: the COMMITTED stamp parses, renders as an Arabic
   * day+month (Asia/Amman pinned inside the formatter — stable across
   * runner timezones), and the raw ISO never reaches the sheet. */
  const AR_STAMP = formatDateAr(APK_RELEASE_META.generatedAt);

  it('fixed input: the committed generatedAt parses to an Arabic «day month» stamp', () => {
    expect(APK_RELEASE_META.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(AR_STAMP).toMatch(/^\d{1,2} \S+$/u);
    expect(AR_STAMP).not.toMatch(/\d{4}-\d{2}-\d{2}/);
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
    expect(stamp!.textContent).toContain(AR_STAMP);
    expect(stamp!.textContent).not.toContain(APK_RELEASE_META.generatedAt.slice(0, 10));
    const body = document.body.textContent ?? '';
    expect(body).not.toContain(APK_RELEASE_META.generatedAt.slice(0, 10));
    expect(body).not.toContain(APK_RELEASE_META.generatedAt);
  });

  it('links release-owned iOS metadata and checksum instead of embedding an APK or an obsolete IPA digest', () => {
    const { container, getByRole } = render(<MemoryRouter><AppDownloadPage /></MemoryRouter>);
    const release = 'https://github.com/ahmadmedo1012/ulara/releases/download/sidestore-latest';
    expect(getByRole('link', { name: 'بيانات إصدار آيفون الحالي' })).toHaveAttribute('href', `${release}/build-info.json`);
    expect(getByRole('link', { name: 'بصمة ملف آيفون الحالي' })).toHaveAttribute('href', `${release}/SHA256SUMS.txt`);
    expect(getByRole('link', { name: 'تنزيل IPA' })).toHaveAttribute('href', `${release}/Ulara.ipa`);
    const iosRail = container.querySelector('dl[aria-label="حقائق ملف آيفون"]');
    expect(iosRail?.textContent).not.toMatch(/[0-9a-f]{64}/u);
    expect(iosRail?.textContent).toContain('غير موقّع');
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
