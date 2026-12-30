/**
 * The tablet navigation rail. On the `expanded` width class (>= 840 dp) the
 * role's tabs move from the bottom bar to a vertical rail on the reading
 * start edge (right in RTL). Phones and `medium` windows keep the bottom
 * bar, pixel-identical. Same destinations as the bar (`ROLE_TABS`), same
 * badge, same haptic, same 48 dp floor.
 *
 * Pure parts (`shellFor`, `railPosition`) carry the decision and are unit
 * tested; the component is mounted by each role's (tabs) layout through the
 * navigator's `tabBar` slot, with `tabBarPosition` set from the same helper.
 */
import { Pressable, StyleSheet, View } from "react-native";
import { haptics } from "@/haptics";
import { usePalette } from "@/design/theme";
import { touchFloor } from "@/design/tokens";
import type { LayoutClass } from "@/design/layout";
import { T } from "@/components/ui/text";
import { useUnreadCount } from "@/hooks/useNotifications";
import { latn } from "@/lib/format";
import { pressFeedback } from "@/motion";
import { ROLE_TABS } from "./roleTabs";
import type { AppRole } from "@/api/types";
import type { RoleTabBarProps } from "./TabBar";

/** Rail width: icon + one Arabic label line at 1.25x text, never a thumb-hostile slab. */
export const RAIL_WIDTH = 88;

export type NavShell = "bar" | "rail";

/** Which chrome a width class gets. Only `expanded` gets the rail. */
export function shellFor(layoutClass: LayoutClass): NavShell {
  return layoutClass === "expanded" ? "rail" : "bar";
}

/** The navigator's `tabBarPosition` for a shell. The rail sits on the start edge. */
export function railPosition(shell: NavShell, isRTL: boolean): "bottom" | "left" | "right" {
  if (shell === "bar") return "bottom";
  return isRTL ? "right" : "left";
}

export function RoleSideRail({
  state,
  navigateToTab,
  role,
  hidden = false,
  tabs: given,
}: Pick<RoleTabBarProps, "state" | "navigateToTab" | "hidden" | "tabs"> & { role: AppRole }) {
  const p = usePalette();
  const { data: unread = 0 } = useUnreadCount();
  if (hidden) return null;
  const tabs = given ?? ROLE_TABS[role];
  return (
    <View
      testID="role-side-rail"
      accessibilityRole="tablist"
      style={{
        width: RAIL_WIDTH,
        backgroundColor: p.surface,
        borderEndWidth: StyleSheet.hairlineWidth, // the inner edge (left in RTL)
        borderColor: p.rule,
        paddingTop: 16,
        gap: 4,
        alignItems: "center",
      }}
    >
      {state.routes.map((route, index) => {
        const tab = tabs.find((t) => t.name === route.name);
        if (!tab) return null;
        const active = index === state.index;
        const Icon = tab.icon;
        const badge = tab.inbox ? unread : 0;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            aria-selected={active}
            onPress={() => {
              if (active) return;
              haptics.selection();
              navigateToTab(route.key);
            }}
            style={({ pressed }) => [
              {
                width: RAIL_WIDTH - 16,
                minHeight: touchFloor + 16,
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 8,
                backgroundColor: active ? p.accentSoft : "transparent",
              },
              pressed && { opacity: pressFeedback.linkOpacity },
            ]}
          >
            <View>
              <Icon size={22} color={active ? p.accentStrong : p.text} fill={active ? p.accentStrong : "transparent"} />
              {badge > 0 ? (
                <View
                  accessibilityLabel={`${latn(badge > 99 ? 99 : badge)} إشعارات غير مقروءة`}
                  style={{
                    position: "absolute",
                    top: -6,
                    start: 12,
                    minWidth: 18,
                    minHeight: 18,
                    backgroundColor: p.accent,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 4,
                  }}
                >
                  <T variant="xs" style={{ color: p.accentFg }}>
                    {badge > 99 ? "99+" : latn(badge)}
                  </T>
                </View>
              ) : null}
            </View>
            <T
              variant="xs"
              weight={active ? "bold" : "medium"}
              numberOfLines={1}
              maxFontSizeMultiplier={1.25}
              style={{ color: active ? p.accentInk : p.textMuted, marginTop: 2, textAlign: "center" }}
            >
              {tab.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
