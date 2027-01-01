import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

/* Runs the ledger workflow's own script against a fake `gh` that keeps release assets in a file. */
const workflow = readFileSync(resolve(__dirname, '../../../.github/workflows/mobile-builds-ledger.yml'), 'utf8');
const script = workflow.split("node <<'LEDGER_NODE'\n")[1]!.split('\n          LEDGER_NODE')[0]!;

const FAKE_GH = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const file = process.env.FAKE_STATE;
const state = JSON.parse(fs.readFileSync(file, 'utf8'));
const save = () => fs.writeFileSync(file, JSON.stringify(state));
const out = (value) => process.stdout.write(JSON.stringify(value));
const flag = (name) => args[args.indexOf(name) + 1];
const named = (name) => state.assets.find((a) => a.name === name);
const meta = () => state.assets.map(({ id, name }) => ({ id, name }));
if (args[0] === 'run') out({ databaseId: Number(args[2]), workflowName: 'Mobile', createdAt: 'now', url: 'u' });
else if (args[0] === 'release' && args[1] === 'download') fs.writeFileSync(flag('-O'), named(flag('-p')).body);
else if (args[0] === 'release' && args[1] === 'upload') {
  state.assets.push({ id: ++state.next, name: args[args.length - 1], body: fs.readFileSync(args[args.length - 1], 'utf8') });
  save();
} else if (args[1].includes('/artifacts')) out([{ artifacts: [] }]);
else if (args[1].includes('/releases?')) out([[{ id: 1, tag_name: 'builds-ledger' }]]);
else if (args[1].includes('/releases/1/assets')) out([meta()]);
else {
  const asset = state.assets.find((a) => a.id === Number(args[1].split('/').pop()));
  if (args.includes('DELETE')) { state.assets = state.assets.filter((a) => a !== asset); save(); }
  else {
    asset.name = flag('-f').slice('name='.length);
    save();
    if (asset.name === process.env.FAKE_LOSE_RENAME_TO) process.exit(1);
    out({ id: asset.id, name: asset.name });
  }
}
`;

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

const rows = (...ids: number[]) => JSON.stringify(ids.map((runId) => ({ runId })));
type Asset = { id: number; name: string; body: string };

function run(assets: Asset[], env: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-test-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'gh'), FAKE_GH);
  chmodSync(join(dir, 'gh'), 0o755);
  const state = join(dir, 'state.json');
  writeFileSync(state, JSON.stringify({ next: 100, assets }));
  const result = spawnSync(process.execPath, [], {
    input: script,
    encoding: 'utf8',
    env: {
      ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_STATE: state, GITHUB_REPOSITORY: 'o/r',
      LEDGER_TAG: 'builds-ledger', LEDGER_RUN_ID: '9', GITHUB_STEP_SUMMARY: join(dir, 'summary'), ...env,
    },
  });
  const after = (JSON.parse(readFileSync(state, 'utf8')) as { assets: Asset[] }).assets;
  return {
    status: result.status,
    names: after.map((a) => a.name).sort(),
    ids: (name: string) => (JSON.parse(after.find((a) => a.name === name)!.body) as { runId: number }[]).map((r) => r.runId),
  };
}

const live = (body: string): Asset => ({ id: 2, name: 'builds-ledger.json', body });
const backup = (body: string): Asset => ({ id: 1, name: 'builds-ledger-recovery.json', body });

describe('mobile builds ledger', () => {
  it('appends when a rename applies but its response is lost', () => {
    const result = run([live(rows(1))], { FAKE_LOSE_RENAME_TO: 'builds-ledger.json' });
    expect(result.status).toBe(0);
    expect(result.names).toEqual(['builds-ledger.json']);
    expect(result.ids('builds-ledger.json')).toEqual([9, 1]);
  });

  it('clears a superseded recovery copy and appends', () => {
    const result = run([backup(rows(2, 1)), live(rows(3, 2, 1))]);
    expect(result.status).toBe(0);
    expect(result.names).toEqual(['builds-ledger.json']);
    expect(result.ids('builds-ledger.json')).toEqual([9, 3, 2, 1]);
  });

  it('changes nothing when the recovery copy holds a record the live file lacks', () => {
    const result = run([backup(rows(4, 1)), live(rows(3, 1))]);
    expect(result.status).not.toBe(0);
    expect(result.names).toEqual(['builds-ledger-recovery.json', 'builds-ledger.json']);
    expect(result.ids('builds-ledger.json')).toEqual([3, 1]);
  });

  it('does not start a new history when only the recovery copy exists', () => {
    const result = run([backup(rows(1))]);
    expect(result.status).not.toBe(0);
    expect(result.names).toEqual(['builds-ledger-recovery.json']);
  });
});
