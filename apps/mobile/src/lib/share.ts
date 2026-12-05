/**
 * A12-03 (002-app-world-class) — the ONE native-share door.
 *
 * Shareable entities (course / material / post) ride the platform share
 * sheet — RN's Share (the OS resolver UI), never a web-only navigator.
 * The Arabic subject is explicit (iOS honours `subject`; Android folds
 * the title into its sheet header). Every entity shares its `ulara://`
 * deep link (scheme: app.config.ts) so the receiver lands IN the app,
 * with an Arabic line that reads like the app, not a URL dump.
 *
 * Grammar: the door is fire-and-forget honest — a dismissal is NOT an
 * error (no toast spam); a real failure surfaces through the caller's
 * humanized toast. No new haptic kinds: the share press rides the
 * Button's existing light impact (pressables.tsx).
 */
import { Platform, Share } from "react-native";
import { toast } from "@/components/ui/toast";
import { humanizeError } from "@/lib/errors";

export interface ShareEntity {
  /** The entity's deep-link path (no scheme) — e.g. "student/courses/123". */
  path: string;
  /** The Arabic line the user reads first. */
  title: string;
  /** The Arabic subject (iOS share sheet's subject row). */
  subject?: string;
}

/** The `ulara://` deep link for an entity path (the scheme: app.config.ts). */
export function shareUrl(path: string): string {
  return `ulara://${path.replace(/^\//, "")}`;
}

/** The one door — the OS share sheet with the Arabic subject seated.
 *  iOS: `subject` rides the OPTIONS bag; Android folds the title into
 *  its sheet header. */
export async function shareEntity({ path, title, subject }: ShareEntity): Promise<void> {
  try {
    await Share.share(
      { message: `${title}\n${shareUrl(path)}` },
      {
        ...(subject ? { subject } : {}),
        ...(Platform.OS === "android" && subject ? { dialogTitle: subject } : {}),
      },
    );
  } catch (e) {
    // ActivityCancelledException (Android) / user dismissal — NOT an error.
    const raw = e instanceof Error ? e.message : String(e);
    if (/cancel|dismiss/i.test(raw)) return;
    toast.error(humanizeError(e), "تعذّرت المشاركة");
  }
}
