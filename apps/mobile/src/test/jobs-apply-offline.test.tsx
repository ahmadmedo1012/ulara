import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { toast } from "@/components/ui/toast";
import JobsScreen from "../../app/student/jobs";

const applied = { id: "fixture-applied", title: "وظيفة سبق التقديم عليها", company: "شركة تجريبية", type: "INTERNSHIP" };
const open = { id: "fixture-open", title: "فرصة تدريب جديدة", company: "شركة تجريبية", type: "INTERNSHIP" };
const applyLabel = (job: typeof applied) => `التقديم على ${job.title}`;

function response(body: unknown): Response {
  return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(body) } as unknown as Response;
}

function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const fetch = jest.mocked(globalThis.fetch);
  const previous = fetch.getMockImplementation();
  const appliedIds = new Set([applied.id]);
  const posted: string[] = [];
  fetch.mockImplementation(async (path, options) => {
    const url = new URL(String(path));
    if (url.pathname.endsWith(`/jobs/${open.id}/apply`) && options?.method === "POST") {
      posted.push(open.id);
      appliedIds.add(open.id);
      return response({ data: { id: "fixture-application", jobId: open.id } });
    }
    if (url.pathname.endsWith("/jobs") && options?.method === "GET") {
      return response({ data: [applied, open], meta: { total: 2, limit: 60, page: 1, totalPages: 1 }, appliedJobIds: [...appliedIds] });
    }
    throw new Error("Unexpected fixture request");
  });
  const tree = (show: boolean) => <QueryClientProvider client={client}><SafeAreaProvider>{show ? <JobsScreen /> : null}</SafeAreaProvider></QueryClientProvider>;
  const close = () => { client.clear(); fetch.mockImplementation(previous!); };
  return { client, tree, posted, close };
}

afterEach(() => { onlineManager.setOnline(true); toast.hideAll(); jest.restoreAllMocks(); });

it("rejects an offline application before submission and at transport, without replaying either", async () => {
  const { client, tree, posted, close } = fixture();
  const confirm = jest.spyOn(toast, "success");
  const error = jest.spyOn(toast, "error");
  const feedback = ["لا يمكن إرسال طلب التقديم دون اتصال بالإنترنت. اتصل ثم أعد المحاولة.", "تعذّر إرسال طلب التقديم"];
  const ui = await render(tree(true));
  try {
    const button = await ui.findByRole("button", { name: applyLabel(open) });
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(button);
    expect(error.mock.calls).toEqual([feedback]);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(posted).toEqual([]);
    await ui.rerender(tree(false));
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(posted).toEqual([]);
    expect(confirm).not.toHaveBeenCalled();

    await ui.rerender(tree(true));
    const remounted = await ui.findByRole("button", { name: applyLabel(open) });
    const online = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
    await fireEvent.press(remounted);
    await waitFor(() => expect(error.mock.calls).toEqual([feedback, feedback]));
    expect(client.getMutationCache().getAll().some((m) => m.state.isPaused)).toBe(false);
    online.mockRestore();
    await act(async () => { await client.resumePausedMutations(); });
    expect(posted).toEqual([]);
    expect(confirm).not.toHaveBeenCalled();

    await waitFor(() => expect(ui.getByRole("button", { name: applyLabel(open) })).toBeEnabled());
    await fireEvent.press(ui.getByRole("button", { name: applyLabel(open) }));
    await waitFor(() => expect(confirm.mock.calls).toEqual([["وصل طلبك إلى صاحب الفرصة.", "تمّ التقديم"]]));
    expect(await ui.findByText(/2 قدّمت عليها/)).toBeTruthy();
    expect(posted).toEqual([open.id]);
  } finally { await ui.unmount(); close(); }
});
