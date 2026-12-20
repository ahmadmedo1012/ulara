/**
 * r420 P6 — RoleTabBar glass backdrop net.
 *
 * The bar's material split is a PURE function of (OS, glass-API
 * availability): Liquid Glass only on iOS where the runtime offers it
 * (iOS 26+), expo-blur on both native platforms, solid surface on web.
 * Android must NEVER reach the glass branch (GlassView is a plain View
 * there, but the API check is iOS-only by construction). The mounted
 * bar renders exactly ONE decorative backdrop behind the tab row; under
 * jest the glass check reports unavailable, so the blur path paints.
 */
import React from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RoleTabBar, tabBarBackdropKind } from "./TabBar";
import { ROLE_TABS } from "./roleTabs";

jest.mock("@/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 0 }),
}));

describe("tabBarBackdropKind — the platform split (pure)", () => {
  test("iOS with the Liquid Glass API → glass", () => {
    expect(tabBarBackdropKind("ios", true)).toBe("glass");
  });

  test("iOS without the API (older OS / reduce-transparency handled by caller) → blur", () => {
    expect(tabBarBackdropKind("ios", false)).toBe("blur");
  });

  test("Android → blur, NEVER glass (even if a check ever answered true)", () => {
    expect(tabBarBackdropKind("android", false)).toBe("blur");
    expect(tabBarBackdropKind("android", true)).toBe("blur");
  });

  test("web / anything else → solid", () => {
    expect(tabBarBackdropKind("web", true)).toBe("solid");
    expect(tabBarBackdropKind("windows", false)).toBe("solid");
  });
});

describe("RoleTabBar backdrop — one decorative material layer", () => {
  test("web renders the solid dock and five tabs without the native transparency API", async () => {
    const mode = jest.replaceProperty(Platform, "OS", "web");
    const key = "isReduceTransparencyEnabled";
    const previous = Object.getOwnPropertyDescriptor(AccessibilityInfo, key);
    Object.defineProperty(AccessibilityInfo, key, { configurable: true, value: undefined });
    try {
      const routes = ROLE_TABS.STUDENT.map(({ name }) => ({ key: name, name }));
      const bar = await render(
        <SafeAreaProvider>
          <RoleTabBar state={{ index: 0, routes }} navigateToTab={jest.fn()} role="STUDENT" />
        </SafeAreaProvider>,
      );
      expect(bar.getByTestId("tab-bar-backdrop-solid", { hidden: true })).toBeTruthy();
      expect(bar.getAllByRole("tab")).toHaveLength(5);
      // Browser RTL: slot 0 is physically on the right. The inline
      // browser anchor must come from that rect, not the RN locale.
      await fireEvent(bar.getAllByRole("tab")[0]!, "layout", {
        nativeEvent: { layout: { x: 312, y: 0, width: 78, height: 54 } },
      });
      const dot = bar.getByTestId("tab-indicator-dot", { hidden: true });
      expect(JSON.stringify(dot.props.style)).toContain('"left":348');
      expect(JSON.stringify(dot.props.style)).not.toContain('"start"');
      await bar.unmount();
    } finally {
      if (previous) Object.defineProperty(AccessibilityInfo, key, previous);
      else Reflect.deleteProperty(AccessibilityInfo, key);
      mode.restore();
    }
  });

  test("renders exactly one backdrop (blur under jest) behind five tabs", async () => {
    const routes = ROLE_TABS.STUDENT.map((t) => ({
      key: `student-${t.name}`,
      name: t.name,
    }));
    const bar = await render(
      <SafeAreaProvider>
        <RoleTabBar
          state={{ index: 0, routes }}
          navigateToTab={jest.fn()}
          insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
          role="STUDENT"
        />
      </SafeAreaProvider>,
    );
    // jest-expo runs the iOS preset and the setup mock reports the glass
    // API unavailable → the blur backdrop. The night the mock flips, this
    // assert flips with it — the invariant is ONE backdrop, decorative.
    // the backdrop is accessibility-hidden by design — queries opt in
    const blur = bar.queryAllByTestId("tab-bar-backdrop-blur", { hidden: true });
    const glass = bar.queryAllByTestId("tab-bar-backdrop-glass", { hidden: true });
    const solid = bar.queryAllByTestId("tab-bar-backdrop-solid", { hidden: true });
    expect(blur.length + glass.length + solid.length).toBe(1);
    expect(bar.getAllByRole("tab")).toHaveLength(5);
    const backdrop = (blur[0] ?? glass[0] ?? solid[0]) as unknown as {
      props: Record<string, unknown>;
    };
    expect(backdrop.props.pointerEvents).toBe("none");
    expect(backdrop.props.accessibilityElementsHidden).toBe(true);
    await bar.unmount();
  });
});
