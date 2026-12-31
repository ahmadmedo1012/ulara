/**
 * The tablet rail: the width class decides the chrome, the rail carries the
 * same five destinations as the bar, and every rail target clears 48 dp.
 */
import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { touchFloor } from "@/design/tokens";
import { EXPANDED_MIN_WIDTH, MEDIUM_MIN_WIDTH, layoutClassFor } from "@/design/layout";
import { ROLE_TABS } from "./roleTabs";
import { RAIL_WIDTH, RoleSideRail, railPosition, shellFor } from "./SideRail";

jest.mock("@/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 3 }),
}));

describe("shellFor / railPosition (the breakpoint decision)", () => {
  test("phones and medium windows keep the bottom bar; only expanded gets the rail", () => {
    expect(shellFor(layoutClassFor(360))).toBe("bar");
    expect(shellFor(layoutClassFor(MEDIUM_MIN_WIDTH))).toBe("bar");
    expect(shellFor(layoutClassFor(EXPANDED_MIN_WIDTH - 1))).toBe("bar");
    expect(shellFor(layoutClassFor(EXPANDED_MIN_WIDTH))).toBe("rail");
    expect(shellFor(layoutClassFor(1024))).toBe("rail");
  });

  test("the first unmeasured frame is never a rail", () => {
    expect(shellFor(layoutClassFor(0))).toBe("bar");
    expect(shellFor(layoutClassFor(Number.NaN))).toBe("bar");
  });

  test("bar sits at the bottom; the rail sits on the start edge (right in RTL)", () => {
    expect(railPosition("bar", true)).toBe("bottom");
    expect(railPosition("rail", true)).toBe("right");
    expect(railPosition("rail", false)).toBe("left");
  });
});

describe("rail safe area", () => {
  test("clears the status bar, and a side cutout, instead of drawing under them", async () => {
    const routes = ROLE_TABS.STUDENT.map((t) => ({ key: t.name, name: t.name }));
    const view = await render(
      <RoleSideRail state={{ index: 0, routes }} navigateToTab={jest.fn()} role="STUDENT" insets={{ top: 24, left: 30 }} />,
    );
    const style = StyleSheet.flatten(view.getByTestId("role-side-rail").props.style);
    expect(style.paddingTop).toBe(40);
    expect(style.width).toBe(RAIL_WIDTH + 30);
    expect(style.paddingStart).toBe(30);
  });
});

describe("RoleSideRail", () => {
  const role = "STUDENT" as const;
  const routes = ROLE_TABS[role].map((t) => ({ key: `s-${t.name}`, name: t.name }));
  const mount = async (index: number, hidden = false) => {
    const navigateToTab = jest.fn();
    const view = await render(
      <SafeAreaProvider>
        <RoleSideRail state={{ index, routes }} navigateToTab={navigateToTab} role={role} hidden={hidden} />
      </SafeAreaProvider>,
    );
    return { view, navigateToTab };
  };

  test("renders one tablist with the same labels as the bar and selects the active tab", async () => {
    const { view } = await mount(1);
    expect(view.getAllByRole("tab")).toHaveLength(ROLE_TABS[role].length);
    for (const t of ROLE_TABS[role]) expect(view.getByLabelText(t.label)).toBeTruthy();
    const selected = view.getAllByRole("tab").filter((n) => n.props.accessibilityState?.selected);
    expect(selected).toHaveLength(1);
    // every rail target clears the 48 dp floor and fills the rail minus its gutter
    for (const tab of view.getAllByRole("tab")) {
      const style = StyleSheet.flatten(
        typeof tab.props.style === "function" ? tab.props.style({ pressed: false }) : tab.props.style,
      );
      expect(style.minHeight).toBeGreaterThanOrEqual(touchFloor);
      expect(style.width).toBe(RAIL_WIDTH - 16);
    }
  });

  test("pressing another tab navigates; pressing the active one is a no-op", async () => {
    const { view, navigateToTab } = await mount(0);
    fireEvent.press(view.getByLabelText(ROLE_TABS[role][2].label));
    expect(navigateToTab).toHaveBeenCalledWith(routes[2].key);
    navigateToTab.mockClear();
    fireEvent.press(view.getByLabelText(ROLE_TABS[role][0].label));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  test("immersive hide renders nothing", async () => {
    const { view } = await mount(0, true);
    expect(view.queryByTestId("role-side-rail")).toBeNull();
  });
});

describe("every role layout wires the rail through the shared decision", () => {
  test.each(["student", "teacher", "admin", "owner", "quality"])("%s (tabs) layout", (role) => {
    const src = readFileSync(join(__dirname, "..", "..", "..", "app", role, "(tabs)", "_layout.tsx"), "utf8");
    expect(src).toContain("RoleSideRail");
    expect(src).toContain("RoleTabBar"); // phones keep the bar
    expect(src).toContain("railPosition(shell");
    expect(src).toContain("shellFor(useLayoutClass())");
  });
});
