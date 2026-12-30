/** A provider admin reaches a run's sessions and takes a roll call. */
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { teacherApi } from "@/api/teacher";
import { institutionalApi } from "@/api/institutional";
import CourseRuns from "../../app/admin/runs";
import AdminCourses from "../../app/admin/courses";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

beforeEach(() => { MOCK_ROUTER_PARAMS.courseId = "c1"; });
afterEach(() => jest.restoreAllMocks());

it("lists the runs, then the run's sessions, then the roll call", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: "منى", runStatus: "OPEN" },
  ]);
  const past = new Date(Date.now() - 60_000).toISOString();
  const sessions = jest.spyOn(teacherApi, "runSessions").mockResolvedValue([
    { id: "ses1", startsAt: past, endsAt: past, room: null, link: null, topic: null, cancelledAt: null, trainer: null, facility: null },
  ]);
  const roll = jest.spyOn(teacherApi, "sessionRoll").mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await ui.findByText("مفتوحة · منى · 3 من 20");
    await fireEvent.press(ui.getByRole("button", { name: "جلسات دفعة دورة مارس" }));
    await waitFor(() => expect(sessions).toHaveBeenCalledWith("off1"));
    await fireEvent.press(await ui.findByRole("button", { name: /^حضور جلسة/ }));
    await waitFor(() => expect(roll).toHaveBeenCalledWith("off1", "ses1"));
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it.each([[true, 1], [false, 0]])("offers runs on a course only to a provider (%s)", async (departmentOptional, count) => {
  jest.spyOn(adminApi, "faculties").mockResolvedValue([] as never);
  jest.spyOn(adminApi, "courses").mockResolvedValue({
    data: [{ id: "c1", name: "الإسعاف", code: "FA1" }],
    meta: { total: 1, departmentOptional },
  } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><AdminCourses /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await ui.findByText("الإسعاف");
    expect(ui.queryAllByRole("button", { name: "دفعات الإسعاف" })).toHaveLength(count);
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("schedules a session with the typed local times and cancels one after confirming", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "OPEN" },
  ]);
  jest.spyOn(adminApi, "users").mockResolvedValue({ data: [] } as never);
  jest.spyOn(institutionalApi, "listFacilities").mockResolvedValue({ data: [] } as never);
  const at = "2099-03-09T09:00:00.000Z";
  jest.spyOn(teacherApi, "runSessions").mockResolvedValue([
    { id: "ses1", startsAt: at, endsAt: at, room: null, link: null, topic: null, cancelledAt: null, trainer: null, facility: null },
  ]);
  const create = jest.spyOn(adminApi, "createSession").mockResolvedValue({ id: "ses2" });
  const cancel = jest.spyOn(adminApi, "cancelSession").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "جلسات دفعة دورة مارس" }));
    await fireEvent.press(await ui.findByRole("button", { name: /^إلغاء جلسة/ }));
    expect(cancel).not.toHaveBeenCalled();
    await fireEvent.press(await ui.findByRole("button", { name: "تأكيد الإلغاء" }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith("off1", "ses1"));

    await fireEvent.changeText(ui.getByLabelText("التاريخ"), "2099-02-30");
    await fireEvent.changeText(ui.getByLabelText("من"), "09:00");
    await fireEvent.changeText(ui.getByLabelText("إلى"), "11:00");
    ui.getByText(/بصيغة YYYY-MM-DD والوقت/);
    await fireEvent.changeText(ui.getByLabelText("التاريخ"), "2099-03-10");
    await fireEvent.press(ui.getByRole("button", { name: "إضافة الجلسة" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith("off1", {
      startsAt: new Date(2099, 2, 10, 9, 0).toISOString(),
      endsAt: new Date(2099, 2, 10, 11, 0).toISOString(),
    }));
  } finally {
    await ui.unmount();
    client.clear();
  }
});
