import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * prefers-reduced-motion — every animated affordance in the app reads this
 * once and degrades to a static (or opacity-only) presentation. The ds
 * loaders converge instantly instead of animating (B2 rule).
 */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    let receivedChange = false;
    let sub: { remove: () => void } | null = null;
    try {
      sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (next) => {
        receivedChange = true;
        if (mounted) setReduced(next);
      });
    } catch {
      // Some contexts do not expose a native subscription.
    }
    void Promise.resolve()
      .then(() => AccessibilityInfo.isReduceMotionEnabled())
      .then((initial) => {
        if (mounted && !receivedChange) setReduced(initial);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}
