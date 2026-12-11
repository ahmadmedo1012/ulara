import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { teacherApi } from "@/api/teacher";
import type { Submission } from "@/api/types";
import { AssignSubmitSheet } from "./components";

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
