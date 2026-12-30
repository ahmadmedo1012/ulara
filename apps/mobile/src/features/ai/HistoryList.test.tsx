import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { aiApi } from "@/api/ai";
import { get, getPaged } from "@/api/client";
import { HistoryList } from "./HistoryList";

jest.mock("@/components/ui/sheet", () => ({ SheetTextInput: jest.requireActual("react-native").TextInput }));
jest.mock("@/api/client", () => ({ get: jest.fn(), getPaged: jest.fn(), post: jest.fn(), del: jest.fn() }));

const row = (id: string, title: string) => ({ id, title });

async function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const r = await render(
    <QueryClientProvider client={qc}>
      <HistoryList enabled userId="u" scope="i" activeId={null} onOpen={() => {}} onDelete={() => {}} />
    </QueryClientProvider>,
  );
  return { r, qc };
}

beforeEach(() => {
  jest.mocked(getPaged).mockReset();
  jest.mocked(get).mockReset();
});

it("starts the walk with an empty cursor and encodes the search", async () => {
  jest.mocked(getPaged).mockResolvedValue({ data: [], meta: { nextCursor: null } } as never);
  await aiApi.conversations();
  await aiApi.conversations("مكدس & طابور", "c 50");
  expect(jest.mocked(getPaged).mock.calls.map(([path]) => path)).toEqual([
    "/ai/conversations?cursor=",
    `/ai/conversations?cursor=c%2050&q=${encodeURIComponent("مكدس & طابور")}`,
  ]);
});

it("searches after a pause and says how far the search reaches", async () => {
  jest.mocked(getPaged).mockImplementation((async (path: string) =>
    path.includes("&q=") ? { data: [], meta: { nextCursor: null } } : { data: [row("a", "المكدسات")], meta: { nextCursor: null } }) as never);
  const { r } = await mount();
  await r.findByLabelText("المكدسات");
  await fireEvent.changeText(r.getByLabelText("ابحث في المحادثات"), "شجرة");
  expect(await r.findByText("لا توجد نتائج")).toBeTruthy();
  expect(r.getByText("يشمل البحث عناوين أحدث 500 محادثة.")).toBeTruthy();
  expect(getPaged).toHaveBeenLastCalledWith(`/ai/conversations?cursor=&q=${encodeURIComponent("شجرة")}`);
});

it("loads older pages without repeating a row, and stops when meta is missing", async () => {
  jest.mocked(getPaged).mockImplementation((async (path: string) =>
    path.endsWith("cursor=")
      ? { data: [row("a", "الأولى"), row("b", "الثانية")], meta: { nextCursor: "b" } }
      : [row("b", "الثانية"), row("c", "الثالثة")]) as never);
  const { r } = await mount();
  await r.findByLabelText("الأولى");
  const list = () => r.container.queryAll((n) => typeof n.props.onEndReached === "function")[0];
  await act(async () => list().props.onEndReached({ distanceFromEnd: 0 }));
  expect(await r.findByLabelText("الثالثة")).toBeTruthy();
  expect(r.getAllByLabelText("الثانية")).toHaveLength(1);
  expect(getPaged).toHaveBeenCalledTimes(2);
  expect(list()).toBeUndefined();
});

it("keeps the post-delete refresh when the list end is reached meanwhile, and lets rows be tapped under the keyboard", async () => {
  let release: (() => void) | undefined;
  let deleted = false;
  jest.mocked(getPaged).mockImplementation((async (path: string) => {
    if (!path.endsWith("cursor=")) return { data: [], meta: { nextCursor: null } };
    if (deleted) await new Promise<void>((done) => { release = done; });
    return { data: deleted ? [row("a", "الأولى")] : [row("a", "الأولى"), row("b", "الثانية")], meta: { nextCursor: deleted ? "a" : "b" } };
  }) as never);
  const { r, qc } = await mount();
  await r.findByLabelText("الأولى");
  const list = () => r.container.queryAll((n) => typeof n.props.onEndReached === "function")[0];
  expect(list().props.keyboardShouldPersistTaps).toBe("handled");
  deleted = true;
  await act(async () => { void qc.invalidateQueries({ queryKey: ["ai", "conversations"] }); });
  await act(async () => list().props.onEndReached({ distanceFromEnd: 0 }));
  await act(async () => release?.());
  await waitFor(() => expect(r.queryByLabelText("الثانية")).toBeNull());
});
