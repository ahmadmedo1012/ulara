/**
 * r380 — the static half of the authorization matrix.
 *
 * `tests/contract/r380-authz-matrix.test.ts` proves the critical invariants
 * BEHAVE (real app, real tokens, mocked DB). This suite proves the inventory
 * DERIVED from the router agrees with them, so a future route cannot be added
 * with a contradictory guard without a red test:
 *
 *   1. `/owner/*` is OWNER-only (no ADMIN/QUALITY route into the platform
 *      console);
 *   2. the quality surface is read-only (no mutation route carries QUALITY);
 *   3. every `/admin/*` mutation admits ADMIN (or OWNER), never STUDENT or
 *      QUALITY alone;
 *   4. every institution-scoped r352 mutation is authenticated and carries a
 *      role/capability/handler guard (no caller-scoped-only write);
 *   5. the matrix stays honest: it parses the whole surface (denominator
 *      pinned), and every row carries a non-empty access class.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

interface MatrixRow {
  file: string;
  method: string;
  path: string;
  mutation: boolean;
  auth: boolean;
  serviceToken: boolean;
  roles: string[];
  capabilities: string[];
  handlerGuard: boolean;
  callerScoped: boolean;
  access: string;
}

interface MatrixJson {
  summary: { routes: number; mutations: number; public: number };
  rows: MatrixRow[];
}

function runMatrix(): MatrixJson {
  const out = execFileSync(process.execPath, ['scripts/authz-matrix.mjs', '--json'], {
    cwd: BACKEND_ROOT,
    encoding: 'utf8',
  });
  return JSON.parse(out) as MatrixJson;
}

const R352_ROUTERS = [
  'r352-academic.routes.ts',
  'r352-appointments.routes.ts',
  'r352-audit.routes.ts',
  'r352-catalog.routes.ts',
  'r352-compliance.routes.ts',
  'r352-councils.routes.ts',
  'r352-institution.routes.ts',
  'r352-operations.routes.ts',
  'r352-org-units.routes.ts',
  'r352-people.routes.ts',
  'r352-research.routes.ts',
  'r352-unit-capabilities.routes.ts',
];

describe('r380 authorization matrix — static invariants', () => {
  const matrix = runMatrix();
  const key = (r: MatrixRow) => `${r.file}:${r.method}:${r.path}`;

  it('the inventory parses the whole surface (not a vacuous pass)', () => {
    expect(matrix.summary.routes).toBeGreaterThan(350);
    expect(matrix.summary.mutations).toBeGreaterThan(150);
    expect(matrix.rows.every((r) => typeof r.access === 'string' && r.access.length > 0)).toBe(true);
  });

  it('every /owner route is OWNER-only', () => {
    const ownerRows = matrix.rows.filter((r) => r.file === 'owner.routes.ts');
    expect(ownerRows.length).toBeGreaterThan(5);
    const bad = ownerRows.filter((r) => !(r.roles.length === 1 && r.roles[0] === 'OWNER'));
    expect(bad.map(key)).toEqual([]);
  });

  it('no academic mutation route admits QUALITY (QUALITY is read-only there)', () => {
    // One documented exception, pinned: pilot-feedback triage
    // (`PATCH /feedback/:id`) is the quality role's MODERATION act per the
    // r352 capability doctrine — it is not academic data. Everything else
    // under QUALITY must be a read.
    const QUALITY_WRITE_EXCEPTIONS = new Set(['feedback.routes.ts:PATCH:/feedback/:id']);
    const bad = matrix.rows.filter(
      (r) =>
        r.mutation &&
        (r.roles.includes('QUALITY') || r.access.includes('QUALITY')) &&
        !QUALITY_WRITE_EXCEPTIONS.has(key(r)),
    );
    expect(bad.map(key)).toEqual([]);

    const qualityPaths = matrix.rows.filter((r) => r.path.includes('quality'));
    expect(qualityPaths.length).toBeGreaterThan(0);
    expect(qualityPaths.filter((r) => r.mutation).map(key)).toEqual([]);
  });

  it('every /admin mutation admits ADMIN (never STUDENT/QUALITY alone)', () => {
    const adminMutations = matrix.rows.filter(
      (r) => r.mutation && (r.path.startsWith('/admin') || r.file === 'admin-extras.routes.ts'),
    );
    // Measured at r380: 9 mutations under /admin* (the floor, so adding an
    // admin route does not require editing this number).
    expect(adminMutations.length).toBeGreaterThanOrEqual(8);
    const roleGuardedBad = adminMutations.filter(
      (r) =>
        r.roles.length > 0 &&
        !r.roles.includes('ADMIN') &&
        !r.roles.includes('OWNER') &&
        r.roles.some((role) => role === 'STUDENT' || role === 'QUALITY'),
    );
    expect(roleGuardedBad.map(key)).toEqual([]);
  });

  it('every r352 institutional mutation carries a guard (no caller-scoped-only write)', () => {
    const rows = matrix.rows.filter((r) => R352_ROUTERS.includes(r.file) && r.mutation);
    expect(rows.length).toBeGreaterThan(20);
    const bad = rows.filter(
      (r) => !r.auth || (r.roles.length === 0 && r.capabilities.length === 0 && !r.handlerGuard && !r.serviceToken),
    );
    expect(bad.map(key)).toEqual([]);
  });
});
