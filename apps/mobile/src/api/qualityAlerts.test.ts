import { api } from "./client";
import { normalizeAlertsPage, qualityApi } from "./quality";
jest.mock("./client", () => ({ get: jest.fn(), api: jest.fn() }));

const row = (id: string) => ({ id, severity: "info", category: "content", title: id });

describe("normalizeAlertsPage", () => {
  it("paged server: rows from data.alerts, cursor from meta", () => {
    const p = normalizeAlertsPage({ data: { alerts: [row("a"), row("b")], counts: { total: 45 } }, meta: { limit: 2, total: 45, nextCursor: "b" } }, 20);
    expect(p.data.map((r) => r.id)).toEqual(["a", "b"]);
    expect(p.meta).toMatchObject({ limit: 2, total: 45, nextCursor: "b" });
  });
  it("last page: null nextCursor ends the walk", () => {
    const p = normalizeAlertsPage({ data: { alerts: [row("z")] }, meta: { limit: 20, total: 1, nextCursor: null } }, 20);
    expect(p.meta.nextCursor).toBeNull();
  });
  it("pre-paging server ({alerts,counts}) and bare arrays: one page, walk ends", () => {
    expect(normalizeAlertsPage({ alerts: [row("a")], counts: null }, 20)).toMatchObject({ data: [{ id: "a" }], meta: { total: 1, nextCursor: null } });
    expect(normalizeAlertsPage([row("a"), row("b")], 20).data).toHaveLength(2);
  });
  it("garbage becomes an empty page, never a crash", () => {
    expect(normalizeAlertsPage(null, 20).data).toEqual([]);
    expect(normalizeAlertsPage({ data: null, meta: {} }, 20).data).toEqual([]);
  });
});

describe("alertsPage transport", () => {
  it("starts with a literal empty cursor and keeps the whole envelope", async () => {
    (api as jest.Mock).mockResolvedValue({ data: { alerts: [] }, meta: {} });
    await qualityApi.alertsPage("", 20);
    expect(api).toHaveBeenCalledWith("/quality/alerts?cursor=", { method: "GET", query: { limit: 20 }, paged: true });
    await qualityApi.alertsPage("a b", 50);
    expect((api as jest.Mock).mock.calls[1][0]).toBe("/quality/alerts?cursor=a%20b");
  });
});
