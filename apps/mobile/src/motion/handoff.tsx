/**
 * A10-02 (002-app-world-class) — the shared-element HAND-OFF.
 *
 * The destination's title block arrives on the push: slideInFromEnd (the
 * reading-END edge — the same edge the stack push travels) so the words
 * the user tapped in the source list read as the ones that landed. The
 * three flagship pairs (course→lecture, exam list→template,
 * message→thread) ride it; the law test pins all three.
 *
 * Reduce-motion + emulator: the whole entrance is gated by useEntrance —
 * `undefined` under reduce-motion (reanimated reads it as no animation)
 * and on the emulator rig (the R334 stranded-entrance forensics).
 * NEVER an autonomous loop: one entrance per mount.
 */
import { type ReactNode } from "react";
import Animated from "react-native-reanimated";
import { slideInFromEnd, useEntrance } from "./entrance";

export function Handoff({ children, testID }: { children: ReactNode; testID?: string }) {
  const entering = useEntrance(() => slideInFromEnd());
  return (
    <Animated.View entering={entering} testID={testID}>
      {children}
    </Animated.View>
  );
}
