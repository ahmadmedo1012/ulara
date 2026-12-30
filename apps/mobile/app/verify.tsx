/** /verify — anyone holding a certificate's code can check it (web VerifyCertificatePage). */
import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  certificatesApi,
  formatCertificateCode,
  normalizeCertificateCode,
  type CheckedCertificate,
} from "@/api/certificates";
import { ApiError } from "@/api/client";
import { StackHeader } from "@/components/shell/AppTopBar";
import { Screen } from "@/components/ui/screen";
import { T } from "@/components/ui/text";
import { Card } from "@/components/ui/surfaces";
import { Field, normalizeDigits } from "@/components/ui/fields";
import { Button } from "@/components/ui/pressables";
import { sp } from "@/design/tokens";
import { fullDate } from "@/lib/format";

export default function VerifyCertificate() {
  const params = useLocalSearchParams<{ code?: string }>();
  const opened = normalizeCertificateCode(params.code ?? "");
  const [typed, setTyped] = useState(opened ? formatCertificateCode(opened) : "");
  const [code, setCode] = useState(opened);
  const check = useQuery({
    queryKey: ["certificate", code],
    queryFn: () => certificatesApi.verify(code),
    enabled: code !== "",
    retry: false,
    // A saved answer may predate a revocation: ask every time, keep nothing.
    staleTime: 0,
    gcTime: 0,
  });
  const notFound = check.error instanceof ApiError && check.error.status === 404;
  const found = check.isFetchedAfterMount ? check.data : undefined;
  const failed = check.isError || (!found && check.fetchStatus === "paused");
  const submit = () => {
    const next = normalizeCertificateCode(typed);
    if (!next) return;
    if (next === code) void check.refetch();
    else setCode(next);
  };

  return (
    <Screen scroll>
      <StackHeader title="التحقّق من شهادة" />
      <View style={{ gap: sp[12], paddingTop: sp[12] }}>
        <Field
          label="رمز الشهادة"
          accessibilityLabel="رمز الشهادة"
          hint="XXXX-XXXX-XXXX-XXXX"
          value={typed}
          onChangeText={(v) => setTyped(normalizeDigits(v))}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
          onSubmitEditing={submit}
        />
        <Button label="تحقّق" disabled={!typed.trim()} onPress={submit} />
        {code === "" ? null : notFound ? (
          <T variant="body" weight="bold">لا توجد شهادة بهذا الرمز. راجع الرمز وأعد المحاولة.</T>
        ) : failed ? (
          <>
            <T variant="body">تعذّر التحقّق الآن.</T>
            <Button label="إعادة المحاولة" kind="ghost" small onPress={() => void check.refetch()} />
          </>
        ) : !found ? (
          <T variant="body" color="muted">جارٍ التحقّق…</T>
        ) : (
          <Result found={found} />
        )}
        <T variant="xs" color="muted">
          {`شهادة الحضور تثبت حضور الدورة كما سجّلته الجهة المصدرة. ليست مؤهّلًا دراسيًا ولا اعتمادًا من ULARA${
            found && !found.licenceVerifiedAtIssue ? "، ولم تتحقّق ULARA من ترخيص الجهة" : ""
          }.`}
        </T>
      </View>
    </Screen>
  );
}

function Result({ found }: { found: CheckedCertificate }) {
  const rows: [string, string | null][] = [
    ["الاسم", found.holderName],
    ["الدورة", found.courseName],
    ["الجهة المصدرة", found.institutionName],
    ["مدّة الدفعة", found.runStartsAt && found.runEndsAt ? `من ${fullDate(found.runStartsAt)} إلى ${fullDate(found.runEndsAt)}` : null],
    ["تاريخ الإصدار", fullDate(found.issuedAt)],
  ];
  return (
    <Card style={{ gap: sp[10] }}>
      <T variant="h4" weight="bold">{found.status === "VALID" ? "شهادة حضور سارية" : "شهادة حضور ملغاة"}</T>
      {found.revokedAt ? <T variant="sm" color="danger">{`أُلغيت في ${fullDate(found.revokedAt)}`}</T> : null}
      {found.providerSuspended ? (
        <T variant="sm" weight="bold" color="danger" accessibilityRole="alert">
          {`الجهة المصدرة موقوفة حاليًا.${found.status === "VALID" ? " هذه الشهادة صدرت قبل الإيقاف وتبقى سارية." : ""}`}
        </T>
      ) : null}
      {rows.map(([label, value]) =>
        value ? (
          <View key={label}>
            <T variant="xs" color="muted">{label}</T>
            <T variant="body">{value}</T>
          </View>
        ) : null,
      )}
    </Card>
  );
}
