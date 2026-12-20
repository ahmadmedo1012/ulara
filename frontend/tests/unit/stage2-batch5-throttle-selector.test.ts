/**
 * stage2-batch5-throttle-selector.test.ts — Stage 2 batch 5 (2026-12-12).
 *
 * The throttle probe measures the active, painted Terminal hero beat.
 * Its 12,000 ms paint budget is unchanged.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const wroot = path.resolve(root, '..');
const probe = readFileSync(path.join(wroot, 'scripts/audit/p4/probe-throttle.ts'), 'utf8');
const hero = readFileSync(
  path.join(root, 'src/components/landing/terminal/TerminalHero.tsx'),
  'utf8',
);

describe('stage2 batch-5 · throttle probe hero selector', () => {
  it('times the active visible hero beat instead of the landmark-only heading', () => {
    expect(probe).toContain(`titleSel: '[data-terminal-hero-title][data-active="true"]'`);
    expect(probe).not.toMatch(/titleSel:\s*'h1\.(w369-h1|w2-hero-title)'/);
    expect(hero).toContain('data-terminal-hero-title data-active={String(i === 0)}');
    expect(hero).toContain('className="tl-visually-hidden"');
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

  it('only the critical Terminal Arabic body font competes for first paint', () => {
    expect(html.match(/rel="preload" href="\/fonts\/[^"]+/g)).toEqual([
      'rel="preload" href="/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
    ]);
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

  it('vite keeps app-common off the entry boot path (minShareCount 2)', () => {
    const vc = readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
    expect(vc).toMatch(/name: 'app-common',[\s\S]{0,400}minShareCount: 2/);
  });
});
