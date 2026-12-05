import { dedupeById, nextPageParam, type PagedPage } from "@/components/ui/data";
import type { PageMeta } from "@/api/types";

const meta = (m: Partial<PageMeta>): PageMeta => ({ page: 1, limit: 2, total: 5, totalPages: 3, ...m });
const page = (ids: string[], m: PageMeta | null): PagedPage<{ id: string }> => ({ rows: ids.map((id) => ({ id })), meta: m });

describe("nextPageParam (cursor mode)", () => {
  it("follows nextCursor", () => {
    expect(nextPageParam(page(["a", "b"], meta({ nextCursor: "b" })), 1, 2, true)).toBe("b");
  });
  it("ends on null, empty or missing nextCursor (no loop on an older deploy)", () => {
    expect(nextPageParam(page(["a"], meta({ nextCursor: null })), 1, 2, true)).toBeUndefined();
    expect(nextPageParam(page(["a"], meta({ nextCursor: "" })), 1, 2, true)).toBeUndefined();
    expect(nextPageParam(page(["a", "b"], meta({})), 1, 2, true)).toBeUndefined();
    expect(nextPageParam(page(["a", "b"], null), 1, 2, true)).toBeUndefined();
  });
});

describe("nextPageParam (page mode, unchanged)", () => {
  it("uses totalPages", () => {
    expect(nextPageParam(page(["a", "b"], meta({})), 1, 2, false)).toBe(2);
    expect(nextPageParam(page(["a", "b"], meta({})), 3, 2, false)).toBeUndefined();
  });
  it("without meta guesses from a full page", () => {
    expect(nextPageParam(page(["a", "b"], null), 1, 2, false)).toBe(2);
    expect(nextPageParam(page(["a"], null), 1, 2, false)).toBeUndefined();
  });
});

describe("dedupeById", () => {
  it("keeps first occurrence, preserves order", () => {
    expect(dedupeById([{ id: "a" }, { id: "b" }, { id: "a" }, { id: "c" }]).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
  it("returns the same array when nothing repeats (stable identity)", () => {
    const rows = [{ id: "a" }, { id: "b" }];
    expect(dedupeById(rows)).toBe(rows);
  });
  it("passes rows without ids through", () => {
    expect(dedupeById([1, 1, 2] as unknown[])).toEqual([1, 1, 2]);
  });
});
