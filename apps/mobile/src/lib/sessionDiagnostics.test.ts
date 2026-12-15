/**
 * r379 D01 — sessionDiagnostics contract.
 *
 * The module is the D01 instrument: every logout / kept / hydrate
 * outcome becomes a sanitised reason-code event. This suite pins:
 *   · the closed reason taxonomy (unknown → safe fallback, never a leak);
 *   · the refresh status/error → reason mappings (401/403 definitive,
 *     429/5xx/network/abort transient);
 *   · telemetry fire only for logout / kept / hydrate anomalies
 *     (refresh chatter is crumb-only);
 *   · the bounded ring + persisted export (survives a process kill);
 *   · privacy: the export never contains a token or an email even if
 *     a caller tried to smuggle one in.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockCrumb = jest.fn();
const mockReport = jest.fn();
jest.mock("./telemetry", () => ({
  crumb: (...args: unknown[]) => mockCrumb(...(args as [])),
  reportClientError: (...args: unknown[]) => mockReport(...(args as [])),
}));

import {
  exportSessionDiagnosticsJson,
  getSessionDiagnostics,
  reasonForRefreshError,
  reasonForRefreshStatus,
  recordSessionDiagnostic,
  resetSessionDiagnostics,
  sanitizeSessionReason,
} from "./sessionDiagnostics";

const STORAGE_KEY = "ula-mobile-session-diagnostics";

beforeEach(() => {
  jest.clearAllMocks();
  resetSessionDiagnostics();
});

afterEach(() => {
  resetSessionDiagnostics();
});

describe("sessionDiagnostics — reason taxonomy", () => {
  it("sanitises an unknown reason to the safe fallback (a secret can never become a reason)", () => {
    expect(sanitizeSessionReason("user_initiated")).toBe("user_initiated");
    expect(sanitizeSessionReason("SECRET-TOKEN-xyz")).toBe("session_expired_unknown");
    expect(sanitizeSessionReason("student@test.ly")).toBe("session_expired_unknown");
    expect(sanitizeSessionReason(undefined)).toBe("session_expired_unknown");
    expect(sanitizeSessionReason(401)).toBe("session_expired_unknown");
  });

  it("maps refresh statuses: 401/403 definitive, 429/5xx transient", () => {
    expect(reasonForRefreshStatus(401)).toBe("refresh_definitive_401");
    expect(reasonForRefreshStatus(403)).toBe("refresh_definitive_403");
    expect(reasonForRefreshStatus(429)).toBe("refresh_transient_429");
    expect(reasonForRefreshStatus(500)).toBe("refresh_transient_5xx");
    expect(reasonForRefreshStatus(503)).toBe("refresh_transient_5xx");
    expect(reasonForRefreshStatus(418)).toBe("refresh_transient_other");
  });

  it("maps refresh errors: abort vs network", () => {
    expect(reasonForRefreshError(Object.assign(new Error("x"), { name: "AbortError" }))).toBe(
      "refresh_transient_abort",
    );
    expect(reasonForRefreshError(new TypeError("Network request failed"))).toBe("refresh_transient_network");
    expect(reasonForRefreshError(null)).toBe("refresh_transient_network");
  });
});

describe("sessionDiagnostics — recording + telemetry", () => {
  it("records a logout with booleans (never values) and fires telemetry with the structured prefix", () => {
    recordSessionDiagnostic("logout", "refresh_definitive_401", {
      status: 401,
      source: "api_401",
      hasProfile: true,
      hasAccess: true,
      hasCookie: true,
    });
    const events = getSessionDiagnostics();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      outcome: "logout",
      reason: "refresh_definitive_401",
      status: 401,
      source: "api_401",
      hasProfile: true,
      hasAccess: true,
      hasCookie: true,
    });
    expect(mockCrumb).toHaveBeenCalledWith("session:logout:refresh_definitive_401");
    expect(mockReport).toHaveBeenCalledTimes(1);
    expect(mockReport.mock.calls[0]?.[0]).toMatchObject({
      kind: "api_error",
      message: expect.stringMatching(/^SESSION_LOGOUT reason=refresh_definitive_401 status=401 source=api_401$/),
    });
  });

  it("fires telemetry for a kept session (SESSION_KEPT) and for hydrate anomalies", () => {
    recordSessionDiagnostic("logout_prevented", "refresh_transient_network", { source: "api_401" });
    recordSessionDiagnostic("hydrate", "hydrate_cookie_missing", {
      source: "hydrate",
      hasProfile: true,
      hasCookie: false,
    });
    expect(mockReport).toHaveBeenCalledTimes(2);
    expect(mockReport.mock.calls[0]?.[0]?.message).toContain("SESSION_KEPT reason=refresh_transient_network");
    expect(mockReport.mock.calls[1]?.[0]?.message).toContain("SESSION_HYDRATE reason=hydrate_cookie_missing");
  });

  it("refresh chatter is crumb-only (no telemetry firehose spam)", () => {
    recordSessionDiagnostic("refresh", "refresh_transient_5xx", { status: 503, source: "ladder" });
    recordSessionDiagnostic("refresh", "refresh_verified", { source: "ladder" });
    recordSessionDiagnostic("refresh", "refresh_ladder_step", { source: "ladder", retryStep: 1 });
    recordSessionDiagnostic("hydrate", "hydrate_restored", { source: "hydrate" });
    expect(mockReport).not.toHaveBeenCalled();
    expect(getSessionDiagnostics()).toHaveLength(4);
    expect(mockCrumb).toHaveBeenCalledWith("session:refresh:refresh_transient_5xx");
  });

  it("drops a non-token source but keeps the reason (source is closed, never free text)", () => {
    recordSessionDiagnostic("logout", "user_initiated", { source: "https://evil.test/SECRET" });
    const events = getSessionDiagnostics();
    expect(events[0]?.source).toBeUndefined();
    expect(events[0]?.reason).toBe("user_initiated");
  });

  it("never throws — even with a hostile context", () => {
    expect(() =>
      recordSessionDiagnostic("logout_prevented" as never, "x" as never, {
        status: Number.NaN,
        retryStep: Number.NaN,
        hasProfile: "yes" as never,
      }),
    ).not.toThrow();
  });
});

describe("sessionDiagnostics — bounded ring + export", () => {
  it("caps the ring at 100 and persists JSON", async () => {
    for (let i = 0; i < 130; i++) {
      recordSessionDiagnostic("refresh", "refresh_ladder_step", { source: "ladder", retryStep: 1 });
    }
    expect(getSessionDiagnostics()).toHaveLength(100);
    // persistDiagnostics merges asynchronously — flush before reading back.
    await new Promise((r) => setTimeout(r, 50));
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string).length).toBeLessThanOrEqual(100);
  });

  it("export merges the persisted history (survives a process kill) and is privacy-clean", async () => {
    // A pre-kill persisted event (previous process).
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          t: "2026-11-30T02:00:00.000Z",
          outcome: "hydrate",
          reason: "hydrate_restored",
          source: "hydrate",
          hasProfile: true,
          hasCookie: true,
        },
      ]),
    );
    recordSessionDiagnostic("logout", "user_initiated", {
      source: "user",
      hasProfile: true,
      hasAccess: true,
      hasCookie: true,
    });
    const json = await exportSessionDiagnosticsJson();
    const parsed = JSON.parse(json) as { count: number; events: { reason: string }[] };
    expect(parsed.count).toBe(2);
    expect(parsed.events.map((e) => e.reason)).toContain("hydrate_restored");
    expect(parsed.events.map((e) => e.reason)).toContain("user_initiated");
    // Privacy: the export carries no token/email substring (the test
    // never recorded one — and the shape cannot hold one).
    expect(json).not.toContain("student@test.ly");
    expect(json).not.toMatch(/SECRET-TOKEN/);
  });

  it("queue outcomes ride the same ring: corrupt/invalid fire QUEUE_DIAGNOSTIC telemetry, count is bounded, write_failed stays crumb-only", async () => {
    recordSessionDiagnostic("queue", "queue_corrupt_quarantined", { source: "queue" });
    recordSessionDiagnostic("queue", "queue_invalid_items_dropped", { source: "queue", count: 3 });
    recordSessionDiagnostic("queue", "queue_write_failed", { source: "queue" });
    const events = getSessionDiagnostics().filter((e) => e.outcome === "queue");
    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({ outcome: "queue", reason: "queue_corrupt_quarantined", source: "queue" });
    expect(events[1]).toMatchObject({ reason: "queue_invalid_items_dropped", count: 3 });
    expect(events[2]).toMatchObject({ reason: "queue_write_failed" });
    // Corrupt + invalid fire the telemetry firehose; write_failed does not.
    expect(mockReport).toHaveBeenCalledTimes(2);
    expect(mockReport.mock.calls[0]?.[0]?.message).toContain("QUEUE_DIAGNOSTIC reason=queue_corrupt_quarantined");
    expect(mockReport.mock.calls[1]?.[0]?.message).toContain(
      "QUEUE_DIAGNOSTIC reason=queue_invalid_items_dropped count=3 source=queue",
    );
    // The closed taxonomy now admits the queue reasons (never sanitised
    // to the session_expired_unknown fallback, which would lie).
    expect(sanitizeSessionReason("queue_corrupt_quarantined")).toBe("queue_corrupt_quarantined");
    expect(sanitizeSessionReason("queue_invalid_items_dropped")).toBe("queue_invalid_items_dropped");
    expect(sanitizeSessionReason("queue_write_failed")).toBe("queue_write_failed");
  });

  it("queue_exhausted (slice 7) rides the ring, fires QUEUE_DIAGNOSTIC telemetry with its attempts count, and is admitted by the closed taxonomy", async () => {
    recordSessionDiagnostic("queue", "queue_exhausted", { source: "queue", count: 10 });
    const events = getSessionDiagnostics().filter((e) => e.outcome === "queue");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ outcome: "queue", reason: "queue_exhausted", source: "queue", count: 10 });
    // A retry-horizon exhaustion is a rare terminal per item — it
    // fires the firehose like corruption (unlike per-tap write_failed).
    expect(mockReport).toHaveBeenCalledTimes(1);
    expect(mockReport.mock.calls[0]?.[0]?.message).toContain(
      "QUEUE_DIAGNOSTIC reason=queue_exhausted count=10 source=queue",
    );
    expect(sanitizeSessionReason("queue_exhausted")).toBe("queue_exhausted");
  });

  it("persisted queue events survive the export filter (outcome list includes queue)", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          t: "2026-11-30T02:00:00.000Z",
          outcome: "queue",
          reason: "queue_invalid_items_dropped",
          source: "queue",
          count: 2,
        },
      ]),
    );
    recordSessionDiagnostic("hydrate", "hydrate_restored", { source: "hydrate" });
    const json = await exportSessionDiagnosticsJson();
    const parsed = JSON.parse(json) as { count: number; events: { outcome: string; reason: string; count?: number }[] };
    expect(parsed.count).toBe(2);
    expect(parsed.events).toContainEqual(
      expect.objectContaining({ outcome: "queue", reason: "queue_invalid_items_dropped", count: 2 }),
    );
  });

  it("export is empty-but-honest when nothing was recorded", async () => {
    const json = await exportSessionDiagnosticsJson();
    expect(JSON.parse(json).count).toBe(0);
  });
});
