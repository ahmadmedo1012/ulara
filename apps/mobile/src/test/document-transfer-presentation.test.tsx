import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render } from "@testing-library/react-native";
import type { File } from "expo-file-system";
import { SafeAreaProvider } from "react-native-safe-area-context";
import DocumentRoute from "../../app/document/[filename]";
import { downloadAuthenticated } from "@/api/pdf";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/api/pdf", () => ({ downloadAuthenticated: jest.fn() }));
const download = jest.mocked(downloadAuthenticated);
let client: QueryClient;
let tree: Awaited<ReturnType<typeof render>> | undefined;
const route = () => <QueryClientProvider client={client}><SafeAreaProvider><DocumentRoute /></SafeAreaProvider></QueryClientProvider>;

beforeEach(() => {
  MOCK_ROUTER_PARAMS.filename = "first.pdf";
  download.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
});
afterEach(async () => {
  try { await tree?.unmount(); } finally { tree = undefined; client.clear(); delete MOCK_ROUTER_PARAMS.filename; }
});

function fileFixture() {
  const remove = jest.fn();
  return { remove, file: { delete: remove, uri: "file:///fixture.pdf" } as unknown as File };
}

it("aborts an in-flight transfer on unmount and discards a raced, unowned file", async () => {
  const fixture = fileFixture();
  let complete!: (file: File) => void;
  download.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  tree = await render(route());
  const signal = download.mock.calls[0]?.[2];
  expect(signal?.aborted).toBe(false);
  await tree.unmount();
  tree = undefined;
  expect(signal?.aborted).toBe(true);
  await act(async () => { complete(fixture.file); });
  expect(fixture.remove).toHaveBeenCalledTimes(1);
});

it("aborts the old route attempt on a path change and leaves the new file usable", async () => {
  const old = fileFixture();
  const current = fileFixture();
  let complete!: (file: File) => void;
  download.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; })).mockResolvedValueOnce(current.file);
  tree = await render(route());
  const firstSignal = download.mock.calls[0]?.[2];
  MOCK_ROUTER_PARAMS.filename = "second.pdf";
  await tree.rerender(route());
  const secondSignal = download.mock.calls[1]?.[2];
  expect(firstSignal?.aborted).toBe(true);
  expect(secondSignal).not.toBe(firstSignal);
  expect(secondSignal?.aborted).toBe(false);
  await act(async () => { complete(old.file); });
  expect(old.remove).toHaveBeenCalledTimes(1);
  expect(await tree.findByRole("button", { name: "فتح في العارض" })).toBeTruthy();
  await tree.unmount();
  tree = undefined;
  expect(current.remove).not.toHaveBeenCalled();
});

it("uses a fresh signal on explicit retry after a transfer failure", async () => {
  download.mockRejectedValueOnce(new Error("unavailable")).mockResolvedValueOnce(fileFixture().file);
  tree = await render(route());
  await fireEvent.press(await tree.findByRole("button", { name: "إعادة المحاولة" }));
  expect(await tree.findByRole("button", { name: "فتح في العارض" })).toBeTruthy();
  expect(download.mock.calls[0]?.[2]?.aborted).toBe(true);
  expect(download.mock.calls[1]?.[2]?.aborted).toBe(false);
});
