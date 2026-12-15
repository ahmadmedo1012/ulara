/**
 * r379 D01 — structured, privacy-safe session diagnostics.
 *
 * WHAT: every session-end / session-kept / hydrate outcome emits a small
 *   structured event with a stable REASON CODE (never a token, never an
 *   email, never a raw server message). Two sinks:
 *     · the telemetry breadcrumb ring (`crumb`) — every event lands in
 *       the ring that rides every /client-errors report;
 *     · the /client-errors firehose (kind `api_error`, message
 *       `SESSION_<OUTCOME> reason=<code> …`) for logout / kept / hydrate
 *       anomalies (throttled by telemetry's own 1/sec cap).
 *   On top of both, events persist to AsyncStorage (bounded, last 100)
 *   so diagnostics SURVIVE a process kill — an in-memory ring alone
 *   cannot prove the "process killed" leg of D01.
 *
 * WHY: D01 ("app returns to login after leaving it") is fixed in code
 *   (8a305ffb after-first-unlock storage + patient re-read; r362
 *   transient/definitive refresh classification) but is NOT proven on a
 *   real phone. This module is the instrument that makes the owner's
 *   10-minute device pass (r379/D01-DEVICE-CHECKLIST.md) produce
 *   evidence: whatever ends or keeps a session is recorded with a
 *   reason, exportable from Settings and visible in the OWNER inbox.
 *   It NEVER changes session behaviour — recording is fire-and-forget
 *   and can never throw into the session flow.
 *
 * PRIVACY: events carry only reason codes, HTTP statuses, booleans and
 *   counters. Tokens, emails, user ids and server error text are NEVER
 *   accepted (the recorder allow-lists reason codes and drops unknown
 *   strings to `session_expired_unknown` / redact markers).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { crumb, reportClientError } from "./telemetry";

/** AsyncStorage key — the ONLY diagnostics spelling. */
const KEY_DIAGNOSTICS = "ula-mobile-session-diagnostics";

/** Bounded ring: the export stays small and the privacy surface stays closed. */
const DIAGNOSTICS_MAX = 100;

/** The outcomes the session layer can report — plus "queue" (the
 * offline exam-answer queue shares this ring + persisted export:
 * its corruption/durability failures are device-local facts the
 * owner's device pass must be able to see, and the closed taxonomy
 * below is what keeps them secret-free). */
export type SessionOutcome = "logout" | "logout_prevented" | "hydrate" | "refresh" | "queue";

/**
 * The closed reason-code taxonomy (one code per logout/kept/hydrate
 * path — the D01 audit key). Anything outside this list sanitises to a
 * safe fallback, so a future caller can never smuggle a secret in as a
 * "reason".
 */
export type SessionReason =
  | "user_initiated"
  | "refresh_definitive_401"
  | "refresh_definitive_403"
  | "refresh_no_cookie"
  | "refresh_ladder_definitive"
  | "refresh_recovery_definitive"
  | "session_expired_unknown"
  | "refresh_transient_network"
  | "refresh_transient_abort"
  | "refresh_transient_5xx"
  | "refresh_transient_429"
  | "refresh_transient_bad_body"
  | "refresh_transient_other"
  | "refresh_ladder_exhausted"
  | "hydrate_restored"
  | "hydrate_no_session"
  | "hydrate_storage_hang"
  | "hydrate_stale_snapshot"
  | "hydrate_cookie_recovered"
  | "hydrate_cookie_missing"
  | "refresh_verified"
  | "refresh_ladder_step"
  | "queue_corrupt_quarantined"
  | "queue_invalid_items_dropped"
  | "queue_write_failed"
  | "queue_exhausted";

const ALLOWED_REASONS: ReadonlySet<string> = new Set<string>([
  "user_initiated",
  "refresh_definitive_401",
  "refresh_definitive_403",
  "refresh_no_cookie",
  "refresh_ladder_definitive",
  "refresh_recovery_definitive",
  "session_expired_unknown",
  "refresh_transient_network",
  "refresh_transient_abort",
  "refresh_transient_5xx",
  "refresh_transient_429",
  "refresh_transient_bad_body",
  "refresh_transient_other",
  "refresh_ladder_exhausted",
  "hydrate_restored",
  "hydrate_no_session",
  "hydrate_storage_hang",
  "hydrate_stale_snapshot",
  "hydrate_cookie_recovered",
  "hydrate_cookie_missing",
  "refresh_verified",
  "refresh_ladder_step",
  "queue_corrupt_quarantined",
  "queue_invalid_items_dropped",
  "queue_write_failed",
  "queue_exhausted",
]);

/** One sanitised diagnostic event. No secrets, no ids, no free text. */
export interface SessionDiagnosticEvent {
  /** ISO-8601 timestamp of the event. */
  t: string;
  outcome: SessionOutcome;
  reason: SessionReason;
  /** HTTP status when the refresh answered over the wire. */
  status?: number;
  /** Where the attempt originated (api_401 | ladder | recovery | hydrate | user). */
  source?: string;
  /** Bounded retry-ladder step (0-based) when applicable. */
  retryStep?: number;
  /** Bounded counter (queue invalid-item drops / exhausted item's
   * final attempt count) — never a payload. */
  count?: number;
  /** Storage-presence booleans at the event (never values). */
  hasProfile?: boolean;
  hasAccess?: boolean;
  hasCookie?: boolean;
}

export interface SessionDiagnosticContext {
  status?: number;
  source?: string;
  retryStep?: number;
  count?: number;
  hasProfile?: boolean;
  hasAccess?: boolean;
  hasCookie?: boolean;
}

const events: SessionDiagnosticEvent[] = [];

/** Sanitise an arbitrary reason string to the closed taxonomy. */
export function sanitizeSessionReason(raw: unknown): SessionReason {
  return typeof raw === "string" && ALLOWED_REASONS.has(raw)
    ? (raw as SessionReason)
    : "session_expired_unknown";
}

/** Map an HTTP status to its definitive/transient reason code. */
export function reasonForRefreshStatus(status: number): SessionReason {
  if (status === 401) return "refresh_definitive_401";
  if (status === 403) return "refresh_definitive_403";
  if (status === 429) return "refresh_transient_429";
  if (status >= 500 && status < 600) return "refresh_transient_5xx";
  return "refresh_transient_other";
}

/** Map a thrown refresh error name to its transient reason code. */
export function reasonForRefreshError(err: unknown): SessionReason {
  const name = (err as { name?: string } | null | undefined)?.name;
  if (name === "AbortError") return "refresh_transient_abort";
  return "refresh_transient_network";
}

/** Bounded persist (fire-and-forget): diagnostics survive a process kill.
 *  The persist MERGES the already-stored history with the in-memory ring
 *  (it never overwrites): after a process kill the in-memory ring starts
 *  empty, and the first post-kill record must extend — not erase — the
 *  pre-kill history the owner's device pass exported. */
function persistDiagnostics(): void {
  try {
    void (async () => {
      try {
        let persisted: SessionDiagnosticEvent[] = [];
        const raw = await AsyncStorage.getItem(KEY_DIAGNOSTICS);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            persisted = parsed.filter(
              (e): e is SessionDiagnosticEvent =>
                typeof e === "object" &&
                e !== null &&
                ["logout", "logout_prevented", "hydrate", "refresh", "queue"].includes(
                  (e as SessionDiagnosticEvent).outcome,
                ) &&
                ALLOWED_REASONS.has((e as SessionDiagnosticEvent).reason),
            );
          }
        }
        const seen = new Set<string>();
        const merged: SessionDiagnosticEvent[] = [];
        for (const e of [...persisted, ...events]) {
          const key = `${e.t}|${e.outcome}|${e.reason}|${e.source ?? ""}|${e.status ?? ""}|${e.count ?? ""}`;
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(e);
        }
        merged.sort((a, b) => a.t.localeCompare(b.t));
        const trimmed = merged.length > DIAGNOSTICS_MAX ? merged.slice(merged.length - DIAGNOSTICS_MAX) : merged;
        await AsyncStorage.setItem(KEY_DIAGNOSTICS, JSON.stringify(trimmed));
      } catch {
        /* storage must never break the session flow */
      }
    })().catch(() => undefined);
  } catch {
    /* storage must never break the session flow */
  }
}

/**
 * Totally-transient refresh failure: 429 is the rate limiter, 5xx is a
 * cold start, thrown fetches are the network — the token may be valid.
 * Kept in sync with `isDefinitiveRefreshRefusal` (client.ts).
 */
function isDefinitiveReason(reason: SessionReason): boolean {
  return (
    reason === "refresh_definitive_401" ||
    reason === "refresh_definitive_403" ||
    reason === "refresh_no_cookie" ||
    reason === "refresh_ladder_definitive" ||
    reason === "refresh_recovery_definitive" ||
    reason === "user_initiated"
  );
}

/**
 * Record a session diagnostic. NEVER throws. NEVER carries a secret:
 * the reason is allow-listed, the context is numbers/booleans/a short
 * source token (truncated + allow-listed, never free text).
 */
export function recordSessionDiagnostic(
  outcome: SessionOutcome,
  reason: unknown,
  context: SessionDiagnosticContext = {},
): void {
  try {
    const safeReason = sanitizeSessionReason(reason);
    const rawSource = typeof context.source === "string" ? context.source : undefined;
    // Source is a short closed token (api_401/ladder/recovery/hydrate/user/
    // foreground/netinfo); anything longer or with suspicious characters
    // is dropped. It never carries a URL, id or token.
    const source =
      rawSource && /^[a-z0-9_-]{1,24}$/i.test(rawSource) ? rawSource.toLowerCase() : undefined;
    const event: SessionDiagnosticEvent = {
      t: new Date().toISOString(),
      outcome,
      reason: safeReason,
      ...(typeof context.status === "number" && numberOk(context.status) ? { status: context.status } : {}),
      ...(source ? { source } : {}),
      ...(typeof context.retryStep === "number" && Number.isFinite(context.retryStep)
        ? { retryStep: Math.max(0, Math.min(20, Math.trunc(context.retryStep))) }
        : {}),
      ...(typeof context.count === "number" && Number.isFinite(context.count)
        ? { count: Math.max(0, Math.min(100_000, Math.trunc(context.count))) }
        : {}),
      ...(typeof context.hasProfile === "boolean" ? { hasProfile: context.hasProfile } : {}),
      ...(typeof context.hasAccess === "boolean" ? { hasAccess: context.hasAccess } : {}),
      ...(typeof context.hasCookie === "boolean" ? { hasCookie: context.hasCookie } : {}),
    };
    events.push(event);
    if (events.length > DIAGNOSTICS_MAX) events.splice(0, events.length - DIAGNOSTICS_MAX);
    persistDiagnostics();

    // Breadcrumb: every event seats in every telemetry report's ring.
    crumb(`session:${event.outcome}:${event.reason}`);
    if (source) crumb(`session:source:${source}`);

    // Telemetry firehose: logouts + kept sessions + hydrate anomalies
    // + queue-corruption/exhaustion seats only (refresh chatter and
    // queue write failures are crumb-only — a dead quota could
    // otherwise fire per tap; an exhaustion is a rare terminal per
    // item, bounded by the retry horizon). The message is structured
    // and secret-free — the OWNER inbox filters on this prefix.
    const shouldReport =
      event.outcome === "logout" ||
      event.outcome === "logout_prevented" ||
      (event.outcome === "hydrate" &&
        (event.reason === "hydrate_storage_hang" || event.reason === "hydrate_cookie_missing")) ||
      (event.outcome === "queue" &&
        (event.reason === "queue_corrupt_quarantined" ||
          event.reason === "queue_invalid_items_dropped" ||
          event.reason === "queue_exhausted"));
    if (shouldReport) {
      const tag =
        event.outcome === "logout"
          ? "SESSION_LOGOUT"
          : event.outcome === "logout_prevented"
            ? "SESSION_KEPT"
            : event.outcome === "queue"
              ? "QUEUE_DIAGNOSTIC"
              : "SESSION_HYDRATE";
      const statusBit = event.status !== undefined ? ` status=${event.status}` : "";
      const countBit = event.count !== undefined ? ` count=${event.count}` : "";
      const sourceBit = event.source !== undefined ? ` source=${event.source}` : "";
      void reportClientError({
        kind: "api_error",
        message: `${tag} reason=${event.reason}${statusBit}${countBit}${sourceBit}`,
        route: undefined,
      });
    }
  } catch {
    /* diagnostics must never throw */
  }
}

function numberOk(n: number): boolean {
  return Number.isFinite(n) && n >= 0 && n < 1000;
}

/** A copy of the in-memory ring (oldest first). */
export function getSessionDiagnostics(): SessionDiagnosticEvent[] {
  return [...events];
}

/**
 * The diagnostics export (owner device pass): in-memory events merged
 * with the persisted copy (so a relaunch after a process kill still
 * exports the pre-kill history). Privacy-safe by construction — the
 * shape contains only codes, statuses and booleans.
 */
export async function exportSessionDiagnosticsJson(): Promise<string> {
  try {
    let persisted: SessionDiagnosticEvent[] = [];
    try {
      const raw = await AsyncStorage.getItem(KEY_DIAGNOSTICS);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          persisted = parsed.filter(
            (e): e is SessionDiagnosticEvent =>
              typeof e === "object" &&
              e !== null &&
              ["logout", "logout_prevented", "hydrate", "refresh", "queue"].includes(
                (e as SessionDiagnosticEvent).outcome,
              ) &&
              ALLOWED_REASONS.has((e as SessionDiagnosticEvent).reason),
          );
        }
      }
    } catch {
      /* best-effort */
    }
    // De-dupe on timestamp + outcome + reason; persisted first (older).
    const seen = new Set<string>();
    const merged: SessionDiagnosticEvent[] = [];
    for (const e of [...persisted, ...events]) {
      const key = `${e.t}|${e.outcome}|${e.reason}|${e.source ?? ""}|${e.status ?? ""}|${e.count ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(e);
    }
    merged.sort((a, b) => a.t.localeCompare(b.t));
    const trimmed = merged.length > DIAGNOSTICS_MAX ? merged.slice(merged.length - DIAGNOSTICS_MAX) : merged;
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        privacy: "reason codes + statuses + booleans only — no tokens, emails or ids",
        count: trimmed.length,
        events: trimmed,
      },
      null,
      2,
    );
  } catch {
    return JSON.stringify({ exportedAt: new Date().toISOString(), count: 0, events: [] }, null, 2);
  }
}

/** Test-only reset (module state + persisted copy). */
export function resetSessionDiagnostics(): void {
  events.length = 0;
  try {
    void AsyncStorage.removeItem(KEY_DIAGNOSTICS).catch(() => undefined);
  } catch {
    /* test-only */
  }
}

/** Whether this reason ends the session (kept in sync with the client). */
export function isDefinitiveSessionReason(reason: SessionReason): boolean {
  return isDefinitiveReason(reason);
}
