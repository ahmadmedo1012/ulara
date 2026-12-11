import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { teacherApi } from "@/api/teacher";
import type { Submission } from "@/api/types";
import { AssignSubmitSheet, materialRoute } from "./components";

it("rejects a plaintext attachment before posting, then submits a trimmed HTTPS URL", async () => {
  const qc = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  const submit = jest.spyOn(teacherApi, "submitAssignment").mockResolvedValue({ status: "LATE" } as Submission);
  try {
    const r = await render(<QueryClientProvider client={qc}><AssignSubmitSheet open onClose={jest.fn()} offeringId="o1" assignment={{ id: "a1", title: "تسليم مسألة" }} /></QueryClientProvider>);
    const field = r.getByLabelText("رابط ملف (اختياري)");
    await fireEvent.changeText(field, "http://example.test/notes.pdf");
    await fireEvent.press(r.getByLabelText("تسليم الواجب"));
    expect(submit).not.toHaveBeenCalled();
    expect(r.getByRole("alert")).toHaveTextContent(/رابط الملف يجب أن يبدأ/);
    await fireEvent.changeText(field, "  https://example.test/notes.pdf  ");
    await fireEvent.press(r.getByLabelText("تسليم الواجب"));
    await waitFor(() => expect(submit).toHaveBeenCalledWith("o1", "a1", { textAnswer: undefined, fileUrl: "https://example.test/notes.pdf" }));
    expect(await r.findByText("تمّ التسليم — بعد الموعد النهائي")).toBeTruthy();
  } finally {
    submit.mockRestore();
    qc.clear();
  }
});


it("keeps protected files on their own namespace and external documents on their exact origin", () => {
  const api = "https://u.example/api/v1";
  expect(materialRoute("/api/v1/files/materials/file.pdf", "مادة", api)).toMatchObject({ kind: "document", filename: "file.pdf" });
  expect(materialRoute("https://u.example/api/v1/files/papers/paper.pdf", "بحث", api)).toMatchObject({ kind: "document", path: expect.stringContaining("?ns=papers&") });
  expect(materialRoute("https://library.example/api/v1/files/materials/file.pdf?ref=course", "ملف", api)).toEqual({ kind: "browser", url: "https://library.example/api/v1/files/materials/file.pdf?ref=course" });
  expect(materialRoute("/media/syllabus.docx", "مقرر", api)).toEqual({ kind: "browser", url: "https://u.example/media/syllabus.docx" });
  expect(materialRoute("http://library.example/file.pdf", "ملف", api)).toBeNull();
  expect(materialRoute("", "ملف", api)).toBeNull();
});
