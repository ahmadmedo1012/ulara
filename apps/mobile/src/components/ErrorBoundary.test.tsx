import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { ds, touchFloor } from "@/design/tokens";
import { setThemePreference } from "@/design/theme";
import { reportClientError } from "@/lib/telemetry";
import { ErrorBoundary } from "./ErrorBoundary";

jest.mock("@/lib/telemetry", () => ({
  crumb: jest.fn(),
  getTelemetryRoute: jest.fn(() => "/example"),
  reportClientError: jest.fn(),
}));

const failure = new Error("test render failure");
let broken: boolean;
function RecoverableScreen() {
  if (broken) throw failure;
  return <Text>الصفحة جاهزة</Text>;
}

beforeEach(() => {
  broken = true;
  jest.mocked(reportClientError).mockClear();
  const logError = console.error;
  jest.spyOn(console, "error").mockImplementation((message, ...rest) => {
    if (message === failure || (message === "Caught error:" && rest[0] === failure)) return;
    logError(message, ...rest);
  });
});

afterEach(() => {
  setThemePreference("system");
  jest.restoreAllMocks();
});

it.each(["light", "dark"] as const)("renders the %s recovery path outside the provider and can retry", async (mode) => {
  setThemePreference(mode);
  await render(<ErrorBoundary scope="test"><RecoverableScreen /></ErrorBoundary>);
  const heading = screen.getByRole("header", { name: "تعذّر عرض هذه الصفحة" });
  expect(StyleSheet.flatten(heading.props.style).color).toBe(ds[mode].text);
  expect(reportClientError).toHaveBeenCalledWith(expect.objectContaining({ kind: "render", route: "/example" }));
  const retry = screen.getByRole("button", { name: "إعادة المحاولة" });
  expect(StyleSheet.flatten(retry.props.style).minHeight).toBe(touchFloor);
  broken = false;
  await fireEvent.press(retry);
  expect(screen.getByText("الصفحة جاهزة")).toBeTruthy();
  expect(screen.queryByRole("header")).toBeNull();
});
