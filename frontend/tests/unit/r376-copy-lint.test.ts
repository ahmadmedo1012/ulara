/**
 * r376 — the tone law as a test.
 *
 * `scripts/audit/voice/copy-lint.mjs` is the deterministic checker (banned
 * game vocabulary, mixed Arabic-Indic/Latin numerals, shouty copy). This
 * spec runs it as a child process and asserts a clean tree, so the r374
 * voice amendment cannot silently regress: a page that starts calling a
 * badge «وسام» fails the suite before it reaches a screenshot.
 *
 * The CLI form is deliberate — the same command the remote agent can wire
 * into CI (see docs/redesign/r376/REQUESTS-FOR-REMOTE.md), so the gate and
 * its CI invocation can never drift apart.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/* `import.meta.url` is an http URL under the jsdom environment, and the cwd
 * depends on how vitest was invoked (`cd frontend && npx vitest` vs
 * `npx vitest --root frontend`). Find the repo by the tool itself. */
const repoRoot = [process.cwd(), resolve(process.cwd(), '..')].find((dir) =>
  existsSync(resolve(dir, 'scripts/audit/voice/copy-lint.mjs')),
) ?? resolve(process.cwd(), '..');
const lintPath = resolve(repoRoot, 'scripts/audit/voice/copy-lint.mjs');

const runLint = (): { status: number; out: string } => {
  try {
    const out = execFileSync('node', [lintPath, '--json'], {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return { status: 0, out };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string };
    return { status: failed.status ?? 1, out: failed.stdout ?? '' };
  }
};

describe('r376 tone lint', () => {
  it('finds no banned game vocabulary, mixed numerals or shouty copy in frontend/src', () => {
    const { status, out } = runLint();
    const report = JSON.parse(out) as {
      violations: { file: string; line: number; word: string; text: string }[];
      warnings: unknown[];
      files: number;
    };
    const summary = report.violations
      .slice(0, 12)
      .map((v) => `${v.file}:${v.line} ${v.word} «${v.text}»`)
      .join('\n');
    expect(summary, 'copy-lint violations').toBe('');
    expect(report.files).toBeGreaterThan(200);
    expect(status).toBe(0);
  });
});
