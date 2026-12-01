/**
 * OnboardingArt — r360 integration seam (the A4 → A2 art handoff).
 *
 * A4 shipped a placeholder art entry (components/art/index.tsx) so the
 * onboarding surfaces compiled before A2's library landed. The r360
 * merge order retires it: the mobile art module entry is A2's
 * GENERATED index.ts, which exports the real plates (Onboarding1..4,
 * SplashMarkMotion). A4's consuming contract —
 * OnboardingArt({ index }: { index: 1 | 2 | 3 | 4 }) — is preserved
 * here as a thin feature-level adapter, so onboarding.tsx keeps its
 * shape while rendering the real A2 illustrations with the live theme.
 *
 * r383: optional maxHeight. The plates size themselves width-first
 * (RnArt width="100%" + aspectRatio), so on wide/landscape seats the
 * width-driven height overflowed the flex seat and drew OVER the copy
 * (capture 46655162250, pixel_tablet ONBOARDING-1). The adapter caps
 * the wrapper WIDTH to maxHeight × aspect, so the plate keeps its
 * aspect and never exceeds maxHeight — scaled down, never clipped,
 * never shrunk in text («الحل ليس التصغير أبدًا» applies to copy, not
 * to decorative art).
 */
import { useMemo } from "react";
import { View } from "react-native";
import { useTheme } from "@/design/theme";
import { Onboarding1, Onboarding2, Onboarding3, Onboarding4 } from "@/components/art";
import { sceneFor } from "@/components/art/shared/scenes/onboarding";

const ART_BY_INDEX = {
  1: Onboarding1,
  2: Onboarding2,
  3: Onboarding3,
  4: Onboarding4,
} as const;

export function OnboardingArt({
  index,
  maxHeight,
}: {
  index: 1 | 2 | 3 | 4;
  maxHeight?: number;
}): React.ReactElement {
  const { name } = useTheme();
  const Art = ART_BY_INDEX[index] ?? Onboarding1;
  const aspect = useMemo(() => {
    const doc = sceneFor(`onboarding-${index}`)();
    return doc.w / doc.h;
  }, [index]);
  return (
    <View
      style={{
        width: "100%",
        maxWidth: maxHeight != null ? maxHeight * aspect : undefined,
        alignSelf: "center",
      }}
    >
      <Art theme={name} />
    </View>
  );
}
