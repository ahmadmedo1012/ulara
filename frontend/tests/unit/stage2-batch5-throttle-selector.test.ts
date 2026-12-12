/**
 * stage2-batch5-throttle-selector.test.ts — Stage 2 batch 5 (2026-12-12).
 *
 * The Product sweep ux-probes job failed on `STALE_SELECTOR`: the
 * throttle probe waited for `h1.w369-h1`, an element the world rebuild
 * retired. The live landing hero is `h1.w2-hero-title`. The selector
 * now names the real h1; the 12,000 ms gate is unchanged. This pin
 * keeps the probe selector tied to the shipped hero markup so the
 * next rename cannot silently re-stale it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const wroot = path.resolve(root, '..');
const probe = readFileSync(path.join(wroot, 'scripts/audit/p4/probe-throttle.ts'), 'utf8');
const hero = readFileSync(
  path.join(root, 'src/components/landing/world/sections/Hero.tsx'),
  'utf8',
);

describe('stage2 batch-5 · throttle probe hero selector', () => {
  it('the probe waits for the live hero class, never the retired one', () => {
    expect(probe).toMatch(/route:\s*'\/',\s*role:\s*'PUBLIC',\s*titleSel:\s*'h1\.w2-hero-title'/);
    expect(probe).not.toMatch(/titleSel:\s*'h1\.w369-h1'/);
  });

  it('the shipped hero renders that exact h1', () => {
    expect(hero).toMatch(/<h1 className="w2-hero-title"/);
  });

  it('the paint budget gate stays 12000ms', () => {
    expect(probe).toMatch(/paintBudgetMs:\s*12000|paintBudgetMs = 12000|\{\s*cpu: 4, paintBudgetMs: 12000/);
    expect(probe).toMatch(/--timeout <ms>\s+core-content paint budget \(default 12000\)/);
  });
});

describe('stage2 batch-5 · first-paint critical path', () => {
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  const shell = readFileSync(
    path.join(root, 'src/components/layout/AppShell.tsx'),
    'utf8',
  );

  it('the LCP faces stay preloaded; the script voice does not compete', () => {
    expect(html).toContain('rel="preload" href="/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2"');
    expect(html).toContain('rel="preload" href="/fonts/reem-kufi-arabic-600-normal.woff2"');
    expect(html).toContain('rel="preload" href="/fonts/jomhuria-arabic-400-normal.woff2"');
    expect(html).not.toContain('rel="preload" href="/fonts/aref-ruqaa-arabic-400-normal.woff2"');
  });

  it('the feedback seat is lazy inside the shell, never static', () => {
    expect(shell).toMatch(/const FeedbackWidget = lazy\(\(\) =>/);
    expect(shell).not.toMatch(/^import \{ FeedbackWidget \}/m);
    expect(shell).toMatch(/<Suspense fallback=\{null\}>\s*<FeedbackWidget \/>/);
  });

  it('the transient overlays are lazy inside the shell, never static', () => {
    expect(shell).toMatch(/const OnboardingFlow = lazy\(\(\) =>/);
    expect(shell).toMatch(/const MilestoneScene = lazy\(\(\) =>/);
    expect(shell).not.toMatch(/^import \{ OnboardingFlow \}/m);
    expect(shell).not.toMatch(/^import \{ MilestoneScene \}/m);
    expect(shell).toMatch(/<Suspense fallback=\{null\}>\s*<OnboardingFlow \/>/);
    expect(shell).toMatch(/<Suspense fallback=\{null\}>\s*<MilestoneScene \/>/);
  });

  it('vite keeps app-common off the entry boot path (minShareCount 4)', () => {
    const vc = readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
    expect(vc).toMatch(/name: 'app-common',[\s\S]{0,400}minShareCount: 4/);
  });
});
