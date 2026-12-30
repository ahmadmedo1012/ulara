import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RoleTabBar } from "./TabBar";
import { ROLE_TABS } from "./roleTabs";
import { providerTabs } from "./useRoleTabs";

jest.mock("@/hooks/useNotifications", () => ({ useUnreadCount: () => ({ data: 0 }) }));

it("gives a training centre its own words and no faculties tab", () => {
  expect(providerTabs("ADMIN").map((t) => [t.name, t.label])).toEqual([
    ["dashboard", "اللوحة"],
    ["students", "المتدرّبون"],
    ["teachers", "المدرّبون"],
    ["reports", "التقارير"],
  ]);
  expect(providerTabs("TEACHER").find((t) => t.name === "students")?.label).toBe("المتدرّبون");
  expect(providerTabs("STUDENT").find((t) => t.name === "courses")?.label).toBe("دوراتي");
  expect(providerTabs("OWNER")).toEqual(ROLE_TABS.OWNER);
});

it("renders only the given tabs, even though the navigator still holds the hidden route", async () => {
  const routes = ROLE_TABS.ADMIN.map(({ name }) => ({ key: name, name }));
  const bar = await render(
    <SafeAreaProvider>
      <RoleTabBar state={{ index: 0, routes }} navigateToTab={jest.fn()} role="ADMIN" tabs={providerTabs("ADMIN")} />
    </SafeAreaProvider>,
  );
  expect(bar.getAllByRole("tab")).toHaveLength(4);
  expect(bar.queryByText("الكلّيات")).toBeNull();
});
