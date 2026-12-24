import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getPaged, patch, post } from "@/api/client";
import type { AppNotification } from "@/api/types";
import { useSession } from "@/auth/session";
import { clearPushBadge, setPushBadgeCount } from "@/lib/push";
import { toast } from "@/components/ui/toast";
import { humanizeError } from "@/lib/errors";
import { safeContinueParam } from "@/components/ui/boot";

/**
 * Notifications & messages — the real in-app inbox of record. Remote push
 * rides on top when available (src/lib/push.tsx — needs an Expo push
 * project id); the badge clears when the inbox reaches fully-read.
 */

const unreadKey = ["notifications", "unread"] as const;

async function fetchUnreadCount(): Promise<number> {
  const res = await getPaged<AppNotification>("/notifications", { limit: 1 });
  const unread = res.meta?.unread;
  // An absent or invalid server count is not zero, especially for the OS badge.
  if (typeof unread !== "number" || !Number.isInteger(unread) || unread < 0) {
    throw new Error("تعذّر التحقق من عدد الإشعارات غير المقروءة.");
  }
  return unread;
}

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: unreadKey,
    enabled,
    queryFn: fetchUnreadCount,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await patch<AppNotification>(`/notifications/${id}/read`);
      // Badge mirrors the inbox: clear it when nothing is left unread.
      const unread = qc.getQueryData<number>(unreadKey);
      if (unread != null && unread <= 1) void clearPushBadge();
      return res;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
    // A failed single mark-read used to vanish (row stays bold, no sign why).
    // Say so honestly, and refetch so the list shows the server's truth.
    onError: (e) => {
      toast.error(humanizeError(e), "تعذّر التعليم كمقروء");
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

type BadgeSession = { userId: string; epoch: number };

function currentBadgeSession(): BadgeSession | null {
  const { user, sessionEpoch } = useSession.getState();
  return user ? { userId: user.id, epoch: sessionEpoch } : null;
}

function ownsBadgeSession(owner: BadgeSession) {
  const current = currentBadgeSession();
  return current?.userId === owner.userId && current.epoch === owner.epoch;
}

async function reconcileMarkAllBadge(qc: QueryClient, owner: BadgeSession) {
  try {
    if (!ownsBadgeSession(owner)) return;
    // Do not reuse a count request that was already in flight before the write.
    await qc.cancelQueries({ queryKey: unreadKey, exact: true });
    if (!ownsBadgeSession(owner)) return;
    // Keep the result out of the shared cache until its owner is still current.
    // A fetchQuery would commit a late response before this check can run.
    const unread = await fetchUnreadCount();
    if (!ownsBadgeSession(owner)) return;
    qc.setQueryData(unreadKey, unread);
    if (ownsBadgeSession(owner)) await setPushBadgeCount(unread);
  } catch {
    // The mark-all already succeeded. Without a fresh count, leave the badge alone.
  }
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    onMutate: currentBadgeSession,
    mutationFn: () => post<{ updated: number }>("/notifications/read-all"),
    onSuccess: (_result, _variables, owner) => {
      if (!owner || !ownsBadgeSession(owner)) return;
      void qc.invalidateQueries({ queryKey: ["notifications"], predicate: ({ queryKey }) => queryKey[1] !== "unread" });
      void reconcileMarkAllBadge(qc, owner);
    },
  });
}

/**
 * Deep links from a notification: only in-app paths are honored (web parity).
 *
 * r431 slice 14 (boot gap G7): delegates to the ONE shared safe-internal-
 * path reader (`safeContinueParam`/`safeInternalPath` in
 * `src/components/ui/boot.tsx`) instead of its own divergent copy — so a
 * push/inbox payload now gets the same decode guard, backslash/control/
 * whitespace and non-string rejection, and trap-set vetting (`/auth/login`
 * & friends read as no-link) as a boot `?continue=`. Returns null on any
 * reject; both consumers (`src/lib/push.tsx` tap handler,
 * `NotificationsScreen`) treat null as «skip navigation», never push it.
 * The parameter is `unknown`: push payloads are untrusted at runtime.
 */
export function safeDeepLink(link: unknown): string | null {
  return safeContinueParam(link);
}
