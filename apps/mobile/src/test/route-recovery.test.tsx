import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CourseDetail from "../../app/student/courses/[offeringId]";
import { ApiError } from "@/api/client";
import { learningApi, type OfferingFull } from "@/api/learning";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/api/learning", () => ({ learningApi: { offeringFull: jest.fn(), runSessions: jest.fn().mockResolvedValue([]), myRollCalls: jest.fn().mockResolvedValue([]) } }));
jest.mock("@/api/social", () => ({ socialApi: { announcements: jest.fn().mockResolvedValue([]) } }));

const offering: OfferingFull = {
  id: "a-course", term: "2026", course: { id: "course", code: "C", name: "مقرّر تجريبي" },
  schedule: [], materials: [], assignments: [], lectures: [],
};
const getCourse = jest.mocked(learningApi.offeringFull);
const back = jest.mocked(router.back);
const replace = jest.mocked(router.replace);
const canGoBack = jest.fn();

beforeEach(() => {
  getCourse.mockReset();
  back.mockClear();
  replace.mockClear();
  canGoBack.mockReset().mockReturnValue(false);
  Object.defineProperty(router, "canGoBack", { value: canGoBack, configurable: true });
  MOCK_ROUTER_PARAMS.offeringId = "a-course";
});
afterEach(() => {
  onlineManager.setOnline(true);
  delete MOCK_ROUTER_PARAMS.offeringId;
});

async function mount(client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })) {
  const tree = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><CourseDetail /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { ...tree, client };
}

it("does not fetch for an absent or ambiguous link, and offers the course list", async () => {
  MOCK_ROUTER_PARAMS.offeringId = ["one", "two"];
  const view = await mount();
  expect(view.getByText("الرابط غير مكتمل")).toBeTruthy();
  expect(getCourse).not.toHaveBeenCalled();
  await fireEvent.press(view.getByRole("button", { name: "عرض المقرّرات" }));
  expect(replace).toHaveBeenCalledWith("/student/courses");
});

it("uses the real back entry if available, and the course list when cold-linked", async () => {
  getCourse.mockResolvedValue(offering);
  const view = await mount();
  await waitFor(() => expect(view.getAllByText("مقرّر تجريبي")).toHaveLength(2));
  const button = view.getByRole("button", { name: "رجوع" });
  await fireEvent.press(button);
  expect(replace).toHaveBeenCalledWith("/student/courses");
  expect(back).not.toHaveBeenCalled();
  canGoBack.mockReturnValue(true);
  await fireEvent.press(button);
  expect(back).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledTimes(1);
});

it("returns unavailable for a 404, without a misleading retry button", async () => {
  getCourse.mockRejectedValue(new ApiError("NOT_FOUND", "Unavailable", 404));
  const view = await mount();
  await waitFor(() => expect(view.getByText("المقرّر غير متاح")).toBeTruthy());
  expect(view.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
});

it("shows an offline state while no request can run, then loads on reconnect", async () => {
  onlineManager.setOnline(false);
  getCourse.mockResolvedValue(offering);
  const view = await mount();
  expect(view.getByText("أنت غير متصل بالإنترنت")).toBeTruthy();
  expect(getCourse).not.toHaveBeenCalled();
  await act(async () => { onlineManager.setOnline(true); });
  await waitFor(() => expect(view.getAllByText("مقرّر تجريبي")).toHaveLength(2));
  expect(view.queryByText("أنت غير متصل بالإنترنت")).toBeNull();
});

it("shows an error with retry for a transient failure, then restores detail", async () => {
  getCourse.mockRejectedValueOnce(new ApiError("NETWORK", "تعذّر الاتصال", 0)).mockResolvedValue(offering);
  const view = await mount();
  const retry = await view.findByRole("button", { name: "إعادة المحاولة" });
  await fireEvent.press(retry);
  await waitFor(() => expect(view.getAllByText("مقرّر تجريبي")).toHaveLength(2));
  expect(getCourse).toHaveBeenCalledTimes(2);
});

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();
const session = (id: string, offset: number, extra: object = {}) => ({
  id, startsAt: day(offset), endsAt: day(offset + 0.05), room: "قاعة 2", link: `https://meet.example/${id}`,
  topic: `موضوع ${id}`, cancelledAt: null, facility: null, trainer: { id: "t", firstName: "سالم", lastName: "علي" }, ...extra,
});

it("shows a run's sessions to the learner, with a link only while joinable", async () => {
  getCourse.mockResolvedValue(offering);
  jest.mocked(learningApi.runSessions).mockResolvedValueOnce([
    session("past", -3), session("off", 2, { cancelledAt: day(0) }), session("next", 1),
  ]);
  jest.mocked(learningApi.myRollCalls).mockResolvedValueOnce([
    { courseSessionId: "past", records: [{ status: "LATE" }] },
  ]);
  const view = await mount();
  await view.findByText("موضوع next");
  await view.findByText("حضورك: متأخر");
  expect(view.queryByText("لم يُسجَّل حضورك")).toBeNull();
  expect(view.getByRole("tab", { name: "الجلسات" })).toBeTruthy();
  expect(view.getByText("أُلغيت")).toBeTruthy();
  expect(view.getAllByText(/^موضوع /).map((n) => n.props.children)).toEqual(["موضوع next", "موضوع off", "موضوع past"]);
  expect(view.getAllByRole("button", { name: /^رابط لقاء/ })).toHaveLength(1);
});

it("adds no sessions tab to a course that schedules none", async () => {
  getCourse.mockResolvedValue(offering);
  const view = await mount();
  await view.findByText("لا توجد محاضرات");
  expect(view.queryByRole("tab", { name: "الجلسات" })).toBeNull();
});

it("says the sessions failed to load instead of hiding them", async () => {
  getCourse.mockResolvedValue(offering);
  jest.mocked(learningApi.runSessions).mockRejectedValueOnce(new ApiError("SERVER", "تعذّر", 500));
  const view = await mount();
  await view.findByRole("tab", { name: "الجلسات" });
  expect(view.getByRole("button", { name: "إعادة المحاولة" })).toBeTruthy();
});

it("separates a roll taken without the learner from a failed attendance read", async () => {
  getCourse.mockResolvedValue(offering);
  jest.mocked(learningApi.runSessions).mockResolvedValue([session("past", -3)]);
  jest.mocked(learningApi.myRollCalls)
    .mockResolvedValueOnce([{ courseSessionId: "past", records: [] }])
    .mockRejectedValueOnce(new ApiError("SERVER", "تعذّر", 500));
  const first = await mount();
  await first.findByText("لم يُسجَّل حضورك");
  await first.unmount();
  const second = await mount();
  await second.findByText(/^تعذّر تحميل حضورك/);
  expect(second.queryByText("لم يُسجَّل حضورك")).toBeNull();
  jest.mocked(learningApi.runSessions).mockResolvedValue([]);
});
