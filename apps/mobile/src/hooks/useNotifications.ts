import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { get, patch, post } from "@/api/client";
import type { AppNotification, Paginated } from "@/api/types";
import { clearPushBadge } from "@/lib/push";
import { toast } from "@/components/ui/toast";
import { humanizeError } from "@/lib/errors";

/**
 * Notifications & messages — the real in-app inbox of record. Remote push
 * rides on top when available (src/lib/push.tsx — needs an Expo push
 * project id); the badge clears when the inbox reaches fully-read.
 */

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: ["notifications", "unread"],
    enabled,
    queryFn: async () => {
      const res = await get<Paginated<AppNotification>>("/notifications", { limit: 1 });
      return res.meta?.unread ?? 0;
    },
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
      const unread = qc.getQueryData<number>(["notifications", "unread"]);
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

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await post<{ updated: number }>("/notifications/read-all");
      void clearPushBadge();
      return res;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

/** Deep links from a notification: only in-app paths are honored (web parity). */
export function safeDeepLink(link: string | null | undefined): string | null {
  if (!link) return null;
  if (!link.startsWith("/") || link.startsWith("//")) return null;
  return link;
}
