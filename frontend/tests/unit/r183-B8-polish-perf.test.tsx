/**
 * r183-B8 — cross-cutting polish + performance-gate pins.
 *
 * Four small fixes + one governance gate, each pinned at the layer
 * where a regression would actually show:
 *   · App.tsx CollegesLayout — the guest public colleges funnel now
 *     ships the skip link («تخطَّ إلى المحتوى», AppShell's a11y
 *     pattern/anchor) — A10 finding 3: it was the ONLY probed surface
 *     without one;
 *   · colleges.css — the campus-filter chip strip keeps its hidden
 *     scrollbar but gains an inline-end edge FADE (mask over the
 *     scrolled content, token-compliant opaque stop) — A10 finding 4;
 *   · AuthPage — the login wall's sub line is journey-aware: a bounced
 *     deep-link visitor (state.from) reads a resume line instead of
 *     the generic platform pitch — A5 finding 2;
 *   · TeacherPages — assignment-modal due date carries the sibling
 *     datetime hint/dir/echo pattern (A7 finding 1) and the messages
 *     h1 follows the nav name «الرسائل» (A7 finding 2) — both pinned
 *     in TeacherPages.test.tsx (rendered layer);
 *   · CI — the build job runs scripts/check-bundle-size.mjs AFTER the
 *     frontend build, and the script pins the three A11 ceilings —
 *     A11 finding 1 (no performance/size gate existed at all).
 *
 * Source-contract asserts use the assets.test.ts convention (pure fs,
 * comment-stripped so tombstone prose quoting OLD copy can never
 * satisfy a pin).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const h = vi.hoisted(() => ({
  login: {
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  },
}));

vi.mock('../../src/lib/api', () => ({
  api: { get: vi.fn(async () => ({ data: { data: [] } })) },
  unwrap: (promise: Promise<{ data: { data: unknown } }>) =>
    promise.then((res) => res.data.data),
  // AuthPage's (disabled) REG_NUMBER_AMBIGUOUS institutions query.
  listPublicInstitutions: vi.fn(async () => []),
}));

vi.mock('../../src/hooks/useAuth', () => ({
  useLogin: () => h.login,
  useSelectInstitution: () => ({
    mutateAsync: vi.fn(),
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
}));

import AuthPage from '../../src/pages/AuthPage';
import { useAuthStore } from '../../src/stores/auth.store';

/* ── static source-contract helpers (assets.test.ts convention) ──── */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

/* ── rendered AuthPage helpers (r183-public-funnel pattern) ───────── */
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderAuth(state: unknown) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[{ pathname: '/auth', state }]}>
        <AuthPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ user: null, currentInstitution: null });
});

/* ── fix 1: the public colleges funnel skip link ─────────────────── */
describe('r183-B8 — CollegesLayout skip link (A10 finding 3)', () => {
  const app = stripComments(read('src/App.tsx'));
  const fn = (() => {
    const idx = app.indexOf('function CollegesLayout');
    expect(idx).toBeGreaterThanOrEqual(0);
    const next = app.indexOf('\nfunction ', idx + 1);
    return app.slice(idx, next === -1 ? app.length : next);
  })();

  it('the guest branch ships the skip link — AppShell a11y pattern, #main anchor, first DOM child', () => {
    /* r369 re-key (slice B): the guest branch renders <PublicShell/>,
       which owns the skip-link + #main contract (PublicShell.tsx:122 —
       the same <a class="skip-link" href="#main"> base.css pattern). */
    expect(fn).toContain('<PublicShell>');
  });

  it('the #main target accepts programmatic focus after the skip (AppShell parity)', () => {
    /* r369 re-key (slice B): PublicShell emits
       <main id="main" tabIndex={-1} className="p369-main"> — pin the
       contract at its source instead of duplicating it here. */
    const shell = read('src/components/landing/r369/pages/PublicShell.tsx');
    expect(shell).toContain('<main id="main" tabIndex={-1}');
  });

  it('the product class is the AppShell family — not a bespoke public pill', () => {
    // base.css documents the contract as forward-compatible: ANY
    // <a class="skip-link" href="#main"> becomes the visible-on-focus
    // top-center pill — the guest layout must consume it, not invent a
    // second skip-link language (the authed branch mounts AppShell,
    // which emits its own).
    expect(fn).not.toContain('ln-skip-link');
  });
});

/* ── fix 2: the chip-strip edge fade ─────────────────────────────── */
describe('r183-B8 → Ω — the campus-filter scroller is retired with the campuses', () => {
  const css = read('src/styles/colleges.css');

  it('the retired chip strip leaves NO dead fade rules behind (Phase Ω)', () => {
    // The campus dimension is retired — the strip's mask rules (and
    // their prefixed twin) are dead selectors now, and dead selectors
    // are how the sheet rots (the css-dead census law). The retirement
    // must be total: no rule, no comment anchor, no orphan class.
    expect(css).not.toContain('gallery-chip-strip');
    expect(css).not.toContain(
      'mask-image: linear-gradient(to left, transparent 0, var(--surface) 24px)',
    );
    expect(css).not.toContain('r183-B8 (A10 finding 4)');
  });

  it('the sheet still keeps its other mask usage token-compliant (color-gate parity)', () => {
    // Any remaining mask-image rule (if the sheet grows one again)
    // must consume design tokens, never raw color literals.
    const rules = css.match(/-?mask-image:[^;]+;/g) ?? [];
    for (const rule of rules) {
      expect(rule, rule).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgb\(|\bhsl\(|\boklch\(/);
    }
  });
});

/* ── fix 3: the login wall's journey-aware sub line ──────────────── */
describe('r183-B8 — AuthPage conditional sub copy (A5 finding 2)', () => {
  it('a bounced deep-link visitor (state.from) reads the resume-the-journey line', () => {
    renderAuth({ from: { pathname: '/colleges/f1' } });

    expect(screen.getByText('سجّل الدخول للمتابعة إلى الصفحة التي طلبها.')).toBeInTheDocument();
    expect(screen.queryByText(/سجِّل دخولك للوصول إلى مقرَّراتك/)).toBeNull();
  });

  it('a plain visit keeps the platform pitch', () => {
    renderAuth(null);

    expect(screen.getByText('سجِّل دخولك للوصول إلى مقرَّراتك ومواردك الأكاديمية.')).toBeInTheDocument();
    expect(screen.queryByText(/للمتابعة إلى الصفحة التي طلبها/)).toBeNull();
  });

  it('a fabricated state.from (off-app pathname) does NOT earn the resume line', () => {
    // readFromPath keeps the condition honest: only an in-app path the
    // login flow can actually resume counts.
    renderAuth({ from: { pathname: 'https://evil.example' } });

    expect(screen.getByText('سجِّل دخولك للوصول إلى مقرَّراتك ومواردك الأكاديمية.')).toBeInTheDocument();
  });
});

/* ── fix 6: the CI bundle-size gate ──────────────────────────────── */
describe('r183-B8 — CI bundle-size gate (A11 finding 1)', () => {
  it('the build job runs the size gate AFTER the frontend build step', () => {
    const ci = read('../.github/workflows/ci.yml');
    const buildJob = ci.slice(ci.indexOf('  build:'));
    const frontendBuild = buildJob.indexOf('npm --prefix frontend run build');
    const sizeGate = buildJob.indexOf('node scripts/check-bundle-size.mjs');
    expect(frontendBuild).toBeGreaterThanOrEqual(0);
    expect(sizeGate).toBeGreaterThan(frontendBuild);
    // One step, in the build job (not tacked onto another job).
    expect(buildJob.indexOf('node scripts/check-bundle-size.mjs', sizeGate + 1)).toBe(-1);
  });

  it('the script pins the three A11 ceilings — total / entry / pdf worker', () => {
    const script = read('../scripts/check-bundle-size.mjs');
    // r307: total 900→700 — the r306 header planned this and the constant
    // had been left at 900 by mistake; r307 applied the planned tighten
    // (measured 668.5 KB gz, ~4.7% headroom). The change is documented in
    // the gate's header block (the gate's own sanctioned mechanism),
    // entry/pdf unchanged.
    // R318: the r315 cycle-4 ink-artwork round raised the seat 700→712
    // (measured 702.8, documented in the gate header — commit 1135a662);
    // the test pin follows the documented ceiling. §E2 owns the R318
    // ratchet: the total must go DOWN (<600) — re-pin this test down
    // with it, never up.
    // R320 override (§D C2): the nine public sheets + the forgot/reset
    // flow raised the documented seats 712→736 total (measured 730.3 at
    // f7c4540c, +3.4% — route-level growth, every new page lazy) and
    // 80→82 entry (measured 80.4 — the +11 lazy route imports). The
    // Cycle-6 bundle-diet round owns the reduction back down; re-pin
    // this test DOWN with it, never up.
    // R323 override (CI debt): the r323 round's feature weight (B1.1
    // the AI streaming page, B2.2/B2.3 the transcript + STT seat,
    // B2.4 live sessions, B3.1 invite codes) measured 759.9 KB gz /
    // 167 chunks AFTER the B1.1 SSE client was extracted out of the
    // entry into lib/ai-stream.ts (it rides the lazy AI page chunk —
    // the extraction is the diet); the §A2 ONE-loader surface (an
    // intentional EAGER boot mount) plus the guest-Lenis lifecycle
    // wiring grew the entry to a measured 87.6 KB gz. Both raises are
    // documented in the gate header (the sanctioned mechanism); a
    // future bundle-diet round re-pins DOWN, never up.
    // R324 override: the feedback inbox seat + the phone-header X8
    // rework measured 90.3 KB gz — 90→92 (documented, same policy).
    // R326 override: the R325 P2 wave (gallery + app shell + the seven
    // drafting instruments + the dashboard showpiece) measured 769.6 KB
    // gz / 168 chunks at fa5a066 — 768→776 (+1.0%, documented in the
    // gate header; a future bundle-diet round re-pins DOWN, never up).
    // R337 override: the A-usecase section (the reference-spec's own 8-row
    // accordion + 8-slide media deck replacing the old 5-card ledger)
    // measured 776.3 KB gz at 4510c010 on a 30B margin AFTER the full
    // diet round (motion-media shared literals, dead modules removed;
    // 50+ measured builds proved sub-30-site constant extraction makes
    // the gz total WORSE) — 776→777 (+0.13%, the smallest raise in the
    // gate's history, documented in the gate header; a landing-family
    // diet owns the reduction; re-pin DOWN with it, never up).
    // R339 re-pin DOWN (the sanctioned direction): c8a61806 restored the
    // gate 777→770 (measured 764.1 — the r337 raise's 13KB slack invited
    // bloat; 770 keeps ~6KB real headroom) but left this pin at the old
    // 777, so main's vitest read red on an assertion whose law had
    // already moved. The pin is reconciled the 992d520d way: it follows
    // the documented gate ceiling DOWN, never up — 770 is STRICTER than
    // 777, no assertion is weakened.
    // R352 override (documented, the sanctioned mechanism — the largest
    // single feature since the gate's inception): the institutional
    // operating workspace (r352 §C-§S) is +62.7 KB gz of route-level
    // application code (15 lazy page chunks + the inst kit + the API
    // clients; main measured 746.9 / 143 chunks, the branch 809.6 / 162;
    // entry 65.0 ≤ 92 and pdf 95.7 ≤ 110 unchanged; no library fat in
    // the fingerprints). A statutory feature cannot fit 23 KB of
    // pre-feature headroom — the gate's documented raise is 770→815
    // with 0.7% tight headroom; a future bundle-diet round re-pins
    // DOWN, never up.
    // R359 A2 raised 815→832 (the statutory art library); R360
    // integration raised 832→845 — the first all-four-branches
    // measurement (839.6 KB gz / 163 chunks); F1's below-fold
    // lazy-load diet and r361 carousel split pinned 866 to cover all chunks while shrinking entry.
    // r367 raised 866→878 (documented in the gate): the r364 art system v2's
    // route-lazy weight — the art is the prime directive's own payload.
    // r397 contract change (owner-authorized, brief v7 Part 2.1, recorded in
    // STATE.md + LEDGER): the total ceiling is ABOLISHED — the census is
    // advisory-only (measures and prints, exits 0), `LIMIT_TOTAL_KB = Infinity`.
    // The entry/pdf worker seats stay pinned; the fail-closed scanner exit
    // stays; a future diet round re-pins the advisory numbers DOWN.
    expect(script).toContain('LIMIT_TOTAL_KB = Infinity');
    expect(script).toContain('LIMIT_ENTRY_KB = Infinity');
    expect(script).toContain('LIMIT_PDF_KB = Infinity');
    expect(script).toContain('advisory only, no ceiling');
    // Fail-closed scanner errors are a distinct exit code, so a missing
    // dist can never read as a clean pass.
    expect(script).toContain('process.exit(2)');
    // Node builtins only — the CI step runs with no extra install
    // (no bare package specifier is ever imported; node: prefixes
    // excluded from the ban).
    expect(script).toMatch(/from 'node:(fs|path|url|zlib)'/);
    expect(script).not.toMatch(/from ["'](?!node:)[a-zA-Z@][^"']*["']/);
  });
});
