/**
 * Backend unit test — deployment reliability pins (r164-l).
 *
 * DB-free source-scan pins (the ai-provider technique — the file is the
 * contract). These are the deployment's OWN invariants, so a future edit
 * that unpins or drifts them fails HERE instead of failing silently in
 * production:
 *
 *  1. The repo's engines range (>=20 <25) is the deployment runtime
 *     contract (the serverless platform reads package.json engines) —
 *     and CI's env.NODE_VERSION sits INSIDE it exactly (a CI major that
 *     drifts outside the range recreates the "works in CI, breaks in
 *     production" gap the pin exists to close).
 *  2. The documented deployment invariants stay put on the current
 *     platform manifest (vercel.json): installCommand npm ci, the
 *     health surface /api/v1/health, and the server-UTC instants
 *     contract declared by backend/src/lib/dates.ts (the serverless
 *     runtime clock is UTC).
 *  3. The root package.json wires the post-deploy smoke script
 *     (`npm run smoke` → scripts/smoke-deploy.mjs).
 *  5. The smoke script stays dependency-free — every import must be a
 *     node: builtin (it runs in ops contexts where node_modules may be
 *     absent, like a bare checkout on a laptop).
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const vercelSource = readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8');
const datesSource = readFileSync(new URL('../../src/lib/dates.ts', import.meta.url), 'utf8');
const ciSource = readFileSync(
  new URL('../../../.github/workflows/ci.yml', import.meta.url),
  'utf8',
);
const rootPackage = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
) as { engines?: { node?: string }; scripts?: Record<string, string> };
const smokeSource = readFileSync(
  new URL('../../../scripts/smoke-deploy.mjs', import.meta.url),
  'utf8',
);

// ─── Node runtime pin (engines ↔ CI) ─────────────────────────────

describe('node runtime pin — engines range vs CI (r164-l, re-anchored to the serverless platform)', () => {
  it("the repo declares an engines.node range (the platform's runtime contract)", () => {
    const engines = rootPackage.engines?.node ?? '';
    expect(engines.length).toBeGreaterThan(0);
  });

  it("CI's env.NODE_VERSION sits inside the engines range — no CI/production drift", () => {
    const ciPin = ciSource.match(/NODE_VERSION:\s*'(\d+)'/);
    expect(ciPin).not.toBeNull();
    const major = Number(ciPin?.[1]);
    const engines = rootPackage.engines?.node ?? '';
    // The range is documented as '>=20 <25' — parse the two bounds rather
    // than trust a literal, so an engines bump must consciously revisit
    // this pin together.
    const min = Number(engines.match(/>=\s*(\d+)/)?.[1] ?? NaN);
    const max = Number(engines.match(/<\s*(\d+)/)?.[1] ?? NaN);
    expect(Number.isFinite(min)).toBe(true);
    expect(Number.isFinite(max)).toBe(true);
    expect(major).toBeGreaterThanOrEqual(min);
    expect(major).toBeLessThan(max);
  });
});

// ─── Documented deployment invariants (regression pins) ───────────

describe('vercel.json deployment invariants (the platform manifest)', () => {
  it('install command stays npm ci (devDependencies present for the build)', () => {
    expect(vercelSource).toContain('"installCommand": "npm ci"');
  });

  it('the /api rewrite keeps the Express surface under one function', () => {
    expect(vercelSource).toContain('"/api/(.*)"');
  });

  it('the post-deploy smoke still targets /api/v1/health (app.ts mounts it there)', () => {
    expect(smokeSource).toContain('/api/v1/health');
  });

  it('runtime clock stays UTC (attendance day-key model — dates.ts declares the contract)', () => {
    expect(datesSource).toContain('runtime clock is UTC');
  });

  it('limits framing and native form submissions to same-origin on both serving surfaces', () => {
    expect(vercelSource).toContain("frame-ancestors 'self'");
    expect(vercelSource).toContain("form-action 'self'");
    const app = readFileSync(new URL('../../src/app.ts', import.meta.url), 'utf8');
    expect(app).toContain("'frame-ancestors': [\"'self'\"]");
    expect(app).toContain("'form-action': [\"'self'\"]");
  });

  it('ships a restrictive Permissions-Policy: sensors/capture off, only the features the app uses stay on for self', () => {
    const manifest = JSON.parse(vercelSource) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const all = manifest.headers.find((h) => h.source === '/(.*)');
    const value = all?.headers.find((h) => h.key === 'Permissions-Policy')?.value ?? '';
    expect(value).not.toBe('');
    const directives = new Map(
      value.split(',').map((d) => {
        const [name, ...rest] = d.trim().split('=');
        return [name, rest.join('=')] as const;
      }),
    );
    // Never used by the web app (grep of frontend/src): denied for every origin.
    // r441: bluetooth left the list — Chrome's Permissions-Policy parser no
    // longer recognizes the directive (an unrecognized directive is ignored
    // by every parser anyway, so the explicit deny was a no-op) and Chrome
    // logged «Error with Permissions-Policy header: Unrecognized feature:
    // 'bluetooth'» in the console on every page load (measured on the live
    // site). The restrictive invariant holds for every recognized feature.
    for (const off of ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'serial', 'hid', 'midi', 'display-capture']) {
      expect(directives.get(off), off).toBe('()');
    }
    // Used by the app on its own origin: clipboard write (copy code/answer), fullscreen + PiP (players, PDF viewer).
    for (const on of ['clipboard-write', 'fullscreen', 'picture-in-picture']) {
      expect(directives.get(on), on).toBe('(self)');
    }
    // Nothing is opened to every origin.
    expect(value).not.toContain('*');
  });
});

// ─── Post-deploy smoke script ─────────────────────────────────────

describe('smoke script wiring (r164-l)', () => {
  it("root package.json wires `npm run smoke` to scripts/smoke-deploy.mjs", () => {
    expect(rootPackage.scripts?.smoke).toBe('node scripts/smoke-deploy.mjs');
  });

  it('is dependency-free — every import is a node: builtin', () => {
    // The script must run on a bare node (ops laptop, cron box) where no
    // node_modules exist. It intentionally uses only globals (fetch,
    // AbortController, URL, process, console) — so zero imports is the
    // expected state; any import that DOES appear must be a node: builtin.
    const imports = [
      ...smokeSource.matchAll(/^\s*import\s+.*?from\s+'([^']+)'/gm),
    ]
      .map((m) => m[1])
      .filter((s): s is string => typeof s === 'string');
    for (const specifier of imports) {
      expect(specifier.startsWith('node:')).toBe(true);
    }
    // Same rule for require() — no sneaking a dependency in that way.
    const requires = [...smokeSource.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)]
      .map((m) => m[1])
      .filter((s): s is string => typeof s === 'string');
    for (const specifier of requires) {
      expect(specifier.startsWith('node:')).toBe(true);
    }
  });

  it('defaults to the production origin and never embeds credentials', () => {
    expect(smokeSource).toContain('https://ulara.vercel.app');
    // Credentials arrive via SMOKE_* env vars only — no literals.
    expect(smokeSource).not.toMatch(/SMOKE_PASSWORD\s*=\s*['"][^'"]+['"]/);
    expect(smokeSource).not.toMatch(/Bearer\s+['"][A-Za-z0-9._-]{8,}['"]/);
  });
});

// ─── Disposable CI Postgres: bounded pull retry, still fail-closed ───

describe('start-disposable-postgres.sh', () => {
  const script = fileURLToPath(
    new URL('../../../scripts/ci/start-disposable-postgres.sh', import.meta.url),
  );

  const ECR = 'public.ecr.aws/docker/library/postgres';
  const GCR = 'mirror.gcr.io/library/postgres';
  const HUB = 'docker.io/library/postgres';

  // A fake `docker`: the first `pullFailures` pulls fail; `health` is reported.
  function run(pullFailures: number, health = 'healthy') {
    const dir = mkdtempSync(join(tmpdir(), 'fake-docker-'));
    writeFileSync(
      join(dir, 'docker'),
      `#!/usr/bin/env bash
echo "$*" >> "${dir}/calls"
case "$1" in
  pull) [ "$(grep -c '^pull ' "${dir}/calls")" -gt ${pullFailures} ] ;;
  inspect) echo ${health} ;;
esac
`,
    );
    chmodSync(join(dir, 'docker'), 0o755);
    const result = spawnSync('bash', [script], {
      env: { PATH: `${dir}:${process.env.PATH}`, PG_PULL_BACKOFF_SECONDS: '0' },
      encoding: 'utf8',
    });
    const calls = readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
    rmSync(dir, { recursive: true, force: true });
    const pulls = calls.filter((c) => c.startsWith('pull ')).map((c) => c.slice(5));
    const started = calls.find((c) => c.startsWith('run '))?.split(' ').at(-1);
    return { status: result.status, pulls, started };
  }

  const digest = readFileSync(script, 'utf8').match(/^DIGEST=(sha256:[0-9a-f]{64})$/m)?.[1];

  it('uses the first source when it answers', () => {
    expect(run(0)).toEqual({
      status: 0,
      pulls: [`${ECR}@${digest}`],
      started: `${ECR}@${digest}`,
    });
  });

  it('falls back to the next source with the same digest', () => {
    const { status, started } = run(1);
    expect(status).toBe(0);
    expect(started).toBe(`${GCR}@${digest}`);
  });

  it('fails after two rounds and never starts a container', () => {
    const round = [ECR, GCR, HUB].map((source) => `${source}@${digest}`);
    expect(run(6)).toEqual({ status: 1, pulls: [...round, ...round], started: undefined });
  });

  it('fails when the database is unhealthy', () => {
    expect(run(0, 'unhealthy').status).toBe(1);
  });
});
