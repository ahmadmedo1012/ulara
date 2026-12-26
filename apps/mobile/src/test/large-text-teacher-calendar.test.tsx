/** Font 2.0 captures (run 51891199413): broken quick-action labels, a label
 *  spilling over the attendance ring, weekday heads running together. */
import { render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import TeacherDashboard from "../../app/teacher/(tabs)/dashboard";
import CalendarScreen from "../../app/student/calendar";
import { teacherApi } from "@/api/teacher";
import { studentApi } from "@/api/student";

jest.mock("@/api/teacher", () => ({
  teacherApi: { dashboard: jest.fn(), offerings: jest.fn(async () => []) },
}));
jest.mock("@/api/student", () => ({ studentApi: { calendar: jest.fn() } }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));
const dims = require("react-native/Libraries/Utilities/useWindowDimensions").default as jest.Mock;
const setWindow = (width: number, fontScale: number) =>
  dims.mockReturnValue({ width, height: 800, scale: 3, fontScale });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(teacherApi.dashboard).mockResolvedValue(
    { kpi: { studentCount: 31, attendancePct: 84, avgGradePct: null, needsReview: 1 } } as never,
  );
  jest.mocked(studentApi.calendar).mockResolvedValue({ schedule: [], assignments: [], exams: [], live: [] } as never);
});

async function mount(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider>{node}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

it.each([
  { fontScale: 1, wrap: "nowrap", hero: "row" },
  { fontScale: 2, wrap: "wrap", hero: "column" },
])("teacher home restacks at font scale $fontScale", async ({ fontScale, wrap, hero }) => {
  setWindow(393, fontScale);
  const tree = await mount(<TeacherDashboard />);
  await waitFor(() => expect(tree.getByTestId("teacher-hero")).toBeTruthy());
  expect(StyleSheet.flatten(tree.getByTestId("teacher-hero").props.style).flexDirection).toBe(hero);
  expect(StyleSheet.flatten(tree.getByTestId("teacher-quick-actions").props.style).flexWrap).toBe(wrap);
  await tree.unmount();
});

it.each([
  { width: 393, fontScale: 1, shown: "الأربعاء", hidden: "ر" },
  { width: 320, fontScale: 2, shown: "ر", hidden: "الأربعاء" },
  { width: 360, fontScale: 2, shown: "ر", hidden: "الأربعاء" },
])("calendar heads at $width dp, font scale $fontScale", async ({ width, fontScale, shown, hidden }) => {
  setWindow(width, fontScale);
  const tree = await mount(<CalendarScreen />);
  await waitFor(() => expect(tree.getByText(shown)).toBeTruthy());
  expect(tree.queryByText(hidden)).toBeNull();
  await tree.unmount();
});
