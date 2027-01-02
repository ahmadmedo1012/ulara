import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import OpenRunsScreen from "../../../app/student/open-runs";
import { applicationsApi, type MyApplication, type OpenRun } from "@/api/applications";
import { certificatesApi } from "@/api/certificates";
import { useSession } from "@/auth/session";

const run = (id: string, extra: Partial<OpenRun> = {}): OpenRun => ({
  id,
  term: "ربيع 2027",
  startsAt: null,
  registrationClosesAt: null,
  deliveryMode: "ONLINE",
  priceMillimes: null,
  course: { code: id, name: `دورة ${id}` },
  full: false,
  enrolled: false,
  application: null,
  ...extra,
});
const request = (id: string, extra: Partial<MyApplication> = {}): MyApplication => ({
  id,
  offeringId: id,
  status: "WAITLISTED",
  position: 3,
  offering: run(id),
  ...extra,
});

let client: QueryClient;
async function mount() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  return render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={client}>
        <OpenRunsScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  useSession.setState({ user: { id: "u", role: "STUDENT", currentInstitution: { id: "i" } } as never });
  jest.spyOn(certificatesApi, "mine").mockResolvedValue([]);
  jest.spyOn(applicationsApi, "openRuns").mockResolvedValue([]);
  jest.spyOn(applicationsApi, "mine").mockResolvedValue([]);
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => {
    onlineManager.setOnline(true);
    useSession.setState({ user: null });
  });
  client.clear();
});

it("applies for an open run and joins the queue of a full one", async () => {
  jest.mocked(applicationsApi.openRuns).mockResolvedValue([run("A"), run("B", { full: true })]);
  const apply = jest.spyOn(applicationsApi, "apply").mockResolvedValue({ status: "PENDING" });
  const screen = await mount();
  await waitFor(() => expect(screen.getByText("دورة A")).toBeTruthy());
  expect(screen.getByLabelText("الانضمام إلى قائمة انتظار دورة B")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("طلب التسجيل في دورة A"));
  await waitFor(() => expect(apply).toHaveBeenCalledWith("A"));
});

it("offers no new application to an enrolled, waiting or rejected learner", async () => {
  jest.mocked(applicationsApi.openRuns).mockResolvedValue([
    run("A", { enrolled: true }),
    run("B", { application: { id: "b", status: "PENDING" } }),
    run("C", { application: { id: "c", status: "REJECTED" } }),
  ]);
  const screen = await mount();
  await waitFor(() => expect(screen.getByText("لم يُقبل")).toBeTruthy());
  expect(screen.getByText("ينتظر قرار الجهة المنظِّمة")).toBeTruthy();
  expect(screen.getByLabelText("افتح دورة دورة A")).toBeTruthy();
  expect(screen.queryByLabelText(/طلب التسجيل في|قائمة انتظار/)).toBeNull();
});

it("shows the queue place, cancels a waiting request, and marks a cancelled run", async () => {
  jest.mocked(applicationsApi.mine).mockResolvedValue([
    request("A"),
    request("B", { offering: run("B", { runStatus: "CANCELLED" }) }),
  ]);
  const cancel = jest.spyOn(applicationsApi, "cancel").mockResolvedValue({});
  const screen = await mount();
  await waitFor(() => expect(screen.getByText("ربيع 2027 · في قائمة الانتظار، رقم 3")).toBeTruthy());
  expect(screen.getByText("ربيع 2027 · أُلغيت الدورة")).toBeTruthy();
  expect(screen.queryByLabelText("إلغاء طلب دورة B")).toBeNull();
  await fireEvent.press(screen.getByLabelText("إلغاء طلب دورة A"));
  await waitFor(() => expect(cancel).toHaveBeenCalledWith("A"));
});

it("lists a withdrawn certificate, the landing place of its notice", async () => {
  jest.mocked(certificatesApi.mine).mockResolvedValue([
    { id: "k", code: "ABCD1234", courseName: "مقرّر", institutionName: "جامعة", issuedAt: "2026-12-01T00:00:00Z", revokedAt: "2026-12-20T00:00:00Z" },
  ]);
  const screen = await mount();
  await waitFor(() => expect(screen.getByText(/ملغاة/)).toBeTruthy());
});

it("does not queue an application pressed while offline", async () => {
  jest.mocked(applicationsApi.openRuns).mockResolvedValue([run("A")]);
  const apply = jest.spyOn(applicationsApi, "apply").mockResolvedValue({ status: "PENDING" });
  const screen = await mount();
  await waitFor(() => expect(screen.getByText("دورة A")).toBeTruthy());
  await act(async () => onlineManager.setOnline(false));
  await fireEvent.press(screen.getByLabelText("طلب التسجيل في دورة A"));
  await act(async () => onlineManager.setOnline(true));
  expect(apply).not.toHaveBeenCalled();
});

it("gives up a seat only after the confirm step, and only where the server allows it", async () => {
  jest.mocked(applicationsApi.mine).mockResolvedValue([
    request("A", { status: "APPROVED", position: null, canWithdraw: true }),
    request("B", { status: "APPROVED", position: null, canWithdraw: false }),
  ]);
  const withdraw = jest.spyOn(applicationsApi, "withdraw").mockResolvedValue({});
  const screen = await mount();
  await waitFor(() => expect(screen.getByLabelText("التخلّي عن مقعدي في دورة A")).toBeTruthy());
  expect(screen.queryByLabelText("التخلّي عن مقعدي في دورة B")).toBeNull();
  await fireEvent.press(screen.getByLabelText("التخلّي عن مقعدي في دورة A"));
  expect(withdraw).not.toHaveBeenCalled();
  const reads = jest.mocked(applicationsApi.mine).mock.calls.length;
  await fireEvent.press(await waitFor(() => screen.getByLabelText("انسحاب")));
  await waitFor(() => expect(withdraw).toHaveBeenCalledWith("A"));
  await waitFor(() => expect(jest.mocked(applicationsApi.mine).mock.calls.length).toBeGreaterThan(reads));
});

it("does not queue a withdrawal pressed while offline", async () => {
  jest.mocked(applicationsApi.mine).mockResolvedValue([request("A", { status: "APPROVED", position: null, canWithdraw: true })]);
  const withdraw = jest.spyOn(applicationsApi, "withdraw").mockResolvedValue({});
  const screen = await mount();
  await waitFor(() => expect(screen.getByLabelText("التخلّي عن مقعدي في دورة A")).toBeTruthy());
  await act(async () => onlineManager.setOnline(false));
  await fireEvent.press(screen.getByLabelText("التخلّي عن مقعدي في دورة A"));
  await fireEvent.press(await waitFor(() => screen.getByLabelText("انسحاب")));
  await act(async () => onlineManager.setOnline(true));
  expect(withdraw).not.toHaveBeenCalled();
});
