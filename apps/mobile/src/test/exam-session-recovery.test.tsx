/**
 * Phase-2 slice 8 (round-6 audit gap 7) — session recovery must
 * re-flush the offline exam-answer queue.
 *
 * The defect: a transient refresh failure left the session
 * «unverified» (kept, never ended); when the ladder / foreground /
 * regain retry later succeeded WHILE ONLINE, nothing re-triggered a
 * flush — queued answers sat until the next reconnect, submit, or
 * attempt mount. The fix seats the trigger in ExamNetGate: it
 * subscribes to the client's sessionUnverified flips
 * (subscribeSessionUnverified) and flushes through the screen's
 * onFlush ONLY on the verified + online transition. While unverified
 * or offline: no flush (the once-per-attempt flush is suppressed too —
 * sends against an unre-minted token would just burn attempts).
 *
 * These tests drive the REAL client paths (api() 401 + transient
 * refresh → unverified; retrySessionRefresh success → verified) and
 * mount the REAL gate against a controlled NetInfo mock, with the
 * seed queue flushed through a sender spy — the mock-screen stand-in
 * for flushQueue's flushAnswers(sendAnswerViaExamsApi) call.
 */
import { describe, expect, it, jest, beforeEach, afterEach } from "@jest/globals";
import { act, render, waitFor } from "@testing-library/react-native";
import { ExamNetGate } from "../../app/student/online-exams/[templateId]";
import {
  clearAnswerQueue,
  enqueueAnswer,
  flushAnswers,
  isPermanentAnswerError,
  peekAnswers,
  type QueuedAnswer,
} from "@/lib/resilience/queue";
import {
  api,
  isSessionUnverified,
  registerAuthBridge,
  retrySessionRefresh,
  __clientInternals,
} from "@/api/client";
import { __networkInternals } from "@/lib/resilience/network";
import * as NetInfoModule from "@react-native-community/netinfo";

/* ── the controlled NetInfo mock (the network.test.tsx pattern) ────── */

type MockState = { isConnected: boolean; isInternetReachable: boolean; type: string };
type MockListener = (s: MockState) => void;

jest.mock("@react-native-community/netinfo", () => {
  const listeners = new Set<MockListener>();
  let current: MockState = { isConnected: true, isInternetReachable: true, type: "wifi" };
  return {
    __esModule: true,
    addEventListener: jest.fn((cb: MockListener) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    }),
    fetch: jest.fn(() => Promise.resolve(current)),
    __setState: (patch: Partial<MockState>) => {
      current = { ...current, ...patch };
      listeners.forEach((l) => l(current));
    },
  };
});

const NetInfoMock = NetInfoModule as unknown as {
  __setState: (patch: Partial<MockState>) => void;
};

const fetchMock = globalThis.fetch as unknown as jest.MockedFunction<typeof fetch>;

/* ── per-test wiring ───────────────────────────────────────────────── */

let bridge: {
  getAccessToken: () => string;
  getRefreshCookie: () => string;
  onSessionUpdate: jest.Mock;
  onSessionExpired: jest.Mock;
};
let sender = jest.fn(async (_item: QueuedAnswer) => undefined);
let onFlush = jest.fn(async (_attemptId: string, _announce: boolean) =>
  flushAnswers(sender, { shouldDrop: isPermanentAnswerError }),
);
let isOnlineRef = { current: true };

function httpResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function refreshOkResponse(): Response {
  return {
    ok: true,
    status: 200,
    headers: {
      get: (k: string) => (k.toLowerCase() === "set-cookie" ? "ulara_refresh=cookie-2; Path=/api/v1/auth" : null),
    },
    text: async () => JSON.stringify({ data: { user: { id: "u1" }, accessToken: "at-new" } }),
  } as unknown as Response;
}

/** A real 401 whose refresh dies transiently → session kept, unverified. */
async function driveSessionUnverified(): Promise<void> {
  fetchMock.mockImplementation(async (input) => {
    if (String(input).includes("/auth/refresh")) throw new TypeError("Network request failed");
    return httpResponse(401, { error: { code: "TOKEN_EXPIRED", message: "x" } });
  });
  await expect(api("/student/dashboard")).rejects.toMatchObject({ code: "SESSION_UNVERIFIED" });
  expect(isSessionUnverified()).toBe(true);
}

/** The foreground/regain recovery succeeds → unverified flips false. */
async function recoverSession(): Promise<boolean> {
  fetchMock.mockImplementation(async (input) => {
    if (String(input).includes("/auth/refresh")) return refreshOkResponse();
    return httpResponse(200, { data: null });
  });
  let result = false;
  await act(async () => {
    result = await retrySessionRefresh("test-recovery");
  });
  return result;
}

/** The recovery attempt itself fails transiently → still unverified. */
async function failRecovery(): Promise<boolean> {
  fetchMock.mockImplementation(async (input) => {
    if (String(input).includes("/auth/refresh")) throw new TypeError("Network request failed");
    return httpResponse(401, { error: { code: "TOKEN_EXPIRED", message: "x" } });
  });
  let result = true;
  await act(async () => {
    result = await retrySessionRefresh("test-recovery");
  });
  return result;
}

/** Let queued microtasks/timers (a buggy flush) land before denying sends. */
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
}

async function renderGate() {
  return render(<ExamNetGate attemptId="att-1" isOnlineRef={isOnlineRef} onFlush={onFlush} />);
}

beforeEach(async () => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  __clientInternals.reset();
  // No ladder timers inside a unit test (retrySessionRefresh drives
  // the transition explicitly — the same flip the ladder performs).
  __clientInternals.setRetryLadder([]);
  __networkInternals.reset();
  bridge = {
    getAccessToken: () => "at-old",
    getRefreshCookie: () => "cookie-1",
    onSessionUpdate: jest.fn(),
    onSessionExpired: jest.fn(),
  };
  registerAuthBridge(bridge);
  sender = jest.fn(async (_item: QueuedAnswer) => undefined);
  onFlush = jest.fn(async (_attemptId: string, _announce: boolean) =>
    flushAnswers(sender, { shouldDrop: isPermanentAnswerError }),
  );
  isOnlineRef = { current: true };
  await clearAnswerQueue();
  await act(async () => {
    NetInfoMock.__setState({ isConnected: true, isInternetReachable: true, type: "wifi" });
  });
});

afterEach(async () => {
  __clientInternals.reset();
  __networkInternals.reset();
  await clearAnswerQueue();
});

describe("session recovery re-flush (slice 8, gap 7)", () => {
  it("(a) unverified→verified while online flushes the seeded queue through the sender", async () => {
    await enqueueAnswer({ attemptId: "att-1", questionId: "q-1", choiceIndex: 2 });
    await driveSessionUnverified();

    await renderGate();
    await waitFor(() => expect(__networkInternals.state().isResolved).toBe(true));
    await settle();
    // Mounted while UNVERIFIED: even the once-per-attempt flush is
    // suppressed — no sends against an unre-minted token.
    expect(sender).not.toHaveBeenCalled();
    expect(onFlush).not.toHaveBeenCalled();
    expect(await peekAnswers()).toHaveLength(1);

    expect(await recoverSession()).toBe(true);
    expect(isSessionUnverified()).toBe(false);

    await waitFor(() => expect(sender).toHaveBeenCalledTimes(1));
    expect(sender.mock.calls[0]?.[0]).toMatchObject({
      attemptId: "att-1",
      questionId: "q-1",
      choiceIndex: 2,
    });
    // Recovery flush is silent (connectivity did not necessarily
    // return); the reconnect flush owns the announcement.
    expect(onFlush).toHaveBeenCalledWith("att-1", false);
    expect(await peekAnswers()).toEqual([]);
  });

  it("(b1) still unverified after a failed recovery attempt → no sends", async () => {
    await enqueueAnswer({ attemptId: "att-1", questionId: "q-1", choiceIndex: 2 });
    await driveSessionUnverified();

    await renderGate();
    await waitFor(() => expect(__networkInternals.state().isResolved).toBe(true));

    expect(await failRecovery()).toBe(false);
    expect(isSessionUnverified()).toBe(true);
    await settle();
    expect(sender).not.toHaveBeenCalled();
    expect(onFlush).not.toHaveBeenCalled();
    expect(await peekAnswers()).toHaveLength(1);
  });

  it("(b2) unverified→verified while OFFLINE → no sends; the later reconnect flushes (announced)", async () => {
    await enqueueAnswer({ attemptId: "att-1", questionId: "q-1", choiceIndex: 2 });
    await driveSessionUnverified();

    await act(async () => {
      NetInfoMock.__setState({ isConnected: false, isInternetReachable: false, type: "none" });
    });
    await renderGate();
    await waitFor(() => expect(__networkInternals.state().phase).toBe("deviceDisconnected"));
    await settle();
    expect(sender).not.toHaveBeenCalled();

    // Recovery lands while offline: verified, but still no flush.
    expect(await recoverSession()).toBe(true);
    expect(isSessionUnverified()).toBe(false);
    await settle();
    expect(sender).not.toHaveBeenCalled();
    expect(onFlush).not.toHaveBeenCalled();
    expect(await peekAnswers()).toHaveLength(1);

    // Connectivity returns: the existing reconnect trigger flushes.
    await act(async () => {
      NetInfoMock.__setState({ isConnected: true, isInternetReachable: true, type: "wifi" });
    });
    await waitFor(() => expect(sender).toHaveBeenCalledTimes(1));
    expect(onFlush).toHaveBeenCalledWith("att-1", true);
    expect(await peekAnswers()).toEqual([]);
  });

  it("(b3) DEFINITIVE refusal (true→false but NOT verified) → no sends; session expires", async () => {
    await enqueueAnswer({ attemptId: "att-1", questionId: "q-1", choiceIndex: 2 });
    await driveSessionUnverified();

    await renderGate();
    await waitFor(() => expect(__networkInternals.state().isResolved).toBe(true));
    await settle();
    expect(sender).not.toHaveBeenCalled();

    // The refresh endpoint itself refuses the token: the flag settles
    // false but that is an expiry, never a recovery — the gate must
    // not flush. (In production the expiry's clearSession wipes the
    // queue behind it; here the bridge is a spy, so the item simply
    // stays put, unsent and unlost.)
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes("/auth/refresh")) {
        return httpResponse(401, { error: { code: "UNAUTHENTICATED", message: "x" } });
      }
      return httpResponse(401, { error: { code: "TOKEN_EXPIRED", message: "x" } });
    });
    let result = true;
    await act(async () => {
      result = await retrySessionRefresh("test-recovery");
    });
    expect(result).toBe(false);
    expect(isSessionUnverified()).toBe(false);
    expect(bridge.onSessionExpired).toHaveBeenCalledTimes(1);
    await settle();
    expect(sender).not.toHaveBeenCalled();
    expect(onFlush).not.toHaveBeenCalled();
    expect(await peekAnswers()).toHaveLength(1);
  });

  it("(c) recovery transition with an empty queue → flush is a clean no-op", async () => {
    await driveSessionUnverified();

    await renderGate();
    await waitFor(() => expect(__networkInternals.state().isResolved).toBe(true));
    await settle();
    expect(onFlush).not.toHaveBeenCalled();

    expect(await recoverSession()).toBe(true);
    await waitFor(() => expect(onFlush).toHaveBeenCalledTimes(1));
    expect(onFlush).toHaveBeenCalledWith("att-1", false);
    expect(sender).not.toHaveBeenCalled();
    expect(await peekAnswers()).toEqual([]);
  });
});
