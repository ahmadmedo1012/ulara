import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The Deploy-smoke wait (scripts/ci/wait-for-deploy.sh) against a throwaway
// repository and a stub `curl` that reports the chosen live build ID.
const root = path.resolve(__dirname, '../../..');
let dir = '';
const sha = { shipped: '', gateOnly: '', newCode: '' };

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir })
    .toString()
    .trim();

function commit(name: keyof typeof sha, file: string) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), name);
  git('add', '-A');
  git('commit', '-qm', name);
  sha[name] = git('rev-parse', 'HEAD');
}

function wait(live: string, expected: string) {
  const output = path.join(dir, '.git/output');
  writeFileSync(output, '');
  const run = spawnSync('bash', ['scripts/ci/wait-for-deploy.sh', 'http://stub/api/v1', expected], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`,
      LIVE: live.slice(0, 12),
      GITHUB_OUTPUT: output,
      WAIT_ATTEMPTS: '2',
      WAIT_INTERVAL: '0',
    },
  });
  expect(run.status).toBe(0);
  return /^deployed=(true|false)$/m.exec(readFileSync(output, 'utf8'))?.[1];
}

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'wait-deploy-'));
  mkdirSync(path.join(dir, 'scripts/ci'), { recursive: true });
  mkdirSync(path.join(dir, 'bin'));
  for (const file of ['scripts/deploy-input-diff.sh', 'scripts/ci/wait-for-deploy.sh']) {
    copyFileSync(path.join(root, file), path.join(dir, file));
  }
  writeFileSync(
    path.join(dir, 'bin/curl'),
    '#!/bin/sh\nprintf \'{"data":{"buildId":"%s"}}\' "$LIVE"\n',
  );
  chmodSync(path.join(dir, 'bin/curl'), 0o755);
  git('init', '-q');
  commit('shipped', 'backend/src/app.ts');
  commit('gateOnly', 'scripts/gates/baseline.json');
  commit('newCode', 'frontend/src/main.ts');
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('wait-for-deploy', () => {
  it('passes once the pushed commit is live', () => {
    expect(wait(sha.newCode, sha.newCode)).toBe('true');
  });

  it('does not wait for a deploy the push does not need', () => {
    expect(wait(sha.shipped, sha.gateOnly)).toBe('true');
  });

  it('keeps waiting while a shipping change is not live', () => {
    expect(wait(sha.gateOnly, sha.newCode)).toBe('false');
    expect(wait(sha.shipped, sha.newCode)).toBe('false');
  });

  it('does not accept an unknown or unreadable live build', () => {
    expect(wait('0'.repeat(40), sha.gateOnly)).toBe('false');
    expect(wait('', sha.gateOnly)).toBe('false');
  });
});
