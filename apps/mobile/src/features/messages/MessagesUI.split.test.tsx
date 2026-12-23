/**
 * Tablet master-detail for the inbox: at the expanded width a tapped
 * conversation opens inline in the detail pane (no sheet); on a phone the
 * pane never mounts and the sheet flow is unchanged.
 */
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { haptics } from "@/haptics";
import { StyleSheet } from "react-native";
import { studentApi } from "@/api/student";
import type { Message } from "@/api/types";
import { useSession } from "@/auth/session";
import { MessagesUI } from "./MessagesUI";

const mockWindow = { width: 1280, height: 900 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ fontScale: 1, ...mockWindow, scale: 2 })),
}));

const mockMsgs = [
  {
    id: "m1",
    fromUserId: "u-other",
    fromUser: { id: "u-other", firstName: "سارة", lastName: "علي" },
    toUserId: "u-me",
    body: "مرحبا",
    readAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
];
jest.mock("@/api/student", () => ({
  studentApi: {
    messages: jest.fn(async () => ({ data: mockMsgs, meta: { total: 1, unread: 1 } })),
    messagesCursor: jest.fn(async () => ({ data: mockMsgs, meta: { nextCursor: null, unread: 1 } })),
    readAllMessages: jest.fn(async () => ({})),
    sendMessage: jest.fn(async () => ({})),
  },
}));

const clients: QueryClient[] = [];

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  clients.push(qc);
  return render(
    <QueryClientProvider client={qc}>
      <MessagesUI />
    </QueryClientProvider>,
  );
}

describe("MessagesUI master-detail", () => {
  beforeEach(() => {
    useSession.setState({ user: { id: "u-me" } as never, isHydrated: true });
  });
  afterEach(async () => {
    await cleanup();
    for (const qc of clients.splice(0)) qc.clear();
    onlineManager.setOnline(true);
    mockWindow.width = 1280;
    mockWindow.height = 900;
    return act(async () => useSession.setState({ user: null, accessToken: null, refreshCookie: null, activeInstitutionId: null, isHydrated: true }));
  });

  it("expanded: tapping a conversation shows the inline thread pane with the composer", async () => {
    const r = await mount();
    const row = await waitFor(() => r.getByLabelText(/محادثة سارة/));
    expect(r.queryByTestId("thread-pane")).toBeNull();
    await act(async () => { fireEvent.press(row); });
    expect(r.getByTestId("thread-pane")).toBeTruthy();
    expect(r.getByTestId("thread-pane-input")).toBeTruthy();
    expect(r.getByLabelText("إرسال الرد")).toBeTruthy();
  });

  it("sends a reply once and preserves new text typed before the first request completes", async () => {
    const mockSend = jest.mocked(studentApi.sendMessage);
    let resolve!: (message: Message) => void;
    mockSend.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    const r = await mount();
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    const field = r.getByTestId("thread-pane-input");
    expect(field.props.maxLength).toBe(4000);
    await fireEvent(field, "submitEditing");
    expect(mockSend).not.toHaveBeenCalled();
    await fireEvent.changeText(field, "  أول رد  ");
    await fireEvent.press(r.getByLabelText("إرسال الرد"));
    await fireEvent(field, "submitEditing");
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledWith({ toUserId: "u-other", body: "أول رد" });
    await fireEvent.changeText(field, "ردّ آخر لم أرسله");
    await act(async () => resolve({ id: "sent" } as Message));
    await waitFor(() => expect(r.getByTestId("thread-pane-input")).toHaveProp("value", "ردّ آخر لم أرسله"));
  });

  it.each([390, 1280])("%i px: offline tap and keyboard submit keep the draft for an explicit connected retry", async (width) => {
    mockWindow.width = width;
    const mockSend = jest.mocked(studentApi.sendMessage);
    mockSend.mockClear();
    const r = await mount();
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    await act(async () => onlineManager.setOnline(false));
    const editor = r.getByLabelText("نص الرد");
    const send = () => r.getByLabelText("إرسال الرد");
    const draft = "رد تجريبي دون اتصال";
    await fireEvent.changeText(editor, draft);
    await fireEvent.press(send());
    const alert = await r.findByRole("alert");
    expect(alert).toHaveTextContent(/لا يمكن إرسال الرد دون اتصال بالإنترنت/);
    expect(alert).toHaveProp("accessibilityLiveRegion", "polite");
    await fireEvent(editor, "submitEditing");
    expect(r.getByLabelText("نص الرد")).toHaveProp("value", draft);
    expect(mockSend).not.toHaveBeenCalled();
    expect(clients.at(-1)?.getMutationCache().getAll()).toHaveLength(0);
    await act(async () => onlineManager.setOnline(true));
    expect(mockSend).not.toHaveBeenCalled();
    await fireEvent.press(send());
    await waitFor(() => expect(mockSend).toHaveBeenCalledTimes(1));
    expect(mockSend).toHaveBeenCalledWith({ toUserId: "u-other", body: draft });
  });

  it("disconnect after the press guard never parks a reply that can post after closing the composer", async () => {
    mockWindow.width = 390;
    const mockSend = jest.mocked(studentApi.sendMessage);
    mockSend.mockClear();
    const r = await mount();
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    const editor = r.getByLabelText("نص الرد");
    await fireEvent.changeText(editor, "رد تجريبي");
    const disconnect = jest.spyOn(haptics, "impact").mockImplementationOnce(() => onlineManager.setOnline(false));
    try {
      await fireEvent.press(r.getByLabelText("إرسال الرد"));
      expect(await r.findByRole("alert")).toHaveTextContent(/لا يمكن إرسال الرد دون اتصال بالإنترنت/);
      expect(r.getByLabelText("نص الرد")).toHaveProp("value", "رد تجريبي");
      const mutations = clients.at(-1)?.getMutationCache().getAll();
      expect(mutations).toHaveLength(1);
      expect(mutations?.[0]?.state).toMatchObject({ status: "error", isPaused: false });
      expect(mockSend).not.toHaveBeenCalled();
      await fireEvent.press(r.getByRole("button", { name: "إغلاق" }));
      expect(r.queryByLabelText("نص الرد")).toBeNull();
      await act(async () => onlineManager.setOnline(true));
      expect(mockSend).not.toHaveBeenCalled();
    } finally {
      disconnect.mockRestore();
    }
  });

  it("phone: no inline pane ever mounts", async () => {
    mockWindow.width = 390;
    const r = await mount();
    const row = await waitFor(() => r.getByLabelText(/محادثة سارة/));
    await act(async () => { fireEvent.press(row); });
    expect(r.queryByTestId("thread-pane")).toBeNull();
    expect(r.queryByTestId("master-detail")).toBeNull();
  });

  it.each([[800, 300, 135], [390, 900, 320]])("%i×%i: fits the attachment to the viewport with a portrait cap", async (width, height, expected) => {
    mockWindow.width = width;
    mockWindow.height = height;
    const body = "راجع الصورة https://example.invalid/lecture.png";
    const meta = { nextCursor: null, unread: 1, page: 1, limit: 30, total: 1, totalPages: 1 };
    jest.mocked(studentApi.messagesCursor).mockResolvedValueOnce({ data: [{ ...mockMsgs[0]!, body }], meta });
    const r = await mount();
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    await fireEvent.press(await r.findByLabelText("معاينة صورة مرفقة"));
    const preview = await r.findByTestId("message-attachment-preview");
    expect(StyleSheet.flatten(preview.props.style).height).toBe(expected);
    expect(preview).toHaveProp("contentFit", "contain");
  });

  it.each([390, 1280])("%i px: loads older inbox pages inside the thread, dedupes taps and retries a failed page", async (width) => {
    mockWindow.width = width;
    const cursor = jest.mocked(studentApi.messagesCursor);
    cursor.mockClear();
    let rejectPage!: (error: Error) => void;
    const initial = { data: mockMsgs as Message[], meta: { nextCursor: "older", unread: 1, page: 1, limit: 30, total: 2, totalPages: 2 } };
    const older = {
      ...initial,
      data: [{ ...initial.data[0]!, id: "m0", body: "رسالة قديمة", createdAt: "2026-12-01T09:00:00.000Z" }],
      meta: { ...initial.meta, nextCursor: null },
    };
    cursor.mockResolvedValueOnce(initial)
      .mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectPage = reject; }))
      .mockResolvedValueOnce(older);
    const r = await mount();
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    const button = await r.findByRole("button", { name: "تحميل رسائل أقدم" });
    expect(r.queryByText("رسالة قديمة")).toBeNull();
    await fireEvent.press(button);
    await fireEvent.press(button);
    await r.findByRole("button", { name: "جارٍ تحميل الرسائل الأقدم…" });
    expect(cursor.mock.calls).toEqual([["", 30], ["older", 30]]);
    await act(async () => rejectPage(new Error("offline")));
    expect(r.getAllByText("مرحبا").length).toBeGreaterThan(0);
    await fireEvent.press(await r.findByRole("button", { name: "إعادة محاولة تحميل الرسائل الأقدم" }));
    await r.findByText("رسالة قديمة");
    expect(cursor.mock.calls).toEqual([["", 30], ["older", 30], ["older", 30]]);
    expect(r.queryByRole("button", { name: "تحميل رسائل أقدم" })).toBeNull();
  });

  it("shows an empty inbox rather than thread or pagination controls on an empty first page", async () => {
    const cursor = jest.mocked(studentApi.messagesCursor);
    let finish!: (page: Awaited<ReturnType<typeof studentApi.messagesCursor>>) => void;
    cursor.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const r = await mount();
    await waitFor(() => expect(finish).toBeDefined());
    expect(r.queryByText("لا رسائل بعد")).toBeNull();
    expect(r.queryByRole("button", { name: "تحميل رسائل أقدم" })).toBeNull();
    await act(async () => finish({
      data: [], meta: { nextCursor: null, unread: 0, page: 1, limit: 30, total: 0, totalPages: 1 },
    }));
    await r.findByText("لا رسائل بعد");
    expect(r.queryByRole("button", { name: "تحميل رسائل أقدم" })).toBeNull();
    expect(r.queryByTestId("thread-pane")).toBeNull();
  });

  it("offers inbox retry after a first-page failure, then lets the thread open", async () => {
    const cursor = jest.mocked(studentApi.messagesCursor);
    cursor.mockClear();
    cursor.mockRejectedValueOnce(new Error("offline"));
    const r = await mount();
    const retry = await r.findByRole("button", { name: "إعادة المحاولة" });
    expect(r.queryByText("لا رسائل بعد")).toBeNull();
    expect(r.queryByTestId("thread-pane")).toBeNull();
    await fireEvent.press(retry);
    await fireEvent.press(await r.findByLabelText(/محادثة سارة/));
    await r.findByTestId("thread-pane");
    expect(cursor.mock.calls).toEqual([["", 30], ["", 30]]);
  });

});
