/**
 * boot.tsx — R327 B2 «منظّم المحمّلات» — the ONE loader system.
 *
 * Rules (enforced app-wide by LoadingScreen/InlineBusy routing here):
 *   · ONE loader vocabulary: the brand mark converging (ds rhythm) —
 *     no generic spinners anywhere in the app.
 *   · <Boot> is the boot/transition state: the mark at the SAME size and
 *     position as the native splash (120 · centred) so the splash → app
 *     handoff is a cross-fade with zero jump.
 *   · honest slow state: after 6s the label becomes «الخادم يستيقظ…»
 *     (the Render free tier sleeps; the user deserves the truth) with an
 *     optional retry.
 *   · respect prefers-reduced-motion: static mark, no animation.
 *   · <InlineBusy> — the small inline variant for buttons and rows; pair
 *     with useStableFlag(busy) for the ≥300ms anti-flicker hold.
 *
 * R327 C4: the animations ride React Native's built-in Animated (native
 * driver — UI thread, the same 60fps path) instead of react-native-
 * reanimated. These loops are plain transform/opacity cycles; the whole
 * reanimated+worklets runtime (~420kB of mapped JS ≈ 0.95MB of .hbc) was
 * riding the bundle for three pulse loops. Core Animated ships with RN —
 * zero marginal bytes.
 *
 * r351 N1 — the boot SEQUENCE (BootStrip): under the mark, a mono
 * measured strip — a 0→100 counter (900ms, the ds ease) + the mark's own
 * coordinate readout (X/Y in px — honest: the splash/app mark's real
 * geometry, never decoration). It rides ONLY the first cold boot of a
 * process (a module flag; warm remounts skip it), completes within the
 * 1.2s ceiling, and renders STATIC under reduced motion.
 */
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type EasingFunction,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  AnimatedMarkVesselLayer,
  STAR_CENTER_FRACTION,
  MarkStarLayer,
  MarkVesselLayer,
} from "@/brand";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { dsEase } from "@/design/tokens.generated";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { T } from "./text";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Button } from "./pressables";

const EASE = Easing.bezier(dsEase[0], dsEase[1], dsEase[2], dsEase[3]);

/* ── core-Animated helpers ──────────────────────────────────────────── */

/**
 * A value looping between two targets forever (paper rhythm). The loop
 * runs on the native driver — transform/opacity only, which is exactly
 * the loader vocabulary. Stops on unmount; returns the value so it can
 * seat in an Animated.View style.
 */
function usePulseLoop(
  from: number,
  to: number,
  duration: number,
  easing: EasingFunction,
  enabled: boolean,
): Animated.Value {
  // lazily-created, identity-stable — useState initializer instead of a
  // ref read during render (react-compiler clean). Never set → no re-renders.
  const [v] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (!enabled) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: to, duration, easing, useNativeDriver: true }),
        Animated.timing(v, { toValue: from, duration, easing, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, from, to, duration, easing, enabled]);
  return v;
}

/** One-time phase offset for staggered loops (starts after `delay` ms). */
function useDelayedPulseLoop(
  from: number,
  to: number,
  duration: number,
  easing: EasingFunction,
  delay: number,
  enabled: boolean,
): Animated.Value {
  const [v] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (!enabled) return;
    let loop: Animated.CompositeAnimation | null = null;
    const t = setTimeout(() => {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: to, duration, easing, useNativeDriver: true }),
          Animated.timing(v, { toValue: from, duration, easing, useNativeDriver: true }),
        ]),
      );
      loop.start();
    }, delay);
    return () => {
      clearTimeout(t);
      loop?.stop();
    };
  }, [v, from, to, duration, easing, delay, enabled]);
  return v;
}

/* ── BootMark: the U draws, the star pops and breathes ─────────────── */

/**
 * The canonical ULARA mark as a live loader, rendered through the brand
 * system's own MarkLayers (the same geometry <Logo variant="mark"> and the
 * native splash/app icons are generated from): the U draws as ONE stroke,
 * the gold star pops in with a short turn once the U is nearly closed and
 * then breathes while loading continues. After a hold the U un-draws and
 * the cycle repeats, so a long load always shows motion. `size` 120 = the
 * splash icon size, so the settled figure is IDENTICAL to the static
 * splash at the same seat and the splash to app handoff is a cross-fade.
 * Reduced motion: the static, complete mark.
 */
const DRAW_MS = 1100;
const HOLD_MS = 1500;
const UNDRAW_MS = 520;

export function BootMark({ size = 120 }: { size?: number }) {
  const p = usePalette();
  const reduced = useReduceMotion();

  /* draw progress 0..1 (JS driver: stroke-dashoffset is not a native
     style) and the star's breathing (native driver: transform only) */
  const draw = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      draw.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: EASE, useNativeDriver: false }),
        Animated.delay(HOLD_MS),
        Animated.timing(draw, { toValue: 0, duration: UNDRAW_MS, easing: EASE, useNativeDriver: false }),
      ]),
    );
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1300, easing: EASE, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 1300, easing: EASE, useNativeDriver: true }),
      ]),
    );
    loop.start();
    pulse.start();
    return () => {
      loop.stop();
      pulse.stop();
    };
  }, [draw, breath, reduced]);

  const seat = { position: "absolute" as const, width: size, height: size };
  const vessel = <MarkVesselLayer size={size} color={p.text} />;
  const star = <MarkStarLayer size={size} color={p.accent} />;

  if (reduced) {
    return (
      <View style={{ width: size, height: size }}>
        <View style={seat}>{vessel}</View>
        <View style={seat}>{star}</View>
      </View>
    );
  }

  /* the star pops over the last quarter of the draw, about its own centre */
  const dx = (STAR_CENTER_FRACTION.fx - 0.5) * size;
  const dy = (STAR_CENTER_FRACTION.fy - 0.5) * size;
  const starOpacity = draw.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0, 0, 1] });
  const popScale = draw.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0.4, 0.4, 1] });
  const popTurn = draw.interpolate({ inputRange: [0, 0.75, 1], outputRange: ["-90deg", "-90deg", "0deg"] });
  const breathScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <View style={{ width: size, height: size }}>
      <View style={seat}>
        <AnimatedMarkVesselLayer size={size} color={p.text} progress={draw} />
      </View>
      <Animated.View
        style={[
          seat,
          {
            opacity: starOpacity,
            transform: [
              { translateX: dx },
              { translateY: dy },
              { scale: popScale },
              { rotate: popTurn },
              { translateX: -dx },
              { translateY: -dy },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            seat,
            {
              transform: [
                { translateX: dx },
                { translateY: dy },
                { scale: breathScale },
                { translateX: -dx },
                { translateY: -dy },
              ],
            },
          ]}
        >
          {star}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/* ── the deterministic entry handoff ────────────────────────────────── */

/** The session fields the handoff rule reads (AuthUser-shaped subset). */
export interface EntryUserLike {
  role: string;
  currentInstitution?: { id: string } | null;
  /** r359 A4 (M2): null/undefined = the first-run tour is still owed
   * (the user is routed through /onboarding before their role home).
   * Missing field (older cached sessions) = treated as COMPLETED —
   * fail-open: an existing user is never re-toured by a schema gap. */
  onboardingCompletedAt?: string | null;
}

/**
 * resolveEntryDestination — the ONE boot→destination rule, shared by
 * `/` (cold start with a cached session) and `/auth/login` (fresh
 * login). Deterministic, pure, no imports:
 *
 *   1. `?continue=` wins ONLY when the session can honor it — an
 *      institution context is active, or the user is the platform
 *      OWNER (no institution membership by design).
 *   2. r359 A4 (M2): a user whose tour is owed (onboardingCompletedAt
 *      explicitly null — missing = completed, see EntryUserLike) goes
 *      through /onboarding FIRST (the app intro precedes context
 *      selection — the tour needs no institution).
 *   3. Otherwise a non-OWNER/non-ADMIN role without an institution
 *      context hits the institution gate (/select-institution).
 *   4. Everyone else lands on their role home (unknown roles → student).
 *
 * The ADMIN exemption mirrors the login flow's original contract: an
 * ADMIN (إدارة المؤسسة) is provisioned institution-bound — when the
 * context is missing the role home renders and RoleGate re-gates to
 * /select-institution if active memberships exist, which is the same
 * destination without a dead-end when they don't.
 */
/**
 * safeContinueParam — the ONE reader of the `?continue=` deep-link
 * intent (r430 B2). The raw param arrives percent-encoded, hand-written,
 * or hostile:
 *   · a malformed escape (`%E0%A4%A`) makes `decodeURIComponent` THROW —
 *     unguarded, that throw landed inside the login/register submit
 *     (register: AFTER the account was created, surfacing as a fake
 *     registration failure) or inside the boot effect (crash fallback
 *     instead of the role home);
 *   · an absolute or protocol-relative URL (`https://…`, `//host/…`)
 *     must never be handed to `router.replace` as an open redirect.
 * Only a decoded INTERNAL absolute path survives (single leading `/`,
 * no backslash, no whitespace/control characters); everything else
 * reads as «no intent» and the caller falls back to its role home.
 *
 * r431 slice 13 (boot gap G5): shape is not enough — the TARGET is
 * vetted too. A signed-in user parked on a guest/boot screen by a
 * crafted `?continue=` (`ulara://?continue=/auth/login`) has no
 * already-signed-in redirect away from it (the auth screens never
 * check the session), so the trap set below reads as «no intent»
 * exactly like a malformed value. The set is every routed screen a
 * signed-in user can never legitimately continue INTO:
 *   · `/` — the boot handoff itself: continuing there re-runs the
 *     boot rule and can loop;
 *   · `/auth`, `/auth/login`, `/auth/register`,
 *     `/auth/forgot-password`, `/auth/reset-password` — the guest
 *     stack (`app/auth/*`);
 *   · `/onboarding` — the first-run tour gate owns this path; a
 *     continue must never manufacture or skip it;
 *   · `/select-institution` — the institution gate owns this path;
 *   · `/dev-gallery` — the developer-only specimen sheet (renders
 *     «غير متاح في هذه النسخة» in production): a soft trap, never a
 *     legitimate post-auth destination, so it is trapped too.
 * Matching is EXACT and case-sensitive (expo-router routes are
 * case-sensitive) on the pathname part only: the query/fragment is
 * stripped before comparing, trailing slashes are normalized away
 * (except the root), and repeated slashes collapse — so
 * `/auth/login`, `/auth/login/`, `/auth/login?x=1` and
 * `/auth//login` all trap, while `/auth/login-history` does not.
 *
 * Non-strings read as «no intent» too: a repeated `?continue=` param
 * arrives as `string[]` at runtime (expo-router), and coercing it via
 * `decodeURIComponent` used to stringify it into a bogus "path"
 * (`/a,/b`) that passed shape validation.
 */
const CONTINUE_TRAP_PATHS = new Set([
  "/",
  "/auth",
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/onboarding",
  "/select-institution",
  "/dev-gallery",
]);

/** Pathname-only trap check: query/fragment stripped, trailing and repeated slashes normalized. */
function isTrapContinuePath(cont: string): boolean {
  const pathname = cont.split(/[?#]/)[0];
  const collapsed = pathname.replace(/\/{2,}/g, "/");
  const normalized =
    collapsed.length > 1 ? collapsed.replace(/\/+$/, "") : collapsed;
  return CONTINUE_TRAP_PATHS.has(normalized);
}

export function safeContinueParam(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const cont = decoded.trim();
  if (!cont) return null;
  if (
    !cont.startsWith("/") ||
    cont.startsWith("//") ||
    cont.includes("\\") ||
    /[\s\u0000-\u001f\u007f]/.test(cont)
  ) {
    return null;
  }
  if (isTrapContinuePath(cont)) return null;
  return cont;
}

/**
 * safeInternalPath — r431 slice 14 (boot gap G7): the canonical name for
 * the ONE shared «safe internal path» reader above. `safeContinueParam`
 * keeps its boot-specific name for its existing callers (the entry
 * handoff + `app/auth/register.tsx`); `safeDeepLink`
 * (`src/hooks/useNotifications.ts`) delegates here too, so the boot
 * `?continue=` reader and the notification/push deep-link reader can
 * never diverge again (decode guard, traps, shape + non-string
 * rejection now apply identically to server-composed push payloads).
 * Alias, not a second implementation — one function, two names.
 */
export const safeInternalPath = safeContinueParam;

export function resolveEntryDestination(
  user: EntryUserLike,
  continueParam: unknown,
  roleHome: Record<string, string>,
): string {
  const cont = safeContinueParam(continueParam);
  if (cont && (user.currentInstitution || user.role === "OWNER")) return cont;
  // r359 A4: EXPLICIT null only (undefined = older cached session = done).
  if (user.onboardingCompletedAt === null) return "/onboarding";
  const needsInstitution =
    user.role !== "OWNER" && user.role !== "ADMIN" && !user.currentInstitution;
  if (needsInstitution) return "/select-institution";
  return roleHome[user.role] ?? "/student/dashboard";
}

/* ── r351 N1 — the boot sequence strip (cold boot only) ─────────────── */

/** One completed boot per process — warm remounts skip the strip. */
let hasBootedOnce = false;
/** Test seam: restore the cold-boot first-render state. */
export function __resetBootSequenceForTests(): void {
  hasBootedOnce = false;
}

/** The counter's full run (ms) — inside the 1.2s sequence ceiling. */
export const BOOT_COUNTER_MS = 900;

/**
 * BootStrip — the mono measured strip under the mark: a 0→100 counter
 * on the ds ease + the mark's own coordinate readout (`X:120 Y:120` —
 * the real splash-mark geometry, the survey-sheet flavor of the boot
 * moment) + the hairline ruler with its + marks (the ds register).
 * Static under reduced motion (the strip renders complete, no count);
 * flips hasBootedOnce when the run ends (or on unmount after start).
 */
/** r359 A4 (M1): the persisted repeat-launch stamp — the FULL 900ms
 * counter runs on the first launch EVER; every later launch (new
 * process included) gets the completed strip immediately (the mark
 * alone carries the moment — a returning user is never re-counted at).
 * Async read; the strip starts full-run and drops to static the moment
 * the stamp resolves — worst case (slow storage) the first repeat
 * launch plays the full count once more. */
const BOOT_SEEN_KEY = "ula-mobile-boot-seen";

export function BootStrip({ size = 120 }: { size?: number }) {
  const p = usePalette();
  const reduced = useReduceMotion();
  const [pct, setPct] = useState(reduced ? 100 : 0);
  const doneRef = useRef(false);

  useEffect(() => {
    if (reduced) {
      hasBootedOnce = true;
      return;
    }
    // r359 A4 (M1): repeat launches (the persisted ula-mobile-boot-seen
    // stamp) skip the count — the strip completes instantly and the
    // mark alone carries the moment. The FIRST run is the one that
    // writes the stamp. Storage failure degrades to the full count.
    let skipCount = false;
    let stopAnim: (() => void) | null = null;
    void AsyncStorage.getItem(BOOT_SEEN_KEY)
      .then((seen) => {
        if (seen === "1") {
          skipCount = true;
          setPct(100);
          hasBootedOnce = true;
          stopAnim?.();
        } else {
          void AsyncStorage.setItem(BOOT_SEEN_KEY, "1").catch(() => undefined);
        }
      })
      .catch(() => undefined);

    if (skipCount) return;

    const v = new Animated.Value(0);
    // integer-step updates only (≤100 renders on the whole run, and the
    // strip is the only thing on screen at this moment).
    const sub = v.addListener(({ value }) => {
      setPct(Math.round(value));
    });
    const anim = Animated.timing(v, {
      toValue: 100,
      duration: BOOT_COUNTER_MS,
      easing: EASE,
      useNativeDriver: false, // listener-driven state — JS value
    });
    stopAnim = () => anim.stop();
    anim.start(({ finished }) => {
      if (finished) {
        doneRef.current = true;
        hasBootedOnce = true;
      }
    });
    return () => {
      v.removeListener(sub);
      anim.stop();
      // An unmount mid-count (the session resolved fast) still counts as
      // a completed boot: the user SAW the sequence start and end.
      hasBootedOnce = true;
    };
  }, [reduced]);

  return (
    <View style={{ alignItems: "center", gap: sp[6] }}>
      {/* the hairline ruler — the ds survey register, full width */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: sp[4],
          width: size * 1.6,
        }}
      >
        <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: p.rule }} />
        <T variant="monoSm" color="faint">+</T>
        <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: p.rule }} />
      </View>
      <T variant="monoSm" color="faint">
        {`X:${size} Y:${size} · ${pct}%`}
      </T>
    </View>
  );
}

/* ── Boot — the full-screen boot/transition state ───────────────────── */

const SLOW_AFTER_MS = 6000;

export function Boot({
  label = "جارٍ التحميل…",
  slowLabel = "الخادم يستيقظ… قد يستغرق لحظات ثم يبدأ العمل.",
  onRetry,
  size = 120,
}: {
  label?: string;
  slowLabel?: string | null;
  onRetry?: () => void;
  size?: number;
}) {
  const p = usePalette();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: p.bg,
        gap: sp[20],
        paddingHorizontal: sp[24],
      }}
    >
      <BootMark size={size} />
      {!hasBootedOnce ? <BootStrip size={size} /> : null}
      <View style={{ alignItems: "center", gap: sp[8], maxWidth: 320 }}>
        <T variant="sm" color="muted" align="center">
          {slow && slowLabel ? slowLabel : label}
        </T>
        {slow && onRetry ? (
          <Button label="إعادة المحاولة" kind="ghost" small onPress={onRetry} />
        ) : null}
      </View>
    </View>
  );
}

/* ── InlineBusy — the small inline variant (buttons, rows) ──────────── */

/** Three hairline squares stepping — the tiny sibling of BootMark. */
export function InlineBusy({ size = 14, color }: { size?: number; color?: string }) {
  const p = usePalette();
  const reduced = useReduceMotion();
  const c = color ?? p.text;
  const gap = Math.max(3, Math.round(size / 3));

  const a = usePulseLoop(1, 0.25, 260, EASE, !reduced);
  const b = useDelayedPulseLoop(1, 0.25, 260, EASE, 170, !reduced);
  const c2 = useDelayedPulseLoop(1, 0.25, 260, EASE, 340, !reduced);

  if (reduced) {
    return (
      <View style={{ flexDirection: "row", gap, alignItems: "center" }}>
        <View style={{ width: size, height: size, backgroundColor: c }} />
        <View style={{ width: size, height: size, backgroundColor: c }} />
        <View style={{ width: size, height: size, backgroundColor: c }} />
      </View>
    );
  }

  return (
    <View style={{ flexDirection: "row", gap, alignItems: "center" }}>
      <Animated.View style={[{ width: size, height: size, backgroundColor: c }, { opacity: a }]} />
      <Animated.View style={[{ width: size, height: size, backgroundColor: c }, { opacity: b }]} />
      <Animated.View style={[{ width: size, height: size, backgroundColor: c }, { opacity: c2 }]} />
    </View>
  );
}

/* ── shared motion ──────────────────────────────────────────────────── */

/**
 * The drafting-table pulse for skeletons (paper rhythm, ~1.3s cycle).
 * Returns the opacity style seat for an Animated.View (static opacity
 * when reduced — the caller's plain View path renders instead).
 */
export function usePulseStyle(reduced: boolean): Animated.WithAnimatedValue<StyleProp<ViewStyle>> {
  const quad = Easing.inOut(Easing.quad);
  const v = usePulseLoop(0.85, 0.35, 640, quad, !reduced);
  return reduced ? {} : { opacity: v };
}

/** A busy flag that, once raised, holds ≥ `minMs` after it drops (anti-flicker). */
export function useStableFlag(flag: boolean, minMs = 300): boolean {
  const [holding, setHolding] = useState(false);
  const raisedAt = useRef<number | null>(null);
  useEffect(() => {
    if (flag) {
      raisedAt.current = Date.now();
      return;
    }
    if (raisedAt.current !== null) {
      const remaining = minMs - (Date.now() - raisedAt.current);
      if (remaining > 0) {
        setHolding(true);
        const t = setTimeout(() => {
          raisedAt.current = null;
          setHolding(false);
        }, remaining);
        return () => clearTimeout(t);
      }
      raisedAt.current = null;
    }
  }, [flag, minMs]);
  return flag || holding;
}
