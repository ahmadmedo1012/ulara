import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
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

const cachedDashboard: DashboardData = {
  ...completeDashboard,
  agenda: {
    ...completeDashboard.agenda,
    assignments: [{ id: "a", offeringId: "o", title: "واجب تجريبي محفوظ", dueAt: null }],
  },
};
const cachedGaps = [{ conceptId: "k", conceptName: "مهارة تجريبية محفوظة", courseId: "c", courseName: "علوم", level: 0.4 }];
const offline = "أنت غير متصل بالإنترنت";
const gapsEmpty = /لا فجوات مكتشفة بعد/;
const agendaEmpty = /لا تكليفات ولا اختبارات/;
const allSectionsMissing = "لا توجد بيانات محفوظة لأرقامك وأجندتك والفجوات ذات الأولوية.";
const offlineMessage = (detail: string) => `${detail} ستُحمّل عند عودة الاتصال.`;
const offlineLabel = (detail: string) => `${offline}. ${offlineMessage(detail)}`;

beforeEach(() => jest.clearAllMocks());
afterEach(() => onlineManager.setOnline(true));

async function renderDashboard(data: DashboardData, cache?: { dashboard?: DashboardData; gaps?: typeof cachedGaps }) {
  jest.mocked(studentApi.dashboard).mockResolvedValue(data);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (cache?.dashboard) client.setQueryData(["me", "dashboard", null], cache.dashboard);
  if (cache?.gaps) client.setQueryData(["me", "gaps", null], cache.gaps);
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

it("shows one honest offline state with no cold requests, then reconnects into confirmed emptiness", async () => {
  onlineManager.setOnline(false);
  const tree = await renderDashboard(completeDashboard);
  try {
    expect(tree.queryByText(gapsEmpty)).toBeNull();
    expect(tree.queryByText(/تعذّر عرض الأجندة كاملة/)).toBeNull();
    expect(tree.queryByText(agendaEmpty)).toBeNull();
    expect(tree.getAllByText(offline, { includeHiddenElements: true })).toHaveLength(1);
    expect(tree.getByText(offlineMessage(allSectionsMissing), { includeHiddenElements: true })).toBeTruthy();
    const announcement = tree.getByRole("alert", { name: offlineLabel(allSectionsMissing) });
    expect(tree.getAllByRole("alert")).toHaveLength(1);
    expect(tree.queryByText(offline)).toBeNull();
    expect(announcement).toHaveProp("accessibilityLiveRegion", "polite");
    expect(tree.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
    await fireEvent.press(tree.getByRole("button", { name: "افتح الجدول الأسبوعي" }));
    expect(router.push).toHaveBeenCalledWith("/student/schedule");
    await fireEvent.press(tree.getByRole("button", { name: "المصفوفة الكاملة" }));
    expect(router.push).toHaveBeenCalledWith("/student/matrix");
    expect(studentApi.dashboard).not.toHaveBeenCalled();
    expect(studentApi.gaps).not.toHaveBeenCalled();
    expect(studentApi.resume).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    expect(await tree.findByText(gapsEmpty)).toBeTruthy();
    expect(await tree.findByText(agendaEmpty)).toBeTruthy();
    expect(tree.queryByText(offline, { includeHiddenElements: true })).toBeNull();
    for (const request of [studentApi.dashboard, studentApi.gaps, studentApi.resume]) {
      expect(request).toHaveBeenCalledTimes(1);
    }
  } finally { await tree.unmount(); }
});

it.each([
  { cache: { dashboard: cachedDashboard }, shown: "واجب تجريبي محفوظ", missing: "لا توجد بيانات محفوظة للفجوات ذات الأولوية.", mustNotShow: gapsEmpty },
  { cache: { gaps: cachedGaps }, shown: "مهارة تجريبية محفوظة", missing: "لا توجد بيانات محفوظة لأرقامك وأجندتك.", mustNotShow: /تعذّر عرض الأجندة كاملة/ },
])("preserves $shown when the other section's query is paused offline", async ({ cache, shown, missing, mustNotShow }) => {
  onlineManager.setOnline(false);
  const tree = await renderDashboard(completeDashboard, cache);
  try {
    expect(tree.getAllByText(shown).length).toBeGreaterThan(0);
    expect(tree.queryByText(mustNotShow)).toBeNull();
    expect(tree.getByText(offlineMessage(missing), { includeHiddenElements: true })).toBeTruthy();
    expect(tree.getByRole("alert", { name: offlineLabel(missing) })).toBeTruthy();
    expect(studentApi.dashboard).not.toHaveBeenCalled();
    expect(studentApi.gaps).not.toHaveBeenCalled();
  } finally { await tree.unmount(); }
});

it("keeps previously confirmed empty sections visible offline without fetching", async () => {
  onlineManager.setOnline(false);
  const tree = await renderDashboard(completeDashboard, { dashboard: completeDashboard, gaps: [] });
  try {
    expect(tree.getByText(gapsEmpty)).toBeTruthy();
    expect(tree.getByText(agendaEmpty)).toBeTruthy();
    expect(tree.queryByText(offline, { includeHiddenElements: true })).toBeNull();
    expect(studentApi.dashboard).not.toHaveBeenCalled();
    expect(studentApi.gaps).not.toHaveBeenCalled();
  } finally { await tree.unmount(); }
});

it("shows the real retry state if the first request fails after reconnect", async () => {
  onlineManager.setOnline(false);
  jest.mocked(studentApi.dashboard).mockRejectedValueOnce(new Error("fixture failure"));
  const tree = await renderDashboard(completeDashboard);
  try {
    expect(tree.getByText(offline, { includeHiddenElements: true })).toBeTruthy();
    await act(async () => onlineManager.setOnline(true));
    await waitFor(() => expect(tree.getAllByText("إعادة المحاولة").length).toBeGreaterThan(0));
    expect(tree.queryByText(offline, { includeHiddenElements: true })).toBeNull();
    expect(tree.queryByText(agendaEmpty)).toBeNull();
    expect(studentApi.dashboard).toHaveBeenCalledTimes(1);
  } finally { await tree.unmount(); }
});
