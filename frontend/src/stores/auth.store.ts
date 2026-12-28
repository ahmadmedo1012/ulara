import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { z } from 'zod';

/**
 * The access token is memory-only. Reload can rehydrate a user label,
 * institutions and display context, but those values never grant scope.
 * The server confirms the session again via its httpOnly refresh cookie.
 * Login, logout and rejected refresh retain the existing auth/cache boundary.
 */

export type AppRole = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';

/**
 * Academic leadership appointment, layered on top of the TEACHER role.
 * A regular teacher has `position: null`; a dean is a teacher with `DEAN`.
 */
export type AcademicPosition = 'DEAN' | 'ASSOCIATE_DEAN' | 'DEPARTMENT_HEAD';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** Effective role for this session (see withSessionRole). */
  role: AppRole;
  accountRole?: AppRole;
  avatarColor?: string | null;
  avatarInitials?: string | null;
  /** NULL for university-wide ADMIN/QUALITY; set = scoped to that faculty. */
  scopeFacultyId?: string | null;
  /** r360 F4 — when the email is verified (r359 A4's auth module ships
   *  it on /auth/me; null = not yet). Optional: pre-r359 fixtures and
   *  cached sessions keep resolving without it (then the honest seat
   *  shows the unverified register). */
  emailVerifiedAt?: string | null;
}

/**
 * The role the screens follow. Mirrors the server's effective role
 * (backend/src/lib/effective-role.ts), which the access token carries:
 * change both together. `accountRole` keeps the account's own role.
 */
export function withSessionRole<U extends { role: AppRole; accountRole?: AppRole }>(
  user: U,
  context: {
    currentInstitution?: unknown;
    membershipRole?: AppRole | null;
    memberships?: readonly { role: AppRole; isActive?: boolean }[];
  },
): U {
  const accountRole = user.accountRole ?? user.role;
  // A membership may lower an account, never raise it (only an ADMIN account
  // acts with a different membership role), and never confers OWNER.
  const within = (r: AppRole): AppRole =>
    r !== 'OWNER' && (r === accountRole || accountRole === 'ADMIN') ? r : 'STUDENT';
  let role = accountRole;
  if (accountRole !== 'OWNER') {
    const roles = (context.memberships ?? []).filter((m) => m.isActive !== false).map((m) => within(m.role));
    if (context.currentInstitution) role = context.membershipRole ? within(context.membershipRole) : 'STUDENT';
    else if (roles.length) role = roles.every((r) => r === roles[0]) ? roles[0]! : 'STUDENT';
  }
  return { ...user, role, accountRole };
}

/** r178: one of the user's institution memberships (login/register/me
 *  payloads list the ACTIVE memberships of ACTIVE institutions — the
 *  server is the source of truth; the client never synthesizes rows). */
export interface MembershipInfo {
  institutionId: string;
  name: string;
  nameEn?: string | null;
  slug: string;
  /** Effective role INSIDE this institution (from Membership, not the
   *  platform-level User.role). OWNER never appears here — the platform
   * owner holds no membership. */
  role: AppRole;
  isActive: boolean;
}

/** r178: the institution context of the current access token
 *  (JWT `inst` claim), as reported by the auth payloads. Null = no
 *  context (zero memberships, or multiple awaiting selection). */
export interface InstitutionSummary {
  id: string;
  name: string;
  nameEn?: string | null;
  slug: string;
}

/** The institution session context carried by every auth response
 *  (login / register / refresh / /auth/me / select-institution). */
export interface SessionInstitutionExtras {
  memberships: MembershipInfo[];
  currentInstitution: InstitutionSummary | null;
  membershipRole: AppRole | null;
}

/** The partialized slice persisted under the `ula-auth` key.
 *  r178: widened deliberately — see the D4 block above. */
type PersistedSession = SessionInstitutionExtras & {
  user: AuthUser | null;
};

/** Synchronous string storage — what localStorage and the memory shim expose. */
type SyncStringStorage = {
  getItem: (name: string) => string | null;
  setItem: (name: string, value: string) => void;
  removeItem: (name: string) => void;
};

interface AuthState extends PersistedSession {
  accessToken: string | null;
  isHydrated: boolean;
  /** Persisted user/context labels do not authorize the first protected render. */
  isRestoringSession: boolean;
  /** A reload's session check failed without an answer about the credential;
   *  the restore screen offers a retry instead of a silent sign-out. */
  restoreFailed: boolean;
  /** r178: extras are optional for call sites holding only a bare
   *  {user, token} pair — omitting them RESETS the institution context
   *  to the defaults (a session payload without context fields carries
   *  no context; stale chips must never outlive their evidence). */
  setSession: (
    user: AuthUser,
    accessToken: string,
    extras?: SessionInstitutionExtras,
  ) => void;
  /** r178: sync the institution context from an authoritative payload
   *  (GET /auth/me) WITHOUT touching the user/token pair — the me read
   *  carries no access token, but it is the freshest truth about
   *  memberships and the current context (revocations, suspensions and
   *  new memberships land there before any refresh). The same
   *  honest-defaults rule as setSession: a payload without context
   *  fields resets the context (the chip must never outlive its
   *  evidence). */
  applySessionExtras: (extras: SessionInstitutionExtras) => void;
  setAccessToken: (token: string | null) => void;
  clear: () => void;
  setHydrated: () => void;
}

/**
 * Resolve the underlying string storage (audit P2-13). Embedded
 * webviews and hardened privacy modes can raise a SecurityError on
 * `localStorage` access — or only on write (quota 0). Probe both and
 * fall back to a non-persistent in-memory Map: the app boots
 * normally, the session just doesn't survive a reload.
 */
function resolveStringStorage(): SyncStringStorage {
  try {
    const real = globalThis.localStorage;
    real.setItem('ula-auth::probe', '1');
    real.removeItem('ula-auth::probe');
    return real;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (name) => mem.get(name) ?? null,
      setItem: (name, value) => {
        mem.set(name, value);
      },
      removeItem: (name) => {
        mem.delete(name);
      },
    };
  }
}

/**
 * PersistStorage that can never fail hydration (audit P2-13): a
 * corrupted payload reads back as "nothing persisted" (defaults) and
 * blocked writes are best-effort instead of crashing sign-in. Without
 * these guards zustand's rehydrate callback is skipped (or invoked
 * with no state), `isHydrated` never flips, and the app would sit on
 * `<HydrationSplash/>` forever.
 */
function safeSessionStorage(): PersistStorage<PersistedSession> {
  /* The persist key is ula-auth — one spelling, one row (the retired
   * pre-ULARA fallback was removed: dev-phase users re-login once). */
  const ls = resolveStringStorage();
  return {
    getItem: (name) => {
      try {
        const raw = ls.getItem(name);
        return raw === null ? null : (JSON.parse(raw) as StorageValue<PersistedSession>);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        ls.setItem(name, JSON.stringify(value));
      } catch {
        // Best-effort — a blocked write must not crash session updates.
      }
    },
    removeItem: (name) => {
      try {
        ls.removeItem(name);
      } catch {
        // Best-effort, same rationale as setItem.
      }
    },
  };
}

// Captured `set` from the store creator. The rehydrate callback can
// run synchronously during `create()` (zustand's sync thenable), so
// the outer `useAuthStore` binding is still in its TDZ there — this
// is the version-proof way to reach the setter from the failure path
// below.
let markHydrated: (() => void) | null = null;

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => {
      markHydrated = () => set({ isHydrated: true });
      return {
        user: null,
        accessToken: null,
        memberships: [],
        currentInstitution: null,
        membershipRole: null,
        isHydrated: false,
        isRestoringSession: false,
        restoreFailed: false,
        setSession: (user, accessToken, extras) =>
          set({
            user: withSessionRole(user, extras ?? {}),
            accessToken,
            isRestoringSession: false,
            restoreFailed: false,
            memberships: extras?.memberships ?? [],
            currentInstitution: extras?.currentInstitution ?? null,
            membershipRole: extras?.membershipRole ?? null,
          }),
        applySessionExtras: (extras) =>
          set((session) => ({
            user: session.user && withSessionRole(session.user, extras),
            memberships: extras.memberships,
            currentInstitution: extras.currentInstitution,
            membershipRole: extras.membershipRole,
          })),
        setAccessToken: (accessToken) => set({ accessToken }),
        clear: () =>
          set({
            user: null,
            accessToken: null,
            isRestoringSession: false,
            restoreFailed: false,
            memberships: [],
            currentInstitution: null,
            membershipRole: null,
          }),
        setHydrated: () => set((session) => ({
          isHydrated: true,
          isRestoringSession: Boolean(session.user && !session.accessToken),
        })),
      };
    },
    {
      name: 'ula-auth',
      storage: safeSessionStorage(),
      // r178: version 0 payloads ({user, accessToken}) pre-date the
      // institution context fields. The migrate folds them into the new
      // defaults — memberships: [], currentInstitution: null,
      // membershipRole: null — which is exactly what the server would
      // resolve for a re-minted token, so the next refresh re-establishes
      // context instead of the chip rendering a fabricated selection.
      version: 2,
      migrate: (persisted) => {
        // F1: validate the persisted payload at the edge; fall back to
        // defaults on a malformed/unknown shape (no crash, no stale).
        const AuthUserSchema = z.object({
          id: z.string(),
          email: z.string(),
          firstName: z.string(),
          lastName: z.string(),
          role: z.enum(['STUDENT', 'TEACHER', 'ADMIN', 'QUALITY', 'OWNER']),
        }).passthrough();
        const PersistedSchema = z.object({
          user: AuthUserSchema.nullable().optional(),
          // accessToken is no longer persisted (memory only); old payloads
          // may still carry it — ignored on rehydrate.
          memberships: z.array(z.unknown()).optional(),
          currentInstitution: z.unknown().nullable().optional(),
          membershipRole: z.enum(['STUDENT', 'TEACHER', 'ADMIN', 'QUALITY', 'OWNER']).nullable().optional(),
        });
        const parsed = PersistedSchema.safeParse(persisted ?? {});
        if (!parsed.success) {
          return {
            user: null,
            memberships: [],
            currentInstitution: null,
            membershipRole: null,
          } satisfies PersistedSession;
        }
        const old = parsed.data;
        return {
          user: (old.user ?? null) as PersistedSession['user'],
          memberships: (old.memberships ?? []) as PersistedSession['memberships'],
          currentInstitution: (old.currentInstitution ?? null) as PersistedSession['currentInstitution'],
          membershipRole: (old.membershipRole ?? null) as PersistedSession['membershipRole'],
        } satisfies PersistedSession;
      },
      partialize: (s) => ({
        user: s.user,
        memberships: s.memberships,
        currentInstitution: s.currentInstitution,
        membershipRole: s.membershipRole,
      }),
      onRehydrateStorage: () => (state) => {
        // `state` is undefined when rehydration failed before the merge
        // (unexpected error in a custom storage / migrate). The safe
        // storage above makes this unreachable, but if it ever fires we
        // must still mark hydration complete — deferred, because a
        // synchronous `set` here would be overwritten by `create()`'s
        // final initial-state assignment (P2-13).
        if (state) state.setHydrated();
        else queueMicrotask(() => markHydrated?.());
      },
    },
  ),
);

/* r179 (phase-5): the react-query institution-scope selector — the
 * stable key segment every institution-dependent resource query
 * appends (hooks/resources/*). Reading currentInstitution.id from the
 * store means an institution switch (useSelectInstitution) changes the
 * segment, so those queries RE-KEY and fetch under the new context
 * without rendering the previous institution's cached rows first.
 * (The switch-time invalidateQueries sweep in useAuth stays as a
 * complement — it refreshes what is mounted; the key change
 * guarantees the refetched data lands in a NEW cache entry.)
 *
 * null = no institution context (platform OWNER, or a
 * multi-membership session awaiting selection) — also a stable
 * segment: a contextless institution-scoped query 403s fail-closed
 * server-side (INSTITUTION_CONTEXT_REQUIRED) and the shell routes to
 * selection, so nothing stale renders either way. */
export function useInstitutionScope(): string | null {
  return useAuthStore((s) => (s.currentInstitution ? s.currentInstitution.id : null));
}

/** Only the current server-confirmed session can offer institution choices. */
export function needsInstitutionChoice(session: AuthState): boolean {
  return Boolean(session.user && session.user.role !== 'OWNER' && session.accessToken
    && !session.isRestoringSession && !session.currentInstitution
    && session.memberships.filter((membership) => membership.isActive).length > 1);
}
