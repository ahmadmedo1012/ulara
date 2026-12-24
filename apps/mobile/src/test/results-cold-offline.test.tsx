import { act, fireEvent, render } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { studentApi } from "@/api/student";
import type { ResultsPayload } from "@/features/student/components";
import ResultsScreen from "../../app/student/results";

const key = ["me", "results", null] as const;
const offline = "أنت غير متصل بالإنترنت";
const empty = "لم تُسجَّل أي درجات بعد";
const course = "علوم الحاسوب التجريبية";

async function mount(cached?: ResultsPayload) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  if (cached) client.setQueryData(key, cached);
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><ResultsScreen /></SafeAreaProvider></QueryClientProvider>,
  );
  const close = async () => { await ui.unmount(); client.clear(); };
  return { ui, close };
}

afterEach(() => {
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

it("shows the unresolved offline state until reconnect returns confirmed empty results", async () => {
  const get = jest.spyOn(studentApi, "results").mockResolvedValue([]);
  onlineManager.setOnline(false);
  const { ui, close } = await mount();
  try {
    expect(ui.getByText(offline)).toBeTruthy();
    expect(ui.queryByText(empty)).toBeNull();
    expect(ui.queryByRole("button", { name: "مشاركة الملخص" })).toBeNull();
    expect(get).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    expect(await ui.findByText(empty)).toBeTruthy();
    expect(ui.queryByText(offline)).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  } finally { await close(); }
});

it("keeps cached grades visible offline and preserves deliberate online sharing", async () => {
  const get = jest.spyOn(studentApi, "results").mockResolvedValue([]);
  onlineManager.setOnline(false);
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
  const { ui, close } = await mount({
    headline: { avgGradePct: 82, highest: { courseName: course, gradePct: 82 }, lowest: null, courseCount: 1 },
    courses: [{ offeringId: "fixture-offering", courseCode: "CS 101", courseName: course, term: "التجريبي", gradePct: 82, breakdown: [] }],
  });
  try {
    expect(ui.getByText(course, { exact: false })).toBeTruthy();
    expect(ui.queryByText(empty)).toBeNull();
    expect(ui.queryByText(offline)).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    await fireEvent.press(ui.getByRole("button", { name: "مشاركة الملخص" }));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(`${course}: 82%`) });
  } finally { await close(); }
});

it("keeps cached confirmed-empty results distinct from no offline cache", async () => {
  const get = jest.spyOn(studentApi, "results").mockResolvedValue([]);
  onlineManager.setOnline(false);
  const { ui, close } = await mount({ headline: null, courses: [] });
  try {
    expect(ui.getByText(empty)).toBeTruthy();
    expect(ui.queryByText(offline)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  } finally { await close(); }
});
