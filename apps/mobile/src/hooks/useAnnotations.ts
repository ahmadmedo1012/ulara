import { useMutation, useQueryClient } from "@tanstack/react-query";
import { researchApi } from "@/api/research";
import { toast } from "@/components/ui/toast";
import { haptics } from "@/haptics";
import { humanizeError } from "@/lib/errors";

/**
 * Delete one paper annotation. A failed delete used to be silent (the row
 * just stayed); now it says why and refetches so the list shows server truth.
 */
export function useDeleteAnnotation(paperId: string | null) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["research", "annotations", paperId] });
  return useMutation({
    mutationFn: (id: string) => researchApi.deleteAnnotation(id),
    onSuccess: refresh,
    onError: (e) => {
      haptics.notify("error");
      toast.error(humanizeError(e), "تعذّر حذف التعليق");
      void refresh();
    },
  });
}
