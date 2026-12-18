/**
 * auth-storage — R319 §C1-B: REAL-API storage states for the five demo
 * roles (student / teacher / admin / quality / owner).
 *
 * The hermetic suite (fixtures/mock-transport.ts + fixtures/e2e.ts)
 * fulfils every /api/ call from a fixture corpus — perfect for CI, but
 * it can never prove the real stack. This module is the other half:
 * given the LOCAL STACK running (`npm run dev:full`), it logs in through
 * the REAL POST /auth/login, takes the live payload and builds the exact
 * Playwright `storageState` the app boots from:
 *
 *   - `ula-auth` localStorage in the zustand persist shape
 *     (stores/auth.store.ts — safeSessionStorage JSON.stringify's
 *     `{ state, version }`; partialize keeps { user, accessToken,
 *     memberships, currentInstitution, membershipRole }), so the SPA
 *     starts reload-style signed-in with a REAL access token;
 *   - `user` is the login response's user object VERBATIM (it carries
 *     the r178 institution context fields the hooks re-read through
 *     extractSessionExtras), and `version` is 1 — the CURRENT persist
 *     version, no migrate needed;
 *   - the refresh cookie is deliberately NOT carried: the access token
 *     lives 15 minutes, which is ample for a spec, and cookie juggling
 *     would pin these states to one browser profile.
 *
 * Seeded test accounts (R320 §C — the single source of truth is the
 * repo-root shared/testAccounts.ts, physically
 * backend/src/modules/auth/test-accounts.data.ts; one easy account per
 * job on the @test.ly domain, password 12345678). This fixture derives
 * the five STACK roles from that table by job label so it can never
 * drift from the seeder.
 *
 * Env knobs:
 *   ULARA_E2E_API_URL   API origin the login POSTs to
 *                         (default http://localhost:4000)
 *   ULARA_E2E_BASE_URL  frontend origin the storageState seeds
 *                         (default http://localhost:5173 — MUST match
 *                         the page origin or the state won't apply)
 */
import type { Browser } from '@playwright/test';

// R320 §C — the shared test-account table. NOTE: Playwright's TS
// loader cannot follow the repo-root shared/testAccounts.ts RE-EXPORT
// chain (it transpiles the shim to CJS and named exports vanish —
// verified empirically), so Playwright-consumed fixtures import the
// PHYSICAL table module directly; vite/vitest consumers use the
// @shared alias.
import { TEST_PASSWORD, testAccountForJob } from '../../../../backend/src/modules/auth/test-accounts.data';

/**
 * Playwright's `storageState` option shape (`{ cookies, origins }` —
 * playwright-core types.d.ts). @playwright/test exports no NAMED
 * `StorageState` type (TS2614), so this derives it from
 * `Browser.newContext`'s own parameter — it can never drift from the
 * installed Playwright version.
 */
export type StorageStateOption = NonNullable<
  NonNullable<Parameters<Browser['newContext']>[0]>['storageState']
>;

export type StackRole = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';

/** The shared table's job labels for the five stack roles (R320 §C).
 * r352 §D7 note: ADMIN here is the TEST-ACCOUNT PERSONA name (the
 * seeded account carries the job title «المسجل العام» as its display
 * persona — a position, not a role label); the ROLE label everywhere
 * else is «إدارة المؤسسة» (frontend/src/lib/roleLabels.ts). The lookup
 * key wording matches the accounts table, not nav wording. */
const STACK_JOBS: Record<StackRole, string> = {
  STUDENT: 'طالب',
  TEACHER: 'أستاذ',
  ADMIN: 'المسجل العام',
  QUALITY: 'أخصائي جودة',
  OWNER: 'مالك المنصة',
};

/** Demo credentials — derived from the shared test-account table
 * (backend/prisma/seed.ts + ensureTestAccounts keep the DB in sync
 * with exactly these rows). */
export const DEMO_PASSWORD = TEST_PASSWORD;

export const DEMO_ACCOUNTS: Record<StackRole, string> = {
  STUDENT: testAccountForJob(STACK_JOBS.STUDENT)!.email,
  TEACHER: testAccountForJob(STACK_JOBS.TEACHER)!.email,
  ADMIN: testAccountForJob(STACK_JOBS.ADMIN)!.email,
  QUALITY: testAccountForJob(STACK_JOBS.QUALITY)!.email,
  OWNER: testAccountForJob(STACK_JOBS.OWNER)!.email,
};

export const STACK_ROLES: readonly StackRole[] = [
  'STUDENT',
  'TEACHER',
  'ADMIN',
  'QUALITY',
  'OWNER',
];

const API_BASE = (process.env.ULARA_E2E_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
export const WEB_ORIGIN = (process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173').replace(
  /\/+$/,
  '',
);

/** r178 membership summary (auth.service.ts buildMembershipSummaries). */
export interface MembershipSummary {
  institutionId: string;
  name: string;
  nameEn?: string | null;
  slug: string;
  role: StackRole | string;
  isActive: boolean;
}

export interface InstitutionSummary {
  id: string;
  name: string;
  nameEn?: string | null;
  slug: string;
}

/** The login response's `data` payload (issueTokens shape, auth.service.ts). */
export interface LoginSession {
  user: {
    id: string;
    email: string;
    role: StackRole | string;
    firstName: string;
    lastName: string;
    avatarColor?: string | null;
    avatarInitials?: string | null;
    scopeFacultyId?: string | null;
    memberships?: MembershipSummary[];
    currentInstitution?: InstitutionSummary | null;
    membershipRole?: StackRole | string | null;
    [key: string]: unknown;
  };
  accessToken: string;
  cookies?: string[];
}

/** POST /auth/login against the real local API. Throws with the status
 * code when the stack is down or the credentials are wrong — specs want
 * a loud failure, never a silently-guest page. */
export async function loginRole(role: StackRole): Promise<LoginSession> {
  const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: DEMO_ACCOUNTS[role], password: DEMO_PASSWORD }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `real-API login failed for ${role} (${DEMO_ACCOUNTS[role]}): HTTP ${res.status} ${body.slice(0, 200)}` +
        (res.status === 401
          ? ' — is the database seeded? (npm run dev:full does migrate+seed)'
          : ' — is the local stack up? (npm run dev:full)'),
    );
  }
  const { data } = (await res.json()) as { data: LoginSession };
  if (!data?.accessToken || !data?.user) {
    throw new Error(`real-API login returned no session for ${role}`);
  }
  // TD-16a: capture the httpOnly refresh cookie so the storageState
  // can carry it (access token is memory-only now).
  const setCookies = res.headers.getSetCookie?.() ?? [];
  data.cookies = setCookies;
  // r355 — complete the chooser server-side when the login is
  // CONTEXT-LESS (r178: several active memberships → no auto-selected
  // context; the seeded student has been multi-membership since the
  // seed started reproducing the production demo shape). The REAL
  // browser journey is login → the institution chooser mounts on the
  // guest sheet → the visitor commits to a seat → the app navigates.
  // A storageState built from the contextless login would boot the SPA
  // straight into the chooser (the r178 App guard keeps a context-less
  // MULTI-membership session on the guest sheet), so this fixture walks
  // the same select-institution commit the UI's first seat click makes
  // — the storageState then carries a REAL selected-context token.
  if (!data.user.currentInstitution && (data.user.memberships ?? []).some((m) => m.isActive)) {
    const first = (data.user.memberships ?? []).find((m) => m.isActive)!;
    const sel = await fetch(`${API_BASE}/api/v1/auth/select-institution`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${data.accessToken}`,
      },
      body: JSON.stringify({ institutionId: first.institutionId }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!sel.ok) {
      const body = await sel.text().catch(() => '');
      throw new Error(
        `select-institution failed for ${role} (${first.institutionId}): HTTP ${sel.status} ${body.slice(0, 200)}`,
      );
    }
    const selected = (await sel.json()) as { data: LoginSession };
    if (!selected?.data?.accessToken || !selected?.data?.user) {
      throw new Error(`select-institution returned no session for ${role}`);
    }
    selected.data.cookies = sel.headers.getSetCookie?.() ?? data.cookies;
    return selected.data;
  }
  return data;
}

/** The `ula-auth` value the zustand persist store would have written —
 * same shape as fixtures/mock-transport.ts authStorageJson, but with the
 * REAL token, the REAL user payload and the CURRENT persist version 1
 * (no migrate on hydration). */
export function authStorageJson(session: LoginSession): string {
  const { user } = session;
  return JSON.stringify({
    state: {
      user,
      memberships: user.memberships ?? [],
      currentInstitution: user.currentInstitution ?? null,
      membershipRole: user.membershipRole ?? null,
    },
    version: 2,
  });
}

/**
 * Full Playwright storageState for a role: logs in through the real API
 * and seeds `ula-auth` on the frontend origin. Use it with
 * `browser.newContext({ storageState })` (NOT the hermetic fixtures/e2e
 * context — that one installs the mock transport) or
 * `test.use({ storageState })`.
 */
export async function storageStateForRole(role: StackRole): Promise<StorageStateOption> {
  const session = await loginRole(role);
  const cookies = (session.cookies ?? []).map((c) => {
    // Minimal parse: name=value; attributes
    const [pair, ...attrs] = c.split(';').map((x) => x.trim());
    const eq = (pair ?? '').indexOf('=');
    const name = (pair ?? '').slice(0, eq);
    const value = (pair ?? '').slice(eq + 1);
    const cookie: { name: string; value: string; domain: string; path: string; expires: number; httpOnly: boolean; secure: boolean; sameSite: 'Strict' | 'Lax' | 'None' } = {
      name,
      value,
      domain: new URL(WEB_ORIGIN).hostname,
      path: '/',
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: 'Lax',
    };
    for (const a of attrs) {
      const parts = a.split('=').map((x) => x.trim());
      const k = parts[0] ?? '';
      const v = parts[1];
      if (k.toLowerCase() === 'path' && v) cookie.path = v;
      if (k.toLowerCase() === 'httponly') cookie.httpOnly = true;
      if (k.toLowerCase() === 'secure') cookie.secure = true;
      if (k.toLowerCase() === 'samesite') cookie.sameSite = (v as 'Strict' | 'Lax' | 'None') ?? 'Lax';
    }
    return cookie;
  });
  return {
    cookies,
    origins: [
      {
        origin: WEB_ORIGIN,
        localStorage: [{ name: 'ula-auth', value: authStorageJson(session) }],
      },
    ],
  };
}
