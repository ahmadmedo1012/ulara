import { pickerLoadError } from "./pickerState";

describe("pickerLoadError", () => {
  it("reports a failed load with nothing cached", () => {
    expect(pickerLoadError({ isError: true, isFetching: false }, "المؤسّسات")).toContain("المؤسّسات");
  });
  it("stays quiet while retrying, on success, and when cached rows exist", () => {
    expect(pickerLoadError({ isError: true, isFetching: true }, "x")).toBeUndefined();
    expect(pickerLoadError({ isError: false, isFetching: false, data: [] }, "x")).toBeUndefined();
    expect(pickerLoadError({ isError: true, isFetching: false, data: [{ id: "a" }] }, "x")).toBeUndefined();
  });
});
