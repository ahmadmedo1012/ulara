import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSession } from "@/auth/session";
import { ReportProblemSheet } from "./ReportProblem";

it("sends only the strict feedback body for a signed-in reporter", async () => {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  const onClose = jest.fn();
  useSession.setState({ user: { id: "test", role: "STUDENT" } as never });
  const fetchMock = jest.mocked(globalThis.fetch);
  fetchMock.mockClear();
  try {
    const screen = await render(<QueryClientProvider client={client}><ReportProblemSheet open onClose={onClose} /></QueryClientProvider>);
    await fireEvent.press(screen.getByLabelText("اقتراح"));
    await fireEvent.changeText(screen.getByLabelText("نص الملاحظة"), "   ملاحظة عن المقرر   ");
    await fireEvent.press(screen.getByLabelText("إرسال الملاحظة"));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/feedback$/), expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ kind: "IDEA", note: "ملاحظة عن المقرر", route: "/" }),
    }));
  } finally {
    await act(async () => useSession.setState({ user: null }));
    client.clear();
  }
});
