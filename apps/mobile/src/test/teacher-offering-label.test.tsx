/** The picker label keeps «(CODE · TERM)» as one unbreakable LTR isolate. */
import type { TeacherOffering } from "@/api/teacher";
import { offeringLabel } from "@/features/teacher/components";

it("isolates the bracketed code and term and leaves no break inside it", () => {
  const label = offeringLabel({
    course: { name: "هياكل البيانات", code: "DS302" },
    term: "2024-FALL",
  } as unknown as TeacherOffering);
  expect(label).toBe("هياكل البيانات \u2066(DS302\u00A0·\u00A02024-\u2060FALL)\u2069");
  const tail = label.slice(label.indexOf("\u2066"));
  expect(tail).not.toContain(" ");
});
