/**
 * R353-2 §5 — the session-boundary cache purge (the login/logout/expiry
 * leg of the institution-isolation law).
 *
 * The query cache AND its persisted AsyncStorage copy must never
 * outlive the session that fetched them: another account logging in
 * on the same device would otherwise hydrate the previous user's —
 * and the previous institution's — data cold-start fresh. select-
 * institution already cleared on switch; this closes the remaining
 * boundaries:
 *   · clearSession (logout / expiry) → memory + persisted cache die;
 *   · setSession with a DIFFERENT user id (fresh login as another
 *     account) → same purge;
 *   · setSession with the SAME user id (token refresh) → the warm
 *     cache survives (no needless offline-refetch).
 *
 * The offline exam-answer queue is inside the same boundary: it was
 * the one session-scoped store this purge previously missed
 * (`clearAnswerQueue` had no production caller — user A's queued
 * payloads sat in AsyncStorage across logout). clearSession now
 * awaits the queue wipe with the purge, and a different-account
 * setSession wipes it via the same purge, so queued payloads never
 * survive into the next account on the device.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSession } from "./session";
import { ApiError } from "@/api/client";
import {
  ANSWER_QUEUE_DEADLETTER_STORAGE_KEY,
  ANSWER_QUEUE_FAILED_STORAGE_KEY,
  ANSWER_QUEUE_STORAGE_KEY,
  MAX_ATTEMPTS,
  clearAnswerQueue,
  enqueueAnswer,
  flushAnswers,
  isPermanentAnswerError,
  peekAnswers,
} from "@/lib/resilience/queue";
import type { AuthUser } from "@/api/types";

const mockClear = jest.fn();
const mockRemoveClient = jest.fn();

jest.mock("@/lib/queryClient", () => ({
  // lazily dereferenced — the factory runs before the const initializes
  queryClient: { clear: (...args: unknown[]) => mockClear(...(args as [])) },
}));

jest.mock("@/lib/resilience/persistence", () => ({
  queryCachePersister: { removeClient: (...args: unknown[]) => mockRemoveClient(...(args as [])) },
}));

function makeUser(id: string): AuthUser {
  return {
    id,
    email: `${id}@test.ly`,
    role: "ADMIN",
    firstName: "إداري",
    lastName: "أُلارا",
    memberships: [
      { institutionId: "inst-1", name: "المؤسسة أ", slug: "a", role: "ADMIN", isActive: true },
    ],
    currentInstitution: { id: "inst-1", name: "المؤسسة أ", slug: "a" },
    membershipRole: "ADMIN",
  } as AuthUser;
}

beforeEach(async () => {
  jest.clearAllMocks();
  // the persister contract resolves void — the purge awaits it.
  mockRemoveClient.mockResolvedValue(undefined);
  useSession.setState({
    user: null, accessToken: null, refreshCookie: null,
    activeInstitutionId: null, isHydrated: true, sessionEpoch: 0,
  });
  await clearAnswerQueue();
});

describe("session boundaries — the cached server state dies with its session", () => {
  it("clearSession (logout/expiry) purges the query cache AND its persisted copy", async () => {
    useSession.setState({ user: makeUser("u-1") });
    await useSession.getState().clearSession();

    expect(useSession.getState().user).toBeNull();
    expect(mockClear).toHaveBeenCalledTimes(1);
    expect(mockRemoveClient).toHaveBeenCalledTimes(1);
  });

  it("a DIFFERENT account establishing a session purges the previous cache", () => {
    useSession.setState({ user: makeUser("u-1") });
    useSession.getState().setSession(makeUser("u-2"), "at-2", "rc-2");
    expect(useSession.getState().user?.id).toBe("u-2");
    expect(mockClear).toHaveBeenCalledTimes(1);
    expect(mockRemoveClient).toHaveBeenCalledTimes(1);
  });

  it("the SAME user refreshing their session keeps the warm cache (no purge)", () => {
    useSession.setState({ user: makeUser("u-1") });
    useSession.getState().setSession(makeUser("u-1"), "at-fresh", "rc-fresh");
    expect(useSession.getState().user?.id).toBe("u-1");
    expect(useSession.getState().accessToken).toBe("at-fresh");
    expect(mockClear).not.toHaveBeenCalled();
    expect(mockRemoveClient).not.toHaveBeenCalled();
  });

  it("the FIRST login (no previous session) does not purge (nothing to leak)", () => {
    useSession.setState({ user: null });
    useSession.getState().setSession(makeUser("u-1"), "at-1", "rc-1");
    expect(mockClear).not.toHaveBeenCalled();
  });
});

describe("session boundaries — the exam-answer queue dies with its session", () => {
  it("(a) enqueue → clearSession() → peekAnswers() empty, storage key removed", async () => {
    useSession.setState({ user: makeUser("u-1") });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 2, now: 10 });
    expect(await peekAnswers()).toHaveLength(1);

    await useSession.getState().clearSession("user_initiated");

    expect(await peekAnswers()).toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(useSession.getState().user).toBeNull();
  });

  it("(b) A's queued answers never replay under B: enqueue as A → clearSession → setSession(B) → flush sends nothing", async () => {
    useSession.setState({ user: makeUser("u-1"), accessToken: "at-a", refreshCookie: "rc-a" });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 1, now: 10 });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q2", choiceIndex: 3, now: 20 });

    await useSession.getState().clearSession("user_initiated");
    useSession.getState().setSession(makeUser("u-2"), "at-b", "rc-b");
    expect(useSession.getState().user?.id).toBe("u-2");

    const sentIds: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        sentIds.push(item.id);
      },
      { shouldDrop: isPermanentAnswerError },
    );
    expect(sentIds).toEqual([]); // zero sends of A's items under B
    expect(report).toMatchObject({ sent: 0, failed: 0, dropped: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]);
  });

  it("a DIFFERENT account establishing a session (setSession) also wipes the queue", async () => {
    useSession.setState({ user: makeUser("u-1") });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 1, now: 10 });
    expect(await peekAnswers()).toHaveLength(1);

    useSession.getState().setSession(makeUser("u-2"), "at-2", "rc-2");

    expect(await peekAnswers()).toEqual([]);
  });

  it("(c)+(d) end-to-end: definitive-401 mid-flush fires clearSession exactly once, sends nothing further, storage stays empty", async () => {
    useSession.setState({
      user: makeUser("u-1"), accessToken: "at-a", refreshCookie: "rc-a", sessionEpoch: 0,
    });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 1, now: 10 });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q2", choiceIndex: 2, now: 20 });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q3", choiceIndex: 3, now: 30 });

    const attempted: string[] = [];
    const report = await flushAnswers(
      async (item) => {
        attempted.push(item.id);
        // The exact shipped-client sequence: bridge.onSessionExpired
        // (wired in session.ts to clearSession) FIRST, then the
        // UNAUTHENTICATED/401 throw reaches the sender.
        await useSession.getState().clearSession("refresh_recovery_definitive");
        throw new ApiError("UNAUTHENTICATED", "انتهت صلاحية الجلسة — سجّل الدخول من جديد", 401);
      },
      { shouldDrop: isPermanentAnswerError },
    );

    expect(attempted).toEqual(["att-a:q1"]); // items 2-3 NOT sent
    expect(useSession.getState().sessionEpoch).toBe(1); // exactly one bump, not one per item
    expect(useSession.getState().user).toBeNull();
    expect(report).toMatchObject({ sent: 0, failed: 1, dropped: 0, remaining: 0 });
    expect(await peekAnswers()).toEqual([]); // no resurrection after the aborted flush
  });

  it("the quarantined dead-letter blob (answer payloads) also dies at clearSession", async () => {
    useSession.setState({ user: makeUser("u-1") });
    await AsyncStorage.setItem(ANSWER_QUEUE_STORAGE_KEY, "{oops");
    expect(await peekAnswers()).toEqual([]);
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBe("{oops");

    await useSession.getState().clearSession("user_initiated");

    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_DEADLETTER_STORAGE_KEY)).toBeNull();
  });

  it("the failed-quarantine item (retry horizon, slice 7) also dies at clearSession", async () => {
    useSession.setState({ user: makeUser("u-1") });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 2, now: 10 });
    // Exhaust the horizon with a permanently-transient sender: the
    // item leaves the live queue into the failed-quarantine slot.
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      await flushAnswers(
        async () => {
          throw new ApiError("INTERNAL", "حدث خطأ غير متوقع", 500);
        },
        { shouldDrop: isPermanentAnswerError },
      );
    }
    expect(await peekAnswers()).toEqual([]);
    const raw = await AsyncStorage.getItem(ANSWER_QUEUE_FAILED_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string)).toMatchObject({ id: "att-a:q1", attempts: MAX_ATTEMPTS });

    await useSession.getState().clearSession("user_initiated");

    expect(await AsyncStorage.getItem(ANSWER_QUEUE_STORAGE_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(ANSWER_QUEUE_FAILED_STORAGE_KEY)).toBeNull();
  });

  it("queue-clear storage failure never blocks teardown: clearSession still resolves and ends the session", async () => {
    useSession.setState({ user: makeUser("u-1"), accessToken: "at-1", refreshCookie: "rc-1" });
    await enqueueAnswer({ attemptId: "att-a", questionId: "q1", choiceIndex: 1, now: 10 });
    // The first removeItem the purge issues is the queue wipe.
    const removeItem = AsyncStorage.removeItem as jest.Mock;
    removeItem.mockRejectedValueOnce(new Error("native storage down"));

    await expect(useSession.getState().clearSession()).resolves.toBeUndefined();

    expect(useSession.getState().user).toBeNull();
    expect(useSession.getState().sessionEpoch).toBe(1);
  });
});
