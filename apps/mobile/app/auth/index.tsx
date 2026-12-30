import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Line } from "react-native-svg";
import Animated from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { AppStatusBar } from "@/design/statusbar";
import { usePalette } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { Screen } from "@/components/ui/screen";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Logo } from "@/brand";
import { Hairline } from "@/components/ui/surfaces";
import { useStaggerEntrance } from "@/motion";
import { HeroWash } from "@/components/ui/hero-wash";

/**
 * /auth — the Welcome: the app's SIGNATURE MOMENT.
 *
 * r420-B3: the wireframe facade elevation (PlanBuilding — axis letters
 * A–F, dimension chain) RETIRES from this sheet: lead emulator
 * measurement (Pixel_7_API_36, APK 40eddaff) scored it as the same
 * clip-art wireframe class the web retired in bd7cb9d5, sitting over a
 * ~35% dead void above a bottom-pinned CTA. The sheet is now a clean
 * type plate — mark row, monumental title block centred in the middle
 * of the sheet over the HeroWash ground, action stack at the foot —
 * every word and flow contract unchanged. Decisive Arabic display
 * type, then the action stack rises in a staggered entrance (base 120
 * · step 90 — well under the 400ms rhythm cap; reduced-motion lands
 * instantly). ONE orange CTA
 * («ابدأ الآن») + ONE quiet text link — no boxed cards, the paper is the
 * design.
 *
 * Guests reach this from the boot handoff; ?continue= rides every action
 * for post-auth return. Signed-in users are normally routed straight to
 * their role home by the boot screen.
 */
export default function Welcome() {
  const { bg, text } = usePalette();
  const params = useLocalSearchParams<{ continue?: string | string[] }>();
  const enter = useStaggerEntrance({ base: 120, step: 90 });

  const withContinue = (pathname: string) =>
    params.continue ? ({ pathname, params: { continue: params.continue } } as never) : (pathname as never);

  return (
    <>
      <AppStatusBar />
      <Screen
        scroll
        padded={false}
        style={{ backgroundColor: bg }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* the drafting sheet: faint axis grid across the whole paper */}
        <GridBackdrop color={text} />

        {/* r420-B2: the living wash — a slow-breathing amber-soft
            gradient behind the hero plate, dissolved before the
            title stack (reduced-motion static; paper fallback). */}
        <HeroWash />

        <View style={{ paddingHorizontal: sp[24], paddingTop: sp[40], paddingBottom: sp[16], flexGrow: 1 }}>
          {/* quiet mark row */}
          <Animated.View entering={enter(0)} style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
            <Logo variant="mark" size={20} />
            <T variant="bodyLg" weight="bold">أُلارا</T>
          </Animated.View>

          {/* title stack — decisive display type, centred in the
              sheet's middle (r420-B3: the retired wireframe's seat;
              two auto margins — this block's and the action stack's —
              split the free height so the type carries the middle
              instead of a void). */}
          {/* r362 P4 — the title stack no longer pins a line box: the
              hardcoded lineHeight:40 (ratio 0.91 against the 44px display
              size) clipped the glyphs the moment the reader raised the OS
              text size, and the fixed box refused to let the h4 wrap. The
              variant's own line height now rides the font scale, and
              flexShrink lets long Arabic wrap instead of overflowing. */}
          <Animated.View entering={enter(1)} style={{ marginTop: "auto", paddingTop: sp[40], gap: sp[6], flexShrink: 1 }}>
            <T variant="display" weight="bold">رحلة تعلم واحدة</T>
            <T variant="h4" weight="medium" color="secondary">من المحاضرة إلى الإتقان</T>
          </Animated.View>

          {/* decisive actions — ONE orange CTA, one quiet link */}
          <Animated.View entering={enter(2)} style={{ marginTop: "auto", paddingTop: sp[40], gap: sp[4] }}>
            <Button
              label="ابدأ الآن"
              kind="accent"
              onPress={() => router.push(withContinue("/auth/login"))}
            />
            <Pressable
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => router.push(withContinue("/auth/register"))}
              style={({ pressed }) => ({ minHeight: touchFloor, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <T variant="body" weight="medium" color="secondary" style={{ textAlign: "center" }}>
                إنشاء حساب جديد
              </T>
            </Pressable>
          </Animated.View>

          <Animated.View entering={enter(3)} style={{ marginTop: sp[24], gap: sp[8] }}>
            <Hairline />
            {/* Checking a certificate needs no account (web /verify). */}
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push("/verify")}
              style={({ pressed }) => ({ minHeight: touchFloor, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <T variant="sm" color="muted">التحقّق من شهادة</T>
            </Pressable>
            <T variant="xs" color="faint">
              أُلارا منصّة تعليمية مستقلّة عربية-أولًا من ليبيا — بيانات مؤسّسة العرض المرجعية بوضع الطيار الحالي.
            </T>
          </Animated.View>
        </View>
      </Screen>
    </>
  );
}

/** Full-bleed hairline grid — the drafting paper under the whole sheet. */
function GridBackdrop({ color }: { color: string }) {
  const { width, height } = useWindowDimensions();
  const step = 32;
  const cols = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} style={{ opacity: 0.06 }}>
        {Array.from({ length: cols + 1 }, (_, i) => (
          <Line key={`v${i}`} x1={i * step} y1={0} x2={i * step} y2={height} stroke={color} strokeWidth={1} />
        ))}
        {Array.from({ length: rows + 1 }, (_, i) => (
          <Line key={`h${i}`} x1={0} y1={i * step} x2={width} y2={i * step} stroke={color} strokeWidth={1} />
        ))}
      </Svg>
    </View>
  );
}
