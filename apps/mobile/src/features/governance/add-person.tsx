/** A provider adds a trainee to one run, or (with no run) a new trainer (web AddPerson). */
import { useState } from "react";
import { Share, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type CourseRun, type NewPerson } from "@/api/admin";
import { humanizeError } from "@/lib/errors";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Field } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";

const EMPTY = { firstName: "", lastName: "", email: "", specialty: "" };

export function AddPerson({ run, onAdded }: { run: CourseRun | null; onAdded: () => void }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...patch }));
  const [added, setAdded] = useState<{ userId: string; name: string; created: boolean } | null>(null);
  // Never cached: the link sets a password.
  const link = useMutation({ mutationFn: (userId: string) => adminApi.passwordLink(userId), gcTime: 0 });
  const ready = !!(draft.firstName.trim() && draft.lastName.trim() && draft.email.includes("@") && (run || draft.specialty.trim().length >= 2));

  const add = useMutation({
    mutationFn: async ({ runId, specialty, ...person }: NewPerson & { runId: string | null; specialty: string }) => {
      const result = runId
        ? await adminApi.addTrainee(runId, person)
        : { ...(await adminApi.addTrainer({ ...person, specialty })), created: true };
      return { ...result, name: `${person.firstName} ${person.lastName}` };
    },
    onSuccess: (result, sent) => {
      setAdded(result);
      setDraft(EMPTY);
      link.reset();
      if (!sent.runId) void qc.invalidateQueries({ queryKey: ["admin", "users"] });
      onAdded();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذّرت الإضافة"),
  });

  return (
    <View style={{ gap: sp[12] }}>
      {added ? (
        <View style={{ gap: sp[8] }}>
          <T variant="body" weight="medium">أُضيف {added.name}.</T>
          {!added.created ? (
            <T variant="sm" color="muted">له حساب لديكم من قبل، ويدخل بكلمة مروره.</T>
          ) : link.data ? (
            <>
              <T variant="sm" color="muted">سلّم الرابط لصاحبه فقط. صالح ثلاثين دقيقة ولمرة واحدة.</T>
              <T variant="xs" selectable>{link.data.url}</T>
              <Button label="مشاركة الرابط" kind="ghost" small onPress={() => void Share.share({ message: link.data!.url })} />
            </>
          ) : (
            <>
              <T variant="sm" color="muted">ليست له كلمة مرور بعد. يعيّنها من «نسيت كلمة المرور»، أو برابط تسلّمه له الآن.</T>
              <Button label="رابط تعيين كلمة المرور" kind="ghost" small loading={link.isPending} disabled={link.isPending} onPress={() => link.mutate(added.userId)} />
              {link.isError ? <T variant="sm" color="danger">{humanizeError(link.error)}</T> : null}
            </>
          )}
        </View>
      ) : null}
      <Field label="الاسم" value={draft.firstName} onChangeText={(firstName) => set({ firstName })} maxLength={60} accessibilityLabel="الاسم" />
      <Field label="اللقب" value={draft.lastName} onChangeText={(lastName) => set({ lastName })} maxLength={60} accessibilityLabel="اللقب" />
      <Field label="البريد الإلكتروني" value={draft.email} onChangeText={(email) => set({ email })} maxLength={120} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="البريد الإلكتروني" />
      {run ? null : (
        <Field label="التخصّص" value={draft.specialty} onChangeText={(specialty) => set({ specialty })} maxLength={120} accessibilityLabel="التخصّص" />
      )}
      <Button label="إضافة" kind="accent" loading={add.isPending} disabled={!ready || add.isPending} onPress={() =>
        add.mutate({
          runId: run?.id ?? null,
          firstName: draft.firstName.trim(),
          lastName: draft.lastName.trim(),
          email: draft.email.trim(),
          specialty: draft.specialty.trim(),
        })
      } />
    </View>
  );
}
