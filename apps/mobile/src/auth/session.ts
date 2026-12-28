/**
 * Session — authenticated identity, institution context, and role.
 * Mirrors frontend/src/stores/auth.store.ts semantics for the native app:
 *  - accessToken (15 min) + refresh cookie value persisted in SecureStore.
 *  - user JSON (non-secret profile) persisted in AsyncStorage under
 *    ula-mobile-user. Cache clearing happens at every session boundary.
 *
 * The ula-mobile-* key family is the ONLY spelling (the retired
 * pre-ULARA fallback was removed — dev-phase installs re-login once).
 *
 * R336 A1 (the post-login freeze hardening — three durable-session laws):
 *  1. setSession commits refreshCookie into STATE too. The old code only
 *     persisted it to SecureStore; the in-memory value the API bridge
 *     reads stayed null/stale, so every warm-session /auth/refresh was
 *     impossible (no Cookie header → 401 → forced logout ~15 min after
 *     login, mid-use).
 *  2. login/register/selectInstitution AWAIT the persistence writes
 *     (flushSessionPersistence) BEFORE the caller navigates. The old
 *     fire-and-forget writes raced router.replace: process death in
 *     that window silently lost the freshly authenticated session.
 *  3. hydrate never clobbers a newer session. A deep link straight into
 *     /auth/login at cold start can finish login while hydrate's
 *     SecureStore reads are still in flight; the old unconditional
 *     set() overwrote the fresh login with the stale pre-login reads
 *     (user → null → RoleGate bounced the user back to /auth — the
 *     "login didn't stick" freeze). A write-version guard now skips the
 *     stale snapshot, and the reads are BOUNDED so a hung Keychain read
 *     can never freeze the boot screen forever.
 */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getToken, getTokenPatient, setToken } from "@/lib/tokenStorage";
import { apiWithCookieCapture, post, registerAuthBridge, get as apiGet } from "@/api/client";
import { recordSessionDiagnostic } from "@/lib/sessionDiagnostics";
import { queryClient } from "@/lib/queryClient";
import { queryCachePersister } from "@/lib/resilience/persistence";
// Import direction: session → queue is safe (queue imports only
// AsyncStorage + @/api/client + @/api/exams; exams imports only the
// client — nothing in that chain imports this module, so no cycle).
import { clearAnswerQueue } from "@/lib/resilience/queue";
import type { AuthUser, SessionResponse, AppRole } from "@/api/types";

const KEY_USER = "ula-mobile-user";
const KEY_ACCESS = "ula-mobile-access-token";
const KEY_REFRESH = "ula-mobile-refresh-cookie";
const KEY_INST = "ula-mobile-active-institution";

/** Bounded hydrate: storage normally settles in single-digit ms; a hung
 * Keychain/Keystore read must degrade to "guest" instead of freezing
 * the Boot screen forever (the honest, recoverable failure). */
const HYDRATE_TIMEOUT_MS = 5_000;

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
    r !== "OWNER" && (r === accountRole || accountRole === "ADMIN") ? r : "STUDENT";
  let role = accountRole;
  if (accountRole !== "OWNER") {
    const roles = (context.memberships ?? []).filter((m) => m.isActive !== false).map((m) => within(m.role));
    if (context.currentInstitution) role = context.membershipRole ? within(context.membershipRole) : "STUDENT";
    else if (roles.length) role = roles.every((r) => r === roles[0]) ? roles[0]! : "STUDENT";
  }
  return { ...user, role, accountRole };
}

export interface SessionState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshCookie: string | null;
  activeInstitutionId: string | null;
  isHydrated: boolean;
  /** Bumped whenever the session is cleared, so the shell can redirect. */
  sessionEpoch: number;

  hydrate: () => Promise<void>;
  setSession: (user: AuthUser, accessToken: string, refreshCookie?: string | null) => void;
  applyUser: (user: AuthUser) => void;
  /** r379 D01 — the reason code travels to the diagnostic ring; the
   *  default (unknown) keeps every legacy caller working. */
  clearSession: (reason?: string) => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  selectInstitution: (institutionId: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  me: () => Promise<AuthUser | null>;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: "STUDENT" | "TEACHER";
  institutionId: string;
  facultyId?: string;
  departmentId?: string;
  universityId?: string;
  year?: number;
  specialty?: string;
  rank?: string;
  inviteCode?: string;
}

/**
 * The outstanding session-persistence work (tokens + profile cache).
 * setToken/AsyncStorage swallow their own errors — this promise NEVER
 * rejects; awaiting it only guarantees the writes have SETTLED, so
 * navigation after login can never outrun durability.
 */
let pendingPersistence: Promise<void> = Promise.resolve();

/** Await the outstanding persistence writes (login → navigate ordering). */
export function flushSessionPersistence(): Promise<void> {
  return pendingPersistence;
}

/**
 * Monotonic session-write version. Every state-writing action bumps it;
 * hydrate captures the value before its reads and ABANDONS a stale
 * snapshot if a session was established meanwhile (deep-link race).
 */
let sessionWriteVersion = 0;

function persistSession(
  accessToken: string | null,
  refreshCookie: string | null,
  user: AuthUser | null,
  institutionId: string | null,
): Promise<void> {
  pendingPersistence = Promise.all([
    setToken(KEY_ACCESS, accessToken),
    setToken(KEY_REFRESH, refreshCookie),
    user
      ? AsyncStorage.setItem(KEY_USER, JSON.stringify(user)).catch(() => undefined)
      : AsyncStorage.removeItem(KEY_USER).catch(() => undefined),
    institutionId
      ? AsyncStorage.setItem(KEY_INST, institutionId).catch(() => undefined)
      : AsyncStorage.removeItem(KEY_INST).catch(() => undefined),
  ]).then(() => undefined);
  return pendingPersistence;
}

/** Legacy token-only persistence (kept for the bridge's narrow writes). */
function persistTokens(accessToken: string | null, refreshCookie: string | null): Promise<void> {
  pendingPersistence = Promise.all([
    setToken(KEY_ACCESS, accessToken),
    setToken(KEY_REFRESH, refreshCookie),
  ]).then(() => undefined);
  return pendingPersistence;
}

/**
 * R353-2 §5 — the session-boundary cache purge. The query cache and
 * its PERSISTED copy (AsyncStorage, 24h maxAge) must never outlive
 * the session that fetched them: another account logging in on the
 * same device would otherwise hydrate the previous user's data (and
 * the previous institution's rows) cold-start fresh. select-institution
 * already clears on switch; this closes the login/logout/expiry
 * boundaries. Failure to clear storage is non-fatal (the in-memory
 * clear already happened — a stale persisted blob is then discarded
 * by the buster/maxAge guards on next restore).
 *
 * The offline exam-answer queue dies here too: queued answer payloads
 * are the ending session's private data and must never survive into
 * the next account on the same device (they previously sat in
 * AsyncStorage across logout — replayable under user B, where the
 * server 403s them; the payloads themselves still had to die).
 * `clearAnswerQueue` is ISSUED synchronously, before the first
 * await, so even the fire-and-forget purge (setSession's sync
 * different-user path) lands its removeItem before any concurrent
 * flush can re-read storage — the flush's resurrection guard then
 * observes the wipe. This purge never rejects: every leg is caught,
 * so awaiting it in clearSession can never block session teardown
 * on a storage failure.
 */
async function purgeCachedServerState(): Promise<void> {
  queryClient.clear();
  const queueCleared = clearAnswerQueue().catch(() => undefined);
  const cacheCleared = queryCachePersister.removeClient().catch(() => undefined);
  await Promise.all([cacheCleared, queueCleared]);
}

export const useSession = create<SessionState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshCookie: null,
  activeInstitutionId: null,
  isHydrated: false,
  sessionEpoch: 0,

  hydrate: async () => {
    const versionAtStart = sessionWriteVersion;
    try {
      const reads = Promise.all([
        getToken(KEY_ACCESS),
        getToken(KEY_REFRESH),
        AsyncStorage.getItem(KEY_USER),
        AsyncStorage.getItem(KEY_INST),
      ]);
      // Bound the reads: a hung SecureStore/Keychain promise must never
      // keep isHydrated false forever (Boot screen with no escape).
      let hangTimer: ReturnType<typeof setTimeout> | undefined;
      const bounded = await Promise.race([
        reads,
        new Promise<null>((resolve) => {
          hangTimer = setTimeout(() => resolve(null), HYDRATE_TIMEOUT_MS);
        }),
      ]);
      if (hangTimer !== undefined) clearTimeout(hangTimer);
      if (!bounded) {
        // Storage hung: degrade to guest (isHydrated so the router can
        // act) rather than freeze. The user re-authenticates.
        // r379 D01 — recorded: the boot that landed guest proves nothing
        // about the stored session; the reason survives for the device pass.
        recordSessionDiagnostic("hydrate", "hydrate_storage_hang", { source: "hydrate" });
        set({ isHydrated: true });
        return;
      }
      // A session was established while these reads were in flight
      // (deep-link → login at cold start): the fresh session WINS —
      // never clobber it with the stale pre-login snapshot.
      if (versionAtStart !== sessionWriteVersion) {
        recordSessionDiagnostic("hydrate", "hydrate_stale_snapshot", { source: "hydrate" });
        set({ isHydrated: true });
        return;
      }
      const [accessToken, firstCookie, userJson, instId] = bounded;
      // A stored profile with no readable refresh credential is the
      // signature of a transient Keystore/Keychain miss, not a logout:
      // re-read patiently before the first 401 can end the session.
      const refreshCookie =
        firstCookie || !userJson ? firstCookie : await getTokenPatient(KEY_REFRESH, 3, 300);
      if (versionAtStart !== sessionWriteVersion) {
        recordSessionDiagnostic("hydrate", "hydrate_stale_snapshot", { source: "hydrate" });
        set({ isHydrated: true });
        return;
      }
      const stored = userJson ? (JSON.parse(userJson) as AuthUser) : null;
      const user = stored ? withSessionRole(stored, stored) : null;
      // r379 D01 — exactly one hydrate verdict per cold start.
      if (!user) {
        recordSessionDiagnostic("hydrate", "hydrate_no_session", {
          source: "hydrate",
          hasProfile: false,
          hasAccess: Boolean(accessToken),
          hasCookie: Boolean(refreshCookie),
        });
      } else if (firstCookie) {
        recordSessionDiagnostic("hydrate", "hydrate_restored", {
          source: "hydrate",
          hasProfile: true,
          hasAccess: Boolean(accessToken),
          hasCookie: true,
        });
      } else if (refreshCookie) {
        recordSessionDiagnostic("hydrate", "hydrate_cookie_recovered", {
          source: "hydrate",
          hasProfile: true,
          hasAccess: Boolean(accessToken),
          hasCookie: true,
        });
      } else {
        recordSessionDiagnostic("hydrate", "hydrate_cookie_missing", {
          source: "hydrate",
          hasProfile: true,
          hasAccess: Boolean(accessToken),
          hasCookie: false,
        });
      }
      set({
        accessToken,
        refreshCookie,
        user,
        activeInstitutionId: user?.currentInstitution?.id ?? instId ?? null,
        isHydrated: true,
      });
    } catch {
      recordSessionDiagnostic("hydrate", "hydrate_no_session", { source: "hydrate" });
      set({ isHydrated: true });
    }
  },

  setSession: (incoming, accessToken, refreshCookie) => {
    const user = withSessionRole(incoming, incoming);
    const prev = get();
    const effectiveCookie = refreshCookie ?? prev.refreshCookie;
    const effectiveInst = user.currentInstitution?.id ?? prev.activeInstitutionId;
    // §5: a DIFFERENT account establishing a session (fresh login,
    // post-expiry re-login) is a session boundary — the previous
    // account's cached server state dies with its session. Same user
    // (token refresh, profile refresh) keeps the warm cache.
    if (prev.user && prev.user.id !== user.id) {
      void purgeCachedServerState();
    }
    sessionWriteVersion++;
    void persistSession(accessToken, effectiveCookie, user, effectiveInst);
    // STATE carries the cookie too — the API bridge reads it for the
    // refresh Cookie header (the R336 A1 fix: warm-session refresh).
    set({ user, accessToken, refreshCookie: effectiveCookie, activeInstitutionId: effectiveInst });
  },

  applyUser: (incoming) => {
    const user = withSessionRole(incoming, incoming);
    sessionWriteVersion++;
    const activeInstitutionId = user.currentInstitution?.id ?? get().activeInstitutionId;
    void persistSession(get().accessToken, get().refreshCookie, user, activeInstitutionId);
    set({ user, activeInstitutionId });
  },

  clearSession: async (reason) => {
    // r379 D01 — the ONE SESSION_LOGOUT record point: every logout path
    // (explicit user logout, refresh refusal from any of the three
    // client sites) funnels through here, so the diagnostic has a
    // single owner and a single truth. Recorded BEFORE the purge so the
    // booleans describe the session that ended.
    const s0 = get();
    recordSessionDiagnostic("logout", reason ?? "session_expired_unknown", {
      source: reason === "user_initiated" ? "user" : "api",
      hasProfile: Boolean(s0.user),
      hasAccess: Boolean(s0.accessToken),
      hasCookie: Boolean(s0.refreshCookie),
    });
    sessionWriteVersion++;
    // §5: logout/expiry is a session boundary — cached server state
    // (memory + persisted) AND the exam-answer queue die with the
    // session. clearSession is async (it already awaits
    // persistSession), so the purge is awaited in parallel rather
    // than fire-and-forget: a resolved logout guarantees the ending
    // session's queue payloads are off-device before the next login
    // can begin. The purge never rejects (every leg caught), so a
    // queue/cache storage failure can never block teardown.
    await Promise.all([purgeCachedServerState(), persistSession(null, null, null, null)]);
    set((s) => ({
      user: null,
      accessToken: null,
      refreshCookie: null,
      activeInstitutionId: null,
      sessionEpoch: s.sessionEpoch + 1,
    }));
  },

  login: async (email, password) => {
    const { data, refreshCookie } = await apiWithCookieCapture<SessionResponse>("/auth/login", {
      method: "POST",
      body: { email: email.trim().toLowerCase(), password },
      _skipAuth: true,
    });
    get().setSession(data.user, data.accessToken, refreshCookie);
    // Durability BEFORE navigation: the caller router.replace()s as soon
    // as we resolve — the tokens must already be in SecureStore so a
    // process death in that window cannot lose the session.
    await flushSessionPersistence();
    return get().user ?? data.user;
  },

  register: async (payload) => {
    const { data, refreshCookie } = await apiWithCookieCapture<SessionResponse>("/auth/register", {
      method: "POST",
      body: payload,
      _skipAuth: true,
    });
    get().setSession(data.user, data.accessToken, refreshCookie);
    await flushSessionPersistence();
    return get().user ?? data.user;
  },

  selectInstitution: async (institutionId) => {
    const { data, refreshCookie } = await apiWithCookieCapture<SessionResponse>("/auth/select-institution", {
      method: "POST",
      body: { institutionId },
    });
    get().setSession(data.user, data.accessToken, refreshCookie ?? undefined);
    set({ activeInstitutionId: institutionId });
    await persistTokens(get().accessToken, get().refreshCookie).then(() =>
      AsyncStorage.setItem(KEY_INST, institutionId).catch(() => undefined),
    );
    return get().user ?? data.user;
  },

  logout: async () => {
    try {
      await post<void>("/auth/logout");
    } catch {
      // Best-effort server revoke; local clear still runs (mirrors web).
    }
    await get().clearSession("user_initiated");
  },

  me: async () => {
    const user = await apiGet<AuthUser>("/auth/me");
    get().applyUser(user);
    return get().user ?? user;
  },
}));

registerAuthBridge({
  getAccessToken: () => useSession.getState().accessToken,
  getRefreshCookie: () => useSession.getState().refreshCookie,
  onSessionUpdate: ({ user, accessToken, refreshCookie }) => {
    useSession.getState().setSession(user as AuthUser, accessToken, refreshCookie ?? undefined);
  },
  onSessionExpired: (reason) => {
    useSession.getState().clearSession(reason ?? "session_expired_unknown");
  },
});

/** Role helpers (belt-locked with frontend/src/lib/roleLabels.ts). */
export const ROLE_HOME: Record<string, string> = {
  STUDENT: "/student/dashboard",
  TEACHER: "/teacher/dashboard",
  ADMIN: "/admin/dashboard",
  QUALITY: "/quality/dashboard",
  OWNER: "/owner/dashboard",
};

export const ROLE_LABELS: Record<string, string> = {
  STUDENT: "طالب",
  TEACHER: "أستاذ",
  // r352 §D7: the ADMIN access-category label — the job title
  // «المسجل العام» is a distinct institutional position, never a role
  // label (belt-locked with backend/src/lib/roleLabels.ts + the web
  // twin via the roleLabels twin-lock test).
  ADMIN: "إدارة المؤسسة",
  QUALITY: "أخصائي جودة",
  OWNER: "مالك المنصة",
};

export const POSITION_LABELS: Record<string, string> = {
  DEAN: "عميد",
  ASSOCIATE_DEAN: "وكيل عميد",
  DEPARTMENT_HEAD: "رئيس قسم",
};

export const RANK_LABELS: Record<string, string> = {
  LECTURER: "محاضر",
  ASSISTANT_PROFESSOR: "أستاذ مساعد",
  ASSOCIATE_PROFESSOR: "أستاذ مشارك",
  PROFESSOR: "أستاذ",
};
