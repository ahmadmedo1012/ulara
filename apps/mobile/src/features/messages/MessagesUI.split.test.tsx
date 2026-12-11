/**
 * Tablet master-detail for the inbox: at the expanded width a tapped
 * conversation opens inline in the detail pane (no sheet); on a phone the
 * pane never mounts and the sheet flow is unchanged.
 */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { studentApi } from "@/api/student";
import type { Message } from "@/api/types";
import { useSession } from "@/auth/session";
import { MessagesUI } from "./MessagesUI";

const mockWidth = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ fontScale: 1, width: mockWidth.width, height: 900, scale: 2 })),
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

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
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
  afterEach(() => {
    mockWidth.width = 1280;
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

  it("phone: no inline pane ever mounts", async () => {
    mockWidth.width = 390;
    const r = await mount();
    const row = await waitFor(() => r.getByLabelText(/محادثة سارة/));
    await act(async () => { fireEvent.press(row); });
    expect(r.queryByTestId("thread-pane")).toBeNull();
    expect(r.queryByTestId("master-detail")).toBeNull();
  });
});
