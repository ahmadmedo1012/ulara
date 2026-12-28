import { useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSession, ROLE_HOME, withSessionRole } from "@/auth/session";
import { get } from "@/api/client";
import type { AuthUser } from "@/api/types";
import { AppStatusBar } from "@/design/statusbar";
import { Boot, resolveEntryDestination } from "@/components/ui/boot";

/**
 * / — the Boot screen. The native splash (icon 120 · centred · paper
 * ground) cross-fades into this screen at the SAME geometry: the brand
 * mark IS the loader (converging squares), ONE logo and at most ONE
 * loader at a time — no second mark, no generic spinner.
 *
 * The handoff is deterministic (resolveEntryDestination — pinned by
 * boot.test.ts):
 *   · session still hydrating → honest cold-wait copy «نستعد لتحميل
 *     أُلارا…» (the 6s slow label «الخادم يستيقظ…» + retry lives in Boot);
 *   · a cached session → its role home (the /auth/me refresh rides the
 *     background — the cached user routes immediately, no dead wait on a
 *     cold Render);
 *   · a guest → /auth (the Welcome — the signature moment).
 *
 * Update/min-version states are owned by the root layout: below the
 * server floor `BlockingUpdateGate` replaces the navigator entirely, so
 * this screen never renders there (renders its states correctly by
 * construction).
 */
export default function BootScreen() {
  const router = useRouter();
  const user = useSession((s) => s.user);
  const isHydrated = useSession((s) => s.isHydrated);
  const hydrate = useSession((s) => s.hydrate);
  const params = useLocalSearchParams<{ continue?: string | string[] }>();

  // Background refresh of /auth/me (60s stale window). The cached user
  // routes the handoff immediately; when me resolves fresher the effect
  // re-runs and lands the same/updated destination — belt and braces.
  const meQuery = useQuery({
    queryKey: ["session", "me"],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: () => get<AuthUser>("/auth/me"),
  });

  useEffect(() => {
    if (!isHydrated) return;
    if (!user) {
      // Guest → the Welcome. ?continue= rides along for post-auth return.
      router.replace(
        params.continue
          ? ({ pathname: "/auth", params: { continue: params.continue } } as never)
          : "/auth",
      );
      return;
    }
    // /auth/me answers with the ACCOUNT role; screens follow the session role.
    const me = meQuery.data as AuthUser | undefined;
    const fresh = me ? withSessionRole(me, me) : user;
    router.replace(resolveEntryDestination(fresh, params.continue, ROLE_HOME) as never);
  }, [isHydrated, user, meQuery.data, params.continue, router]);

  return (
    <>
      <AppStatusBar />
      {user ? (
        <Boot label="جارٍ الدخول…" />
      ) : (
        /* R336 A1 belt: the cold-boot wait carries Boot's own slow label
         * + retry — a retry re-runs hydrate (idempotent reads; a hung
         * read is also bounded inside hydrate itself). */
        <Boot
          label="نستعد لتحميل أُلارا…"
          onRetry={() => {
            void hydrate();
          }}
        />
      )}
    </>
  );
}
