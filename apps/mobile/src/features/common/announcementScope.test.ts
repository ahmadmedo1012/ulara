import { announcementScopeLabel } from "./announcementScope";

it("names the institution, not the platform, on an institution admin's post", () => {
  expect(announcementScopeLabel({ scope: "PLATFORM", scopeId: "inst1" })).toBe("كل المؤسّسة");
});

it("keeps the platform label when no institution is attached", () => {
  expect(announcementScopeLabel({ scope: "PLATFORM", scopeId: null })).toBe("كل المنصة");
  expect(announcementScopeLabel({ scope: "PLATFORM" })).toBe("كل المنصة");
});

it("leaves the other scopes alone", () => {
  expect(announcementScopeLabel({ scope: "FACULTY", scopeId: "f1" })).toBe("كلّيّة");
  expect(announcementScopeLabel({ scope: "NEW" })).toBe("NEW");
});
