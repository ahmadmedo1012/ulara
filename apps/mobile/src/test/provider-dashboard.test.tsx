/** A training provider's dashboard and reports speak of runs and trainees, not a university. */
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { institutionalApi } from "@/api/institutional";
import Dashboard from "../../app/admin/(tabs)/dashboard";
import Reports from "../../app/admin/(tabs)/reports";
import RunReport from "../../app/admin/run-report";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));
afterEach(() => jest.restoreAllMocks());

async function mount(kind: string, screen: React.ReactElement) {
  jest.spyOn(institutionalApi, "getMyInstitutionProfile").mockResolvedValue({ institution: { kind: { code: kind } } } as never);
  jest.spyOn(adminApi, "stats").mockResolvedValue({ totalStudents: 4, totalTeachers: 2, totalCourses: 3, totalOfferings: 5, totalFaculties: 0, totalDepartments: 0 });
  jest.spyOn(adminApi, "papers").mockResolvedValue({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } } as never);
  jest.spyOn(adminApi, "reports").mockResolvedValue({ headline: {}, paperTrend: [], topCourses: [{ code: "C1", name: "N", enrollments: 1, lectures: 0 }] } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>);
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

it("provider dashboard: runs and trainees, licences, no faculties or research", async () => {
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", <Dashboard />);
  try {
    expect(await ui.findByText("الدفعات")).toBeTruthy();
    expect(await ui.findByText("المتدرّبون")).toBeTruthy();
    expect(ui.getByRole("button", { name: "التراخيص" })).toBeTruthy();
    expect(ui.queryByText("الكلّيات والأقسام")).toBeNull();
    expect(ui.queryByText("سجلّ البحوث")).toBeNull();
  } finally {
    await close();
  }
});

it("university dashboard is unchanged", async () => {
  const { ui, close } = await mount("PUBLIC_UNIVERSITY", <Dashboard />);
  try {
    expect(await ui.findByText("الكلّيات والأقسام")).toBeTruthy();
    expect(ui.getByText("سجلّ البحوث")).toBeTruthy();
    expect(ui.queryByRole("button", { name: "التراخيص" })).toBeNull();
  } finally {
    await close();
  }
});

it("provider reports leave out the research trend", async () => {
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", <Reports />);
  try {
    expect(await ui.findByText("أكثر الدورات تسجيلاً")).toBeTruthy();
    expect(ui.queryByText("حركة البحوث العلمية")).toBeNull();
  } finally {
    await close();
  }
});

it("run report: shows each run's attendance and opens its course", async () => {
  jest.spyOn(adminApi, "runReport").mockResolvedValue({
    data: [
      { id: "o1", term: "R1", capacity: 20, startsAt: null, endsAt: null, runStatus: "OPEN", course: { id: "c1", code: "C1", name: "السلامة" }, teacher: null,
        enrolled: 3, sessions: 3, rollsTaken: 2, attendance: { present: 2, late: 1, absent: 1, excused: 1, unmarked: 1, ratePct: 50 } },
      { id: "o2", term: "R2", capacity: 10, startsAt: null, endsAt: null, runStatus: null, course: { id: "c2", code: "C2", name: "الحاسوب" }, teacher: null,
        enrolled: 0, sessions: 0, rollsTaken: 0, attendance: { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0, ratePct: null } },
    ],
    meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
  } as never);
  const push = jest.spyOn(router, "push").mockImplementation(() => {});
  const { ui, close } = await mount("PRIVATE_TRAINING_PROVIDER", <RunReport />);
  try {
    expect(await ui.findByText(/^حضور الجلسات المجدولة 50%/)).toBeTruthy();
    expect(ui.getByText("لا توجد نسبة حضور بعد")).toBeTruthy();
    await fireEvent.press(ui.getByRole("button", { name: "دفعة R1 من السلامة" }));
    expect(push).toHaveBeenCalledWith({ pathname: "/admin/runs", params: { courseId: "c1", name: "السلامة" } });
  } finally {
    await close();
  }
});
