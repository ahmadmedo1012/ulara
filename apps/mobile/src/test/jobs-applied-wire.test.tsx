import { fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

afterEach(() => { toast.hideAll(); jest.restoreAllMocks(); });

it("uses the real jobs envelope for the CTA, applied chip and count across remounts", async () => {
  const { client, tree, posted, close } = fixture();
  const ui = await render(tree(true));
  try {
    expect(await ui.findByText("تم التقديم")).toBeTruthy();
    expect(ui.queryByRole("button", { name: applyLabel(applied) })).toBeNull();
    expect(ui.getByText(/1 قدّمت عليها/)).toBeTruthy();
    expect(posted).toEqual([]);

    await fireEvent.press(ui.getByRole("button", { name: applyLabel(open) }));
    expect(await ui.findByText(/2 قدّمت عليها/)).toBeTruthy();
    expect(ui.getAllByText("تم التقديم")).toHaveLength(2);
    expect(posted).toEqual([open.id]);

    await ui.rerender(tree(false));
    client.removeQueries({ queryKey: ["jobs"] });
    await ui.rerender(tree(true));
    expect(await ui.findByText(/2 قدّمت عليها/)).toBeTruthy();
    expect(ui.getAllByText("تم التقديم")).toHaveLength(2);
    expect(ui.queryByRole("button", { name: applyLabel(open) })).toBeNull();
    expect(posted).toEqual([open.id]);
  } finally { await ui.unmount(); close(); }
});
