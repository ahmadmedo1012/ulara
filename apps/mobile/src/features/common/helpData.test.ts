import { FAQS } from "./helpData";

it("routes authorized testers to their issued account without bundling shared sign-in details", () => {
  const answer = FAQS.find(({ q }) => q === "كيف أجرّب المنصّة؟")?.a ?? "";
  expect(answer).toContain("الحساب الذي وصلك من فريق أُلارا عبر القناة المعتمدة");
  expect(answer).toContain("فتح التسجيل");
  expect(answer).not.toMatch(/@|\d{6,}/);
});


it("points password recovery to the existing request screen without promising delivery", () => {
  const answer = FAQS.find(({ q }) => q.startsWith("نسيت كلمة المرور"))?.a ?? "";
  expect(answer).toContain("من شاشة الدخول");
  expect(answer).toContain("إذا لم تصلك رسالة");
  expect(answer).not.toMatch(/@|\d{6,}/);
});
