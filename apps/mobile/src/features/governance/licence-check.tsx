/**
 * The owner's check of the licences an institution recorded (web
 * LicenceCheck parity). An institution cannot issue attendance certificates
 * until a licence in force has been checked here.
 */
import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ownerApi, type RecordedLicence } from "@/api/owner";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { ConfirmDialog } from "@/components/ui/surfaces";
import { RowList, LedgerRow } from "@/components/ui/data";
import { SkeletonList, ErrorState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { LICENSE_KIND_LABELS, LICENSE_STATUS_LABELS, labelOf } from "@/features/institutional/labels";
import { humanizeError } from "@/lib/errors";
import { fullDate } from "@/lib/format";

/** The server only accepts a check of a licence that is in force. */
const inForce = (l: RecordedLicence) =>
  (l.status === "ACTIVE" || l.status === "RENEWED") && (!l.expiresAt || new Date(l.expiresAt) > new Date());

const nameOf = (l: RecordedLicence) =>
  `${labelOf(LICENSE_KIND_LABELS, l.kind)}${l.licenseNumber ? ` ${l.licenseNumber}` : ""}`;

export function LicenceCheck({ institutionId, institutionName }: { institutionId: string; institutionName: string }) {
  const qc = useQueryClient();
  const key = ["owner", "licences", institutionId];
  // The record as it was when the owner tapped: the server refuses the write if it changed since.
  const [target, setTarget] = useState<RecordedLicence | null>(null);
  const licences = useQuery({ queryKey: key, queryFn: () => ownerApi.institutionLicences(institutionId) });
  const check = useMutation({
    mutationFn: (l: RecordedLicence) => ownerApi.verifyLicence(l.id, !l.verifiedAt, l.updatedAt),
    onSuccess: (_data, l) => toast.success(l.verifiedAt ? "سُحب التحقّق." : "حُفظ التحقّق.", nameOf(l)),
    onError: (e) => toast.error(humanizeError(e), "لم يُحفظ التحقّق"),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  if (licences.isLoading) return <SkeletonList rows={2} />;
  if (licences.isError) {
    return <ErrorState compact message={humanizeError(licences.error)} onRetry={() => void licences.refetch()} />;
  }
  const rows = Array.isArray(licences.data) ? licences.data : [];
  if (rows.length === 0) {
    return (
      <T variant="body" color="muted">
        لم تسجّل الجهة أي ترخيص بعد.
      </T>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <T variant="sm" color="muted">
        لا تُصدر الجهة شهادات حضور قبل أن تتحقّق أنت من ترخيص ساري لها.
      </T>
      <RowList>
        {rows.map((l, i) => (
          <LedgerRow key={l.id} last={i === rows.length - 1}>
            <View style={{ gap: 4 }}>
              <T variant="body" weight="bold">
                {nameOf(l)}
              </T>
              <T variant="xs" color="muted">
                {[
                  l.authority?.nameAr,
                  labelOf(LICENSE_STATUS_LABELS, l.status),
                  l.expiresAt ? `ينتهي ${fullDate(l.expiresAt)}` : null,
                  l.documentRef ? `مرجع الوثيقة: ${l.documentRef}` : null,
                  l.verifiedAt ? `تحقّقتَ منه في ${fullDate(l.verifiedAt)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
              {l.verifiedAt || inForce(l) ? (
                <View style={{ alignSelf: "flex-start" }}>
                  <Button
                    label={l.verifiedAt ? "سحب التحقّق" : "تأكيد التحقّق"}
                    kind={l.verifiedAt ? "danger" : "primary"}
                    small
                    disabled={check.isPending}
                    onPress={() => setTarget(l)}
                  />
                </View>
              ) : null}
            </View>
          </LedgerRow>
        ))}
      </RowList>
      <ConfirmDialog
        open={target !== null}
        title={target?.verifiedAt ? "سحب التحقّق من الترخيص" : "تأكيد التحقّق من الترخيص"}
        message={
          target
            ? target.verifiedAt
              ? `سحب تحقّقك من «${nameOf(target)}» لدى «${institutionName}». دون ترخيص ساري متحقَّق منه لا تُصدر الجهة شهادات حضور.`
              : `تؤكّد أنك راجعت «${nameOf(target)}» لدى «${institutionName}»، وبعدها تستطيع الجهة إصدار شهادات حضور.`
            : ""
        }
        confirmLabel={target?.verifiedAt ? "سحب" : "تأكيد"}
        danger={!!target?.verifiedAt}
        onConfirm={() => {
          if (target) check.mutate(target);
          setTarget(null);
        }}
        onCancel={() => setTarget(null)}
      />
    </View>
  );
}
