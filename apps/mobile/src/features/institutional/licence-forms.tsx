/** Record a licence and move its status (web LicensesPage, same routes and capability). */
import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { institutionalApi, type LicenseInput, type OperationalLicense } from "@/api/institutional";
import { useSheetMark } from "@/hooks/useSheetMark";
import { humanizeError } from "@/lib/errors";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Sheet } from "@/components/ui/surfaces";
import { Button } from "@/components/ui/pressables";
import { Field, SelectField, normalizeDigits } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";
import { LICENSE_KIND_LABELS, LICENSE_STATUS_LABELS, labelOf } from "./labels";

export const LICENSE_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["ACTIVE"],
  ACTIVE: ["RENEWED", "SUSPENDED", "REVOKED", "EXPIRED"],
  RENEWED: ["SUSPENDED", "REVOKED", "EXPIRED"],
  SUSPENDED: ["ACTIVE", "REVOKED", "EXPIRED"],
};

/** No button here or on the web leads back out of these, so they take a second tap. */
const FINAL_STATUSES = ["REVOKED", "EXPIRED"];

const EMPTY = { kind: "", authorityCode: "", licenseNumber: "", issuedAt: "", expiresAt: "", conditions: "", documentRef: "" };

/** Empty is fine; otherwise a date that exists. */
function dateProblem(value: string): boolean {
  if (!value) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== value;
}

export function LicenceRegisterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...patch }));
  const authorities = useQuery({
    queryKey: ["inst-catalog", "authorities"],
    queryFn: () => institutionalApi.listRegulatoryAuthorities(),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const kindOptions = Object.entries(LICENSE_KIND_LABELS).map(([id, label]) => ({ id, label: label as string }));
  const authorityOptions = (authorities.data ?? []).map((a) => ({ id: a.code, label: a.nameAr }));
  const badDate = dateProblem(draft.issuedAt) || dateProblem(draft.expiresAt);

  const mark = useSheetMark(open, [draft]);
  const create = useMutation({
    mutationFn: (input: LicenseInput) => institutionalApi.createLicense(input),
    onMutate: () => mark(),
    onSuccess: (_data, _input, mine) => {
      void qc.invalidateQueries({ queryKey: ["inst"] });
      toast.success("سُجِّل الترخيص");
      if (!mine?.()) return; // a later sheet is not this reply's to clear
      setDraft(EMPTY);
      onClose();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذَّر التسجيل"),
  });

  const submit = () =>
    create.mutate({
      kind: draft.kind,
      authorityCode: draft.authorityCode,
      licenseNumber: draft.licenseNumber.trim() || undefined,
      issuedAt: draft.issuedAt || undefined,
      expiresAt: draft.expiresAt || undefined,
      conditions: draft.conditions.trim() || undefined,
      documentRef: draft.documentRef.trim() || undefined,
    });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="تسجيل ترخيص/إذن"
      footer={
        <Button
          label={create.isPending ? "جارٍ التسجيل…" : "تسجيل"}
          disabled={create.isPending || !draft.kind || !draft.authorityCode || badDate}
          onPress={submit}
        />
      }
    >
      <View style={{ gap: sp[12] }}>
        <SelectField
          label="النوع"
          value={kindOptions.find((o) => o.id === draft.kind) ?? null}
          options={kindOptions}
          onSelect={(kind) => set({ kind })}
        />
        <SelectField
          label="الجهة المانحة"
          value={authorityOptions.find((o) => o.id === draft.authorityCode) ?? null}
          options={authorityOptions}
          onSelect={(authorityCode) => set({ authorityCode })}
          loading={authorities.isLoading}
          error={authorities.isError ? humanizeError(authorities.error) : undefined}
        />
        <Field label="رقم الترخيص/الإذن" accessibilityLabel="رقم الترخيص/الإذن" value={draft.licenseNumber} onChangeText={(licenseNumber) => set({ licenseNumber })} maxLength={80} />
        <Field label="تاريخ الإصدار" accessibilityLabel="تاريخ الإصدار" value={draft.issuedAt} onChangeText={(v) => set({ issuedAt: normalizeDigits(v) })} hint="بصيغة YYYY-MM-DD" />
        <Field label="تاريخ الانتهاء" accessibilityLabel="تاريخ الانتهاء" value={draft.expiresAt} onChangeText={(v) => set({ expiresAt: normalizeDigits(v) })} hint="بصيغة YYYY-MM-DD" />
        {badDate ? <T variant="sm" color="danger">اكتب تاريخًا صحيحًا بصيغة YYYY-MM-DD.</T> : null}
        <Field label="الشروط" accessibilityLabel="الشروط" value={draft.conditions} onChangeText={(conditions) => set({ conditions })} maxLength={400} />
        <Field label="مرجع المستند" accessibilityLabel="مرجع المستند" value={draft.documentRef} onChangeText={(documentRef) => set({ documentRef })} maxLength={120} />
      </View>
    </Sheet>
  );
}

export function LicenceStatusSheet({ licence, onClose }: { licence: OperationalLicense | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);
  const close = () => {
    setConfirming(null);
    onClose();
  };
  const mark = useSheetMark(licence !== null, [licence?.id]);
  const move = useMutation({
    mutationFn: (v: { id: string; status: string }) => institutionalApi.updateLicenseStatus(v.id, v.status),
    onMutate: () => mark(),
    onSuccess: (_data, _v, mine) => {
      void qc.invalidateQueries({ queryKey: ["inst"] });
      toast.success("حُدِّثت حالة الترخيص");
      if (mine?.()) close();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذَّر التحديث"),
  });

  return (
    <Sheet open={licence !== null} onClose={close} title="حالة الترخيص">
      {licence ? (
        <View style={{ gap: sp[12] }}>
          <T variant="sm" color="muted">
            {`${labelOf(LICENSE_KIND_LABELS, licence.kind)}${licence.licenseNumber ? ` · ${licence.licenseNumber}` : ""} · ${labelOf(LICENSE_STATUS_LABELS, licence.status)}`}
          </T>
          {confirming ? (
            <>
              <T variant="sm" color="danger">
                {confirming === "REVOKED" ? "إلغاء الترخيص نهائي ولا رجعة فيه." : "لا يمكن التراجع عن «منتهي» من هنا."}
              </T>
              <Button
                label={`تأكيد: ${labelOf(LICENSE_STATUS_LABELS, confirming)}`}
                kind="danger"
                disabled={move.isPending}
                onPress={() => move.mutate({ id: licence.id, status: confirming })}
              />
              <Button label="تراجع" kind="ghost" onPress={() => setConfirming(null)} />
            </>
          ) : (
            (LICENSE_TRANSITIONS[licence.status] ?? []).map((next) => (
              <Button
                key={next}
                label={`تغيير إلى: ${labelOf(LICENSE_STATUS_LABELS, next)}`}
                kind={next === "REVOKED" ? "danger" : "ghost"}
                disabled={move.isPending}
                onPress={() =>
                  FINAL_STATUSES.includes(next) ? setConfirming(next) : move.mutate({ id: licence.id, status: next })
                }
              />
            ))
          )}
          <T variant="xs" color="faint">
            أي تغيير يلغي تحقّق ULARA السابق. «ملغى» لا رجعة فيه، و«منتهي» لا يمكن التراجع عنه من هنا.
          </T>
        </View>
      ) : null}
    </Sheet>
  );
}
