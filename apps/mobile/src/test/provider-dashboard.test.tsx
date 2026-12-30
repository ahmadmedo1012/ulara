/** A training provider's dashboard and reports speak of runs and trainees, not a university. */
import { render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { institutionalApi } from "@/api/institutional";
import Dashboard from "../../app/admin/(tabs)/dashboard";
import Reports from "../../app/admin/(tabs)/reports";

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
