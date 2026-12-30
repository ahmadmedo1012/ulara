/** A provider admin reaches a run's sessions and takes a roll call. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { BackHandler } from "react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { adminApi } from "@/api/admin";
import { teacherApi } from "@/api/teacher";
import { institutionalApi } from "@/api/institutional";
import CourseRuns from "../../app/admin/runs";
import AdminCourses from "../../app/admin/courses";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

beforeEach(() => { MOCK_ROUTER_PARAMS.courseId = "c1"; });
afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
});

it("lists the runs, then the run's sessions, then the roll call", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: "منى", runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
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
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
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
    await fireEvent.changeText(ui.getByLabelText("من"), "٠٩:٠٠");
    await fireEvent.changeText(ui.getByLabelText("إلى"), "۱۱:00");
    ui.getByText(/بصيغة YYYY-MM-DD والوقت/);
    await fireEvent.changeText(ui.getByLabelText("التاريخ"), "٢٠٩٩-٠٣-١٠");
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

it("Android Back returns from a run's sessions to the runs", async () => {
  const listeners = new Set<Parameters<typeof BackHandler.addEventListener>[1]>();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, fn) => {
    listeners.add(fn);
    return { remove: () => void listeners.delete(fn) };
  });
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
  ]);
  jest.spyOn(adminApi, "users").mockResolvedValue({ data: [] } as never);
  jest.spyOn(institutionalApi, "listFacilities").mockResolvedValue({ data: [] } as never);
  jest.spyOn(teacherApi, "runSessions").mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "جلسات دفعة دورة مارس" }));
    await ui.findByText("لا توجد جلسات");
    let handled: boolean | null | undefined;
    await act(async () => { handled = [...listeners].at(-1)?.({} as never); });
    expect(handled).toBe(true);
    await ui.findByRole("button", { name: "جلسات دفعة دورة مارس" });
    expect(listeners.size).toBe(0);
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("saves only what changed on a run", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "DRAFT", startsAt: "2099-03-01T08:30:00.000Z", endsAt: null, deliveryMode: null, priceMillimes: 1500 },
  ]);
  const update = jest.spyOn(adminApi, "updateRun").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "تعديل دفعة دورة مارس" }));
    const save = () => ui.getByRole("button", { name: "حفظ الدفعة" });
    expect(save().props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(ui.getByLabelText("تاريخ النهاية"), "2099-02-01");
    ui.getByText("تاريخ النهاية يسبق تاريخ البداية");
    await fireEvent.changeText(ui.getByLabelText("تاريخ النهاية"), "٢٠٩٩-٠٣-٢٠");
    await fireEvent.changeText(ui.getByLabelText("السعر"), "٢٫٢٥");
    await fireEvent.changeText(ui.getByLabelText("السعة"), "0");
    ui.getByText("السعة عدد صحيح من 1 إلى 10000");
    await fireEvent.changeText(ui.getByLabelText("السعة"), "٢٥");
    await fireEvent.press(save());
    await waitFor(() => expect(update).toHaveBeenCalledWith("off1", {
      endsAt: new Date(2099, 2, 20, 23, 59, 59).toISOString(),
      priceMillimes: 2250,
      capacity: 25,
    }));
    await ui.findByRole("button", { name: "تعديل دفعة دورة مارس" });
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("adds a trainee, offers a password link for a new account, and adds a trainer", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
  ]);
  const trainee = jest.spyOn(adminApi, "addTrainee").mockResolvedValue({ userId: "u1", created: true });
  const trainer = jest.spyOn(adminApi, "addTrainer").mockResolvedValue({ userId: "u2" });
  const link = jest.spyOn(adminApi, "passwordLink").mockResolvedValue({ url: "https://example.test/set" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  const fill = async () => {
    await fireEvent.changeText(ui.getByLabelText("الاسم"), " سلمى ");
    await fireEvent.changeText(ui.getByLabelText("اللقب"), "علي");
    await fireEvent.changeText(ui.getByLabelText("البريد الإلكتروني"), "s@example.test");
  };
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "إضافة متدرّب إلى دفعة دورة مارس" }));
    await fill();
    await fireEvent.press(ui.getByRole("button", { name: "إضافة" }));
    await waitFor(() => expect(trainee).toHaveBeenCalledWith("off1", { firstName: "سلمى", lastName: "علي", email: "s@example.test" }));
    await fireEvent.press(await ui.findByRole("button", { name: "رابط تعيين كلمة المرور" }));
    await ui.findByText("https://example.test/set");
    expect(link).toHaveBeenCalledWith("u1");

    await fireEvent.press(ui.getByRole("button", { name: "رجوع إلى الدفعات" }));
    await fireEvent.press(await ui.findByRole("button", { name: "مدرّب جديد" }));
    await fill();
    expect(ui.getByRole("button", { name: "إضافة" }).props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(ui.getByLabelText("التخصّص"), "إسعاف");
    await fireEvent.press(ui.getByRole("button", { name: "إضافة" }));
    await waitFor(() => expect(trainer).toHaveBeenCalledWith({ firstName: "سلمى", lastName: "علي", email: "s@example.test", specialty: "إسعاف" }));
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("sets the completion rule, issues to the eligible and revokes with a reason", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 2, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
  ]);
  jest.spyOn(adminApi, "runCompletion").mockResolvedValue({
    minAttendancePct: 75, sessionCount: 4, blocker: null, licence: "VERIFIED",
    students: [
      { studentId: "s1", name: "آمنة", attendancePct: 100, eligible: true, certificate: null },
      { studentId: "s2", name: "سالم", attendancePct: 90, eligible: true, certificate: { id: "cert1", studentId: "s2", code: "ABCD1234", issuedAt: "2026-12-01T00:00:00.000Z" } },
    ],
  });
  const rule = jest.spyOn(adminApi, "setCompletionRule").mockResolvedValue({});
  const issue = jest.spyOn(adminApi, "issueCertificates").mockResolvedValue({});
  const revoke = jest.spyOn(adminApi, "revokeCertificate").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "شهادات دفعة دورة مارس" }));
    await ui.findByText(/^الشهادة \u2066ABCD-1234\u2069$/);
    // A live certificate fixes the rule.
    expect(ui.queryByRole("button", { name: "حفظ الشرط" })).toBeNull();
    await fireEvent.press(ui.getByRole("button", { name: "إصدار الشهادات للمستوفين (1)" }));
    await waitFor(() => expect(issue).toHaveBeenCalledWith("off1", ["s1"]));
    await fireEvent.press(ui.getByRole("button", { name: "إلغاء شهادة سالم" }));
    const confirm = () => ui.getByRole("button", { name: "تأكيد إلغاء الشهادة" });
    expect(confirm().props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(ui.getByLabelText("سبب الإلغاء"), " خطأ في الاسم ");
    await fireEvent.press(confirm());
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("off1", "cert1", "خطأ في الاسم"));
    expect(rule).not.toHaveBeenCalled();
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("a revoke queued offline keeps the reason it was confirmed with", async () => {
  const cert = (id: string) => ({ id, studentId: id, code: "ABCD1234", issuedAt: "2026-12-01T00:00:00.000Z" });
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "T", capacity: 20, enrolled: 2, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
  ]);
  jest.spyOn(adminApi, "runCompletion").mockResolvedValue({
    minAttendancePct: 75, sessionCount: 4, blocker: null, licence: "VERIFIED",
    students: [
      { studentId: "s1", name: "A", attendancePct: 100, eligible: true, certificate: cert("c1") },
      { studentId: "s2", name: "B", attendancePct: 90, eligible: true, certificate: cert("c2") },
    ],
  });
  const revoke = jest.spyOn(adminApi, "revokeCertificate").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.mount();
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>);
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "شهادات دفعة T" }));
    await fireEvent.press(await ui.findByRole("button", { name: "إلغاء شهادة A" }));
    await fireEvent.changeText(ui.getByLabelText("سبب الإلغاء"), "reason for A");
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(ui.getByRole("button", { name: "تأكيد إلغاء الشهادة" }));
    await fireEvent.press(ui.getByRole("button", { name: "إلغاء شهادة B" }));
    await fireEvent.changeText(ui.getByLabelText("سبب الإلغاء"), "reason for B");
    await act(async () => onlineManager.setOnline(true));
    await waitFor(() => expect(revoke).toHaveBeenCalled());
    expect(revoke.mock.calls).toEqual([["off1", "c1", "reason for A"]]);
  } finally {
    await ui.unmount();
    client.unmount();
    onlineManager.setOnline(true);
    client.clear();
  }
});

it("sends a queued offline edit as it was pressed, not as the form reads later", async () => {
  jest.spyOn(adminApi, "courseRuns").mockResolvedValue([
    { id: "off1", term: "دورة مارس", capacity: 20, enrolled: 3, teacher: null, runStatus: "OPEN", startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null },
  ]);
  const update = jest.spyOn(adminApi, "updateRun").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><CourseRuns /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "تعديل دفعة دورة مارس" }));
    await fireEvent.changeText(ui.getByLabelText("السعة"), "25");
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(ui.getByRole("button", { name: "حفظ الدفعة" }));
    await fireEvent.changeText(ui.getByLabelText("السعة"), "90");
    expect(update).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    await waitFor(() => expect(update).toHaveBeenCalledWith("off1", { capacity: 25 }));
  } finally {
    await ui.unmount();
    client.clear();
  }
});
