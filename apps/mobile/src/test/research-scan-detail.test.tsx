import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { researchApi } from "@/api/research";
import { studentApi } from "@/api/student";
import type { ResearchPaper } from "@/api/types";
import { useSession } from "@/auth/session";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import { toast } from "@/components/ui/toast";
import ResearchScreen from "../../app/student/research";

const baseUser = useSession.getState().user;
const baseEpoch = useSession.getState().sessionEpoch;
const first: ResearchPaper = { id: "paper-a", studentId: "fixture-student", title: "البحث التجريبي الأول", status: "UPLOADED" };
const second: ResearchPaper = { ...first, id: "paper-b", title: "البحث التجريبي الثاني", status: "UPLOADED" };
const scanned: ResearchPaper = { ...first, status: "CHECKS_PASSED", plagiarismPct: 7, aiContentPct: 11, scannedAt: "2026-12-24T09:01:00Z" };
const grade = { ...scanned, status: "GRADED", grade: 17 };
const noScan = "لم يُجرَ الفحص بعد.";
const scanButton = "ابدأ الفحص الآن";
const scanResults = "نتائج الفحص";
const scanComplete = "اكتمل الفحص — النتائج معروضة على البحث.";

function deferred<T>() {
  let resolve: (value: T) => void = () => { throw new Error("Deferred resolver missing"); };
  let reject: (error: Error) => void = () => { throw new Error("Deferred rejecter missing"); };
  const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

const setInstitution = (id: string) => useSession.setState({
  user: { id: "fixture-student", role: "STUDENT", currentInstitution: { id } } as NonNullable<typeof baseUser>,
});

async function mount() {
  setInstitution("institution-a");
  const reply = deferred<ResearchPaper>();
  const scan = jest.spyOn(researchApi, "scan").mockReturnValue(reply.promise);
  const feed = jest.spyOn(studentApi, "myResearch").mockResolvedValue([first, second]);
  const notice = jest.spyOn(toast, "success");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><ResearchScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  const open = async (paper: ResearchPaper) => {
    const row = await view.findByRole("button", { name: `تفاصيل البحث: ${paper.title}` });
    await fireEvent.press(row);
  };
  const start = async () => {
    await open(first);
    await fireEvent.press(await view.findByRole("button", { name: scanButton }));
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledWith(first.id);
  };
  const dismiss = async () => { await fireEvent.press(view.getByRole("button", { name: "إغلاق" })); };
  const close = async () => { await view.unmount(); client.clear(); };
  return { view, feed, notice, reply, open, start, dismiss, close };
}

afterEach(() => { jest.restoreAllMocks(); toast.hideAll(); useSession.setState({ user: baseUser, sessionEpoch: baseEpoch }); });

it("does not start a signed-out feed, including after the session epoch changes", async () => {
  useSession.setState({ user: null });
  const feed = jest.spyOn(studentApi, "myResearch").mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><ResearchScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  try {
    expect(await view.findByText("سجّل الدخول لعرض بحوثك.")).toBeTruthy();
    expect(view.queryByText("لم ترفع أي بحث بعد")).toBeNull();
    expect(view.queryByRole("button", { name: "رفع بحث جديد" })).toBeNull();
    await act(() => useSession.setState({ sessionEpoch: baseEpoch + 1 }));
    expect(feed).not.toHaveBeenCalled();
    feed.mockResolvedValue([first]);
    await act(() => setInstitution("institution-a"));
    expect(await view.findByText(first.title)).toBeTruthy();
    expect(feed).toHaveBeenCalledTimes(1);
    await act(() => useSession.setState({ user: null, sessionEpoch: baseEpoch + 2 }));
    expect(await view.findByText("سجّل الدخول لعرض بحوثك.")).toBeTruthy();
    expect(view.queryByText(first.title)).toBeNull();
    expect(feed).toHaveBeenCalledTimes(1);
  } finally { await view.unmount(); client.clear(); }
});

it("reconciles the confirmed result in the open detail before a slow refresh, then follows newer feed state", async () => {
  const { view, feed, notice, reply, start, close } = await mount();
  const refresh = deferred<ResearchPaper[]>();
  feed.mockReturnValue(refresh.promise);
  try {
    await start();
    await act(() => reply.resolve(scanned));
    await waitFor(() => expect(feed).toHaveBeenCalledTimes(2));
    expect(notice).toHaveBeenCalledWith(scanComplete, "فحص النزاهة");
    expect(await view.findByText(scanResults)).toBeTruthy();
    expect(view.queryByText(noScan)).toBeNull();
    expect(view.queryByRole("button", { name: scanButton })).toBeNull();
    await act(() => refresh.resolve([grade, second]));
    expect(await view.findByText("تقييم الأستاذ")).toBeTruthy();
  } finally { refresh.resolve([]); await close(); }
});

it.each([false, true])("does not reopen a dismissed detail or switch a different open row (open different: %s)", async (other) => {
  const { view, feed, notice, reply, start, open, dismiss, close } = await mount();
  try {
    await start();
    await dismiss();
    if (other) await open(second);
    feed.mockResolvedValue([scanned, second]);
    await act(() => reply.resolve(scanned));
    await waitFor(() => expect(notice).toHaveBeenCalledWith(scanComplete, "فحص النزاهة"));
    expect(view.queryByText(scanResults)).toBeNull();
    if (other) expect(view.getByText(noScan)).toBeTruthy();
    else expect(view.queryByRole("button", { name: "إغلاق" })).toBeNull();
  } finally { await close(); }
});

it("discards the old detail and its late feedback when the institution changes", async () => {
  const { view, feed, notice, reply, start, close } = await mount();
  const newPaper = { ...second, id: "paper-c", title: "بحث المؤسسة الثانية" };
  try {
    await start();
    feed.mockResolvedValue([newPaper]);
    await act(() => setInstitution("institution-b"));
    await view.findByRole("button", { name: `تفاصيل البحث: ${newPaper.title}` });
    await act(() => reply.resolve(scanned));
    expect(view.queryByText(first.title)).toBeNull();
    expect(view.queryByRole("button", { name: "إغلاق" })).toBeNull();
    expect(notice).not.toHaveBeenCalled();
  } finally { await close(); }
});
