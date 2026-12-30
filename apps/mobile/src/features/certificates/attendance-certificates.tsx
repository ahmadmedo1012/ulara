/** The learner's certificates of attendance (web MyCertificates). Nothing for those who have none. */
import { View } from "react-native";
import { router } from "expo-router";
import type { UseQueryResult } from "@tanstack/react-query";
import { formatCertificateCode, type MyRunCertificate } from "@/api/certificates";
import { T } from "@/components/ui/text";
import { LedgerRow, RowList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { sp } from "@/design/tokens";
import { fullDate } from "@/lib/format";

export function AttendanceCertificates({ query }: { query: UseQueryResult<MyRunCertificate[]> }) {
  const rows = Array.isArray(query.data) ? query.data : [];
  return (
    <View style={{ gap: sp[8] }}>
      {query.isError ? (
        <>
          <T variant="sm" color="muted">تعذّر تحميل شهادات الحضور.</T>
          <Button label="إعادة تحميل شهادات الحضور" kind="ghost" small onPress={() => void query.refetch()} />
        </>
      ) : null}
      {rows.length > 0 ? (
        <>
          <T variant="h4" weight="bold">شهادات الحضور</T>
          <RowList>
            {rows.map((row, i) => (
              <LedgerRow
                key={row.id}
                last={i === rows.length - 1}
                accessibilityLabel={`التحقّق من شهادة ${row.courseName}`}
                onPress={() => router.push({ pathname: "/verify", params: { code: row.code } })}
              >
                <T variant="body" weight="bold">{row.courseName}</T>
                <T variant="xs" color="muted">
                  {`${row.institutionName} · ${fullDate(row.issuedAt)}${row.revokedAt ? " · ملغاة" : ""}`}
                </T>
                {/* left-to-right mark: groups of digits must not reorder in Arabic text */}
                <T variant="xs" color="faint">{`\u200E${formatCertificateCode(row.code)}\u200E`}</T>
              </LedgerRow>
            ))}
          </RowList>
        </>
      ) : null}
      <Button label="تحقّق من شهادة برمز" kind="ghost" small onPress={() => router.push("/verify")} />
    </View>
  );
}
