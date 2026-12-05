jest.mock("./client", () => ({
  get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(),
  getPage: jest.fn(async () => ({ data: [], meta: { page: 1, limit: 30, total: 0, totalPages: 1 } })),
}));
import { getPage } from "./client";
import { studentApi } from "./student";

describe("cursor transport", () => {
  beforeEach(() => (getPage as jest.Mock).mockClear());
  it("starts the walk with a literal empty cursor in the path (client drops empty query values)", async () => {
    await studentApi.notificationsCursor("", 30);
    expect(getPage).toHaveBeenCalledWith("/notifications?cursor=", { limit: 30 });
  });
  it("continues with the encoded last id", async () => {
    await studentApi.messagesCursor("a b/1", 20);
    expect(getPage).toHaveBeenCalledWith("/messages?cursor=a%20b%2F1", { limit: 20 });
  });
});
