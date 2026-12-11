import { render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import StudentDashboard from "../../app/student/(tabs)/dashboard";
import { studentApi, type StudentDashboard as DashboardData } from "@/api/student";

jest.mock("@/api/student", () => ({
  studentApi: { dashboard: jest.fn(), resume: jest.fn(async () => null), gaps: jest.fn(async () => []) },
}));

const completeDashboard: DashboardData = {
  profile: {},
  kpi: { courseCount: 0, attendancePct: null, pendingAssignmentsCount: 0, totalXp: 0 },
  term: null,
  agenda: { classes: [], assignments: [], exams: [], live: [] },
};

async function renderDashboard(data: DashboardData) {
  jest.mocked(studentApi.dashboard).mockResolvedValue(data);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider>
        <StudentDashboard />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

it("shows an agenda-specific retry rather than asserting an incomplete agenda is empty", async () => {
  const { exams: _exams, ...incompleteAgenda } = completeDashboard.agenda;
  const tree = await renderDashboard({ ...completeDashboard, agenda: incompleteAgenda } as DashboardData);
  await waitFor(() => expect(tree.getByText(/تعذّر عرض الأجندة كاملة/)).toBeTruthy());
  expect(tree.getByText("إعادة المحاولة")).toBeTruthy();
  expect(tree.getByText("أرقامك هذا الفصل")).toBeTruthy();
  expect(tree.queryByText(/لا تكليفات ولا اختبارات/)).toBeNull();
});

it("still shows the empty note for a complete empty agenda", async () => {
  const tree = await renderDashboard(completeDashboard);
  await waitFor(() => expect(tree.getByText(/لا تكليفات ولا اختبارات/)).toBeTruthy());
  expect(tree.queryByText(/تعذّر عرض الأجندة كاملة/)).toBeNull();
});
