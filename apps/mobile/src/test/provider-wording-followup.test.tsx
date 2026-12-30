/** A provider's roster and enrolment sheet speak of trainees and runs, and nothing names either kind before the profile answers. */
import { fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { institutionalApi } from "@/api/institutional";
import { teacherApi } from "@/api/teacher";
import { pendingTabs } from "@/components/shell/useRoleTabs";
import { OfferingPicker, OfferingRoster } from "@/features/teacher/components";
import Dashboard from "../../app/admin/(tabs)/dashboard";
import Students from "../../app/admin/(tabs)/students";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));
afterEach(() => jest.restoreAllMocks());

const profile = (kind: string) =>
  jest.spyOn(institutionalApi, "getMyInstitutionProfile").mockResolvedValue({ institution: { kind: { code: kind } } } as never);

async function mount(screen: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>);
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

it("provider roster and picker use trainee and run wording", async () => {
  profile("PRIVATE_TRAINING_PROVIDER");
  jest.spyOn(teacherApi, "students").mockResolvedValue([{ studentId: "s1", name: "سالم", universityId: "T-1" }] as never);
  const { ui, close } = await mount(
    <>
      <OfferingPicker offerings={[]} value="" onChange={() => {}} />
      <OfferingRoster offeringId="o1" />
    </>,
  );
  try {
    expect(await ui.findByPlaceholderText("ابحث باسم المتدرّب أو رقم القيد…")).toBeTruthy();
    expect(ui.getByText(/متدرّب واحد/)).toBeTruthy();
    expect(ui.getByText("الدورة")).toBeTruthy();
    expect(ui.getByText("— لا توجد دورات —")).toBeTruthy();
    expect(ui.queryByText(/طالب|المقرّر/)).toBeNull();
  } finally {
    await close();
  }
});

it("provider enrolment sheet speaks of runs", async () => {
  profile("PRIVATE_TRAINING_PROVIDER");
  jest.spyOn(adminApi, "users").mockResolvedValue({
    data: [{ id: "s1", firstName: "سالم", lastName: "علي", email: "s@example.test", isActive: true }],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  } as never);
  jest.spyOn(adminApi, "enrollments").mockResolvedValue([] as never);
  jest.spyOn(adminApi, "enrollmentOfferings").mockResolvedValue([] as never);
  const { ui, close } = await mount(<Students />);
  try {
    expect(await ui.findByText("إدارة المتدرّبين")).toBeTruthy();
    await fireEvent.press(await ui.findByRole("button", { name: "بيانات وتسجيلات سالم علي" }));
    expect(await ui.findByText("تسجيل في دورة جديدة")).toBeTruthy();
    expect(await ui.findByText("لا توجد دورات متاحة للتسجيل.")).toBeTruthy();
    expect(ui.queryByText(/مقرّر/)).toBeNull();
  } finally {
    await close();
  }
});

it("before the profile answers: no faculties tab or university wording", async () => {
  jest.spyOn(institutionalApi, "getMyInstitutionProfile").mockReturnValue(new Promise(() => {}));
  jest.spyOn(adminApi, "stats").mockResolvedValue({ totalStudents: 4, totalTeachers: 2, totalCourses: 3, totalOfferings: 5, totalFaculties: 1, totalDepartments: 1 });
  jest.spyOn(adminApi, "papers").mockResolvedValue({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } } as never);
  expect(pendingTabs("ADMIN").map((t) => t.name)).not.toContain("faculties");
  expect(pendingTabs("ADMIN").map((t) => t.label).join()).not.toMatch(/الطلاب|المتدرّب/);
  const { ui, close } = await mount(<Dashboard />);
  try {
    expect(await ui.findByText("مساحة العمل المؤسسية")).toBeTruthy();
    expect(ui.queryByText(/الطلاب|المقرّرات|الكلّيات والأقسام|سجلّ البحوث|المتدرّب/)).toBeNull();
  } finally {
    await close();
  }
});
