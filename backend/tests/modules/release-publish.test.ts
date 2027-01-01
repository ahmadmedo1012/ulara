/**
 * The rolling APK/IPA releases must keep serving a file whatever GitHub answers.
 * Runs the real publish script against a stand-in `gh` that keeps the release in a JSON file.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../..');
const script = join(root, 'scripts/ci/publish-release-assets.sh');

const FAKE_GH = `#!/usr/bin/env node
const fs = require('fs'), path = require('path');
const file = process.env.FAKE_STATE, s = JSON.parse(fs.readFileSync(file, 'utf8')), a = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
// Each fault fires on the Nth matching call and onwards, 'times' times.
const fault = (op) => { const f = s.faults[op]; if (!f) return false; if (f.skip > 0) { f.skip--; return false; } if (f.times > 0) { f.times--; return true; } return false; };
const die = () => { save(); process.stderr.write('HTTP 500\\n'); process.exit(1); };
const method = a.includes('-X') ? a[a.indexOf('-X') + 1] : 'GET';
if (a[0] === 'release' && a[1] === 'upload') {
  const name = path.basename(a[3]);
  if (fault('upload')) die();
  if (s.assets.some((x) => x.name === name)) die();
  s.assets.push({ id: ++s.next, name, body: fs.readFileSync(a[3], 'utf8') });
} else if (method === 'DELETE') {
  const lie = fault('deleteDoneButErrors');
  if (!lie && fault('delete')) die();
  s.assets = s.assets.filter((x) => String(x.id) !== a.find((v) => v.includes('/assets/')).split('/').pop());
  if (lie) die();
} else if (method === 'PATCH') {
  if (fault('rename')) die();
  const id = a.find((v) => v.includes('/assets/')).split('/').pop();
  s.assets.find((x) => String(x.id) === id).name = a[a.indexOf('-f') + 1].slice('name='.length);
  // Another run's cleanup takes the temporary files that are still waiting.
  if (fault('sweptByAnotherRun')) s.assets = s.assets.filter((x) => !x.name.startsWith('next-'));
} else if (a[1].includes('/releases/tags/')) {
  process.stdout.write('7\\n');
} else {
  for (const x of s.assets) process.stdout.write([x.id, Buffer.byteLength(x.body), 'uploaded', x.name].join(' ') + '\\n');
}
save();
`;

type Faults = Record<string, { skip?: number; times: number }>;
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'publish-'));
  writeFileSync(join(dir, 'gh'), FAKE_GH);
  chmodSync(join(dir, 'gh'), 0o755);
  writeFileSync(join(dir, 'app.ipa'), 'new build');
  writeFileSync(join(dir, 'SHA256SUMS.txt'), 'new sum');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function publish(faults: Faults) {
  const state = join(dir, 'state.json');
  writeFileSync(state, JSON.stringify({
    next: 10, faults,
    assets: [{ id: 1, name: 'app.ipa', body: 'old build' }, { id: 2, name: 'SHA256SUMS.txt', body: 'old sum' }],
  }));
  const run = spawnSync('bash', [script, 'rolling', join(dir, 'app.ipa'), join(dir, 'SHA256SUMS.txt')], {
    env: {
      PATH: `${dir}:${process.env.PATH}`, FAKE_STATE: state, GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '9',
      PUBLISH_RETRY_SECONDS: '0',
    },
    encoding: 'utf8',
  });
  const assets = JSON.parse(readFileSync(state, 'utf8')).assets as { name: string; body: string }[];
  return { code: run.status, out: run.stdout + run.stderr, files: Object.fromEntries(assets.map((x) => [x.name, x.body])) };
}

const NEW = { 'app.ipa': 'new build', 'SHA256SUMS.txt': 'new sum' };

describe('publish-release-assets.sh', () => {
  it('replaces the files', () => {
    const r = publish({});
    expect([r.code, r.files]).toEqual([0, NEW]);
  });

  it('rides out a failed delete, upload and rename', () => {
    const r = publish({ delete: { times: 1 }, upload: { times: 1 }, rename: { times: 1 } });
    expect([r.code, r.files]).toEqual([0, NEW]);
  });

  it('accepts a delete that worked but answered with an error', () => {
    const r = publish({ deleteDoneButErrors: { times: 1 } });
    expect([r.code, r.files]).toEqual([0, NEW]);
  });

  it('leaves the published files alone when an upload never succeeds', () => {
    const r = publish({ upload: { skip: 1, times: 99 } });
    expect(r.code).toBe(1);
    expect(r.files['app.ipa']).toBe('old build');
    expect(r.files['SHA256SUMS.txt']).toBe('old sum');
  });

  it('keeps the old file when it cannot be removed', () => {
    const r = publish({ delete: { times: 99 } });
    expect(r.code).toBe(1);
    expect(r.files['app.ipa']).toBe('old build');
  });

  it('keeps an old file when its temporary upload disappears mid-swap', () => {
    const r = publish({ sweptByAnotherRun: { times: 1 } });
    expect([r.code, r.files]).toEqual([1, { 'app.ipa': 'new build', 'SHA256SUMS.txt': 'old sum' }]);
  });

  it('keeps the new file and says how to finish when the rename never succeeds', () => {
    const r = publish({ rename: { times: 99 } });
    expect(r.code).toBe(1);
    expect(r.files['next-9-1-app.ipa']).toBe('new build');
    expect(r.out).toContain('rename the asset next-9-1-app.ipa');
    expect(r.files['SHA256SUMS.txt']).toBe('old sum');
  });

  it('is what both publisher workflows use, and neither deletes a release or clobbers', () => {
    for (const name of ['android-apk.yml', 'build-ios-sidestore.yml']) {
      const text = readFileSync(join(root, '.github/workflows', name), 'utf8')
        .split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
      expect(text).toContain('scripts/ci/publish-release-assets.sh');
      expect(text).not.toMatch(/--clobber|gh release delete/);
    }
  });
});
