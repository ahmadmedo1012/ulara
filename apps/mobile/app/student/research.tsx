import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import FileText from "lucide-react-native/icons/file-text";
import ScanSearch from "lucide-react-native/icons/scan-search";
import Upload from "lucide-react-native/icons/upload";
import type { File } from "expo-file-system";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { studentApi } from "@/api/student";
import { researchApi } from "@/api/research";
import { learningApi } from "@/api/learning";
import { effectivePdfMaxMiB, pickPdf, uploadRawPdf, validatePdf } from "@/api/pdf";
import type { ResearchPaper } from "@/api/types";
import { useSession } from "@/auth/session";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Badge, Card, SimulatedBadge, Sheet } from "@/components/ui/surfaces";
import { Button } from "@/components/ui/pressables";
import { Field, SelectField } from "@/components/ui/fields";
import { LedgerRow, RowList, ProgressBar } from "@/components/ui/data";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { fullDate, latn } from "@/lib/format";
import { humanizeError } from "@/lib/errors";
import { haptics } from "@/haptics";
import { PAPER_STATUS_LABEL, PAPER_STATUS_TONE, SectionNote, scanLine } from "@/features/student/more";
import { PushFrame } from "@/features/student/components";

type ResearchScope = { userId: string | null; epoch: number; scope: string | null };
type PaperSelection = ResearchScope & { id: string };

const researchFeedKey = ({ userId, epoch, scope }: ResearchScope) =>
  ["research", "mine", userId, epoch, scope] as const;

function sameResearchScope(a: ResearchScope, b: ResearchScope) {
  return a.userId === b.userId && a.epoch === b.epoch && a.scope === b.scope;
}

function currentResearchScope(): ResearchScope {
  const { user, sessionEpoch } = useSession.getState();
  return { userId: user?.id ?? null, epoch: sessionEpoch, scope: user?.currentInstitution?.id ?? null };
}

/**
 * /student/research — بحوثي (web ResearchPage parity): paper rows with the
 * status-flow chips, the declared-simulation scan results, an upload sheet
 * (deep PDF validation → raw upload with progress → create → scan), and a
 * detail sheet with the real file deep link. extractedText never renders.
 */
export default function ResearchScreen() {
  const provider = useIsTrainingProvider();
  const p = usePalette();
  const scope = useInstitutionScope();
  const userId = useSession((s) => s.user?.id ?? null);
  const epoch = useSession((s) => s.sessionEpoch);
  const context = { userId, epoch, scope };
  const qc = useQueryClient();
  const mine = useQuery({
    queryKey: researchFeedKey(context),
    queryFn: () => studentApi.myResearch(),
    // A terminal 401 clears the session and advances its epoch. Do not
    // let that new key launch another unauthenticated Research request.
    enabled: userId !== null,
  });
  const papers = mine.data ?? [];

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selected, setSelected] = useState<PaperSelection | null>(null);
  const selection = selected && sameResearchScope(selected, context) ? selected : null;
  if (selected && !selection) setSelected(null);
  const detail = papers.find((paper) => paper.id === selection?.id) ?? null;

  const scan = useMutation({
    mutationFn: ({ id }: PaperSelection) => researchApi.scan(id),
    onSuccess: async (updated, target) => {
      if (updated.id !== target.id || !sameResearchScope(target, currentResearchScope())) return;
      const queryKey = researchFeedKey(target);
      // Don't let a read started before the scan overwrite the acknowledged result.
      await qc.cancelQueries({ queryKey, exact: true });
      if (!sameResearchScope(target, currentResearchScope())) return;
      qc.setQueryData<ResearchPaper[]>(queryKey, (rows) => rows?.map((row) =>
        row.id === target.id && (row.status === "UPLOADED" || row.status === "SCANNING")
          ? { ...row, status: updated.status, plagiarismPct: updated.plagiarismPct, aiContentPct: updated.aiContentPct, scannedAt: updated.scannedAt }
          : row,
      ));
      void qc.invalidateQueries({ queryKey, exact: true });
      toast.success("اكتمل الفحص — النتائج معروضة على البحث.", "فحص النزاهة");
    },
    onError: (e, target) => {
      if (sameResearchScope(target, currentResearchScope())) toast.error(humanizeError(e), "تعذَّر إجراء الفحص");
    },
  });

  if (userId === null) {
    return (
      <PushFrame title="بحوثي" kicker="البحوث العلمية">
        <ErrorState message="سجّل الدخول لعرض بحوثك." />
      </PushFrame>
    );
  }

  return (
    <PushFrame title="بحوثي" kicker="البحوث العلمية">
      <SectionNote>
        {provider ? "ارفع بحوثك، اعرضها على فحص الانتحال وكشف الذكاء الاصطناعي (نسخة تجريبية)، ثم أرسلها لمدرّبك للتقييم والنشر في مكتبة المركز." : "ارفع بحوثك، اعرضها على فحص الانتحال وكشف الذكاء الاصطناعي (نسخة تجريبية)، ثم أرسلها لأستاذك للتقييم والنشر في مكتبة الجامعة."}
      </SectionNote>
      <Button
        label="رفع بحث جديد"
        kind="accent"
        icon={<Upload size={16} color={p.accentFg} />}
        onPress={() => setUploadOpen(true)}
      />

      {mine.isLoading ? (
        <SkeletonList rows={4} />
      ) : mine.isError ? (
        <ErrorState message={humanizeError(mine.error)} onRetry={() => mine.refetch()} />
      ) : papers.length === 0 ? (
        <EmptyState
          icon={<FileText size={24} color={p.textFaint} />}
          title="لم ترفع أي بحث بعد"
          message={provider ? "ابدأ برفع أول بحث لك ليتم فحصه ثم تقييمه من قبل المدرّب." : "ابدأ برفع أول بحث لك ليتم فحصه ثم تقييمه من قبل الأستاذ."}
          actionLabel="رفع بحث جديد"
          onAction={() => setUploadOpen(true)}
        />
      ) : (
        <RowList>
          {papers.map((paper, i) => (
            <LedgerRow
              key={paper.id}
              last={i === papers.length - 1}
              onPress={() => setSelected({ ...context, id: paper.id })}
              accessibilityLabel={`تفاصيل البحث: ${paper.title}`}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6], flexWrap: "wrap" }}>
                <Badge
                  label={PAPER_STATUS_LABEL[paper.status] ?? "حالة غير معروفة"}
                  tone={PAPER_STATUS_TONE[paper.status] ?? "grey"}
                />
                {paper.plagiarismPct != null || paper.aiContentPct != null ? <SimulatedBadge /> : null}
                {paper.grade != null ? <Badge label={`${latn(paper.grade)}/20`} tone="yellow" /> : null}
              </View>
              <T variant="bodyLg" weight="bold">
                {paper.title}
              </T>
              <T variant="sm" color="muted">
                {paper.uploadedAt ? `رُفع: ${fullDate(paper.uploadedAt)}` : "—"}
              </T>
              {(paper.plagiarismPct != null || paper.aiContentPct != null) && (
                <T variant="xs" color="secondary">
                  {scanLine(paper.plagiarismPct, paper.aiContentPct)}
                </T>
              )}
            </LedgerRow>
          ))}
        </RowList>
      )}

      <DetailSheet
        paper={detail}
        onClose={() => setSelected(null)}
        scanning={Boolean(detail && scan.isPending && scan.variables.id === detail.id && sameResearchScope(scan.variables, context))}
        onScan={() => selection && detail && scan.mutate(selection)}
      />

      <UploadSheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onDone={() => {
          setUploadOpen(false);
          void qc.invalidateQueries({ queryKey: ["research"] });
        }}
      />
    </PushFrame>
  );
}

/* ── Paper detail sheet ────────────────────────────────────────────── */
function DetailSheet({
  paper,
  onClose,
  scanning,
  onScan,
}: {
  paper: ResearchPaper | null;
  onClose: () => void;
  scanning: boolean;
  onScan: () => void;
}) {
  const provider = useIsTrainingProvider();
  const p = usePalette();
  if (!paper) return null;
  const hasResults = paper.plagiarismPct != null || paper.aiContentPct != null;
  return (
    <Sheet open={!!paper} onClose={onClose} title={paper.title}>
      <View style={{ gap: sp[12] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6], flexWrap: "wrap" }}>
          <Badge
            label={PAPER_STATUS_LABEL[paper.status] ?? "حالة غير معروفة"}
            tone={PAPER_STATUS_TONE[paper.status] ?? "grey"}
          />
          <SimulatedBadge note="الفحص" />
        </View>

        {paper.abstract ? (
          <View style={{ gap: sp[4] }}>
            <T variant="sm" weight="bold">
              الملخّص
            </T>
            <T variant="body" color="secondary">
              {paper.abstract}
            </T>
          </View>
        ) : null}

        {hasResults ? (
          <Card style={{ gap: sp[4] }}>
            <T variant="sm" weight="bold">
              نتائج الفحص
            </T>
            <T variant="body" color="secondary">
              {scanLine(paper.plagiarismPct, paper.aiContentPct)}
            </T>
            <T variant="xs" color="muted">
              عيّنة
            </T>
          </Card>
        ) : paper.status === "SCANNING" ? (
          <SectionNote>الفحص الأوتوماتيكي يجري — النتائج تظهر هنا تلقائياً.</SectionNote>
        ) : (
          <SectionNote>لم يُجرَ الفحص بعد.</SectionNote>
        )}

        {paper.status === "CHECKS_FAILED" ? (
          <T variant="sm" color="danger">
            تجاوز البحث حدود الفحص المسموحة (نسخة تجريبية) — ارفع نسخة معدّلة.
          </T>
        ) : null}

        {paper.grade != null ? (
          <Card style={{ gap: sp[4] }}>
            <T variant="sm" weight="bold">
              {provider ? "تقييم المدرّب" : "تقييم الأستاذ"}
            </T>
            <T variant="bodyLg" weight="bold">
              {`${latn(paper.grade)} / 20`}
            </T>
            {paper.feedback ? (
              <T variant="body" color="secondary">
                {paper.feedback}
              </T>
            ) : null}
          </Card>
        ) : null}

        {paper.status === "UPLOADED" ? (
          <View style={{ gap: sp[6] }}>
            <SectionNote>الخطوة التالية: ابدأ الفحص الأوتوماتيكي (انتحال + محتوى ذكاء اصطناعي).</SectionNote>
            <Button
              label={scanning ? "جارٍ بدء الفحص…" : "ابدأ الفحص الآن"}
              kind="ghost"
              loading={scanning}
              disabled={scanning}
              onPress={onScan}
              icon={<ScanSearch size={16} color={p.text} />}
            />
          </View>
        ) : paper.status === "CHECKS_PASSED" ? (
          <SectionNote>{provider ? "بانتظار تقييم مدرّبك — لا إجراء مطلوب منك الآن." : "بانتظار تقييم أستاذك — لا إجراء مطلوب منك الآن."}</SectionNote>
        ) : paper.status === "PUBLISHED" ? (
          <SectionNote>{provider ? "البحث متاح للجميع في مكتبة المركز." : "البحث متاح للجميع في مكتبة الجامعة."}</SectionNote>
        ) : null}

        {paper.fileUrl ? (
          <Button
            label="فتح ملف البحث"
            kind="primary"
            onPress={() =>
              router.push({
                pathname: "/document/[filename]",
                params: {
                  filename: paper.fileUrl!.split("/").pop() ?? "",
                  ns: "papers",
                  title: paper.title,
                  paper: paper.id,
                },
              } as never)
            }
            icon={<FileText size={16} color={p.primaryFg} />}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

/* ── Upload sheet ──────────────────────────────────────────────────── */
function UploadSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const provider = useIsTrainingProvider();
  const p = usePalette();
  const scope = useInstitutionScope();
  const enrollments = useQuery({
    queryKey: ["learning", "enrollments", scope],
    queryFn: () => learningApi.enrollments(),
    enabled: open,
    staleTime: 60_000,
  });
  const offeringOptions = (enrollments.data ?? []).map((e) => ({
    id: e.offering.id,
    label: `${e.offering.course.name} (${e.offering.course.code})`,
  }));

  const [title, setTitle] = useState("");
  const [abstractText, setAbstractText] = useState("");
  const [offeringId, setOfferingId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = title.trim().length >= 3 && !busy;

  const pick = async () => {
    setFileError(null);
    try {
      const picked = await pickPdf();
      if (!picked) return;
      await validatePdf(picked);
      setFile(picked);
    } catch (e) {
      setFile(null);
      setFileError(humanizeError(e));
    }
  };

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (file) {
        await validatePdf(file);
      }
      let fileUrl: string | undefined;
      if (file) {
        setProgress(0);
        const staged = (await uploadRawPdf(file, "/files/papers", (f) => setProgress(f))) as {
          fileUrl?: string;
        };
        fileUrl = staged?.fileUrl ?? undefined;
        setProgress(null);
      }
      const paper = await studentApi.submitResearch({
        title: title.trim(),
        abstract: abstractText.trim() || undefined,
        offeringId: offeringId ?? undefined,
        fileUrl,
      });
      // Honest note: the integrity scan is a deterministic simulation.
      try {
        await researchApi.scan(paper.id);
      } catch {
        // The paper row exists — the scan can be started again from its row.
      }
      toast.success((provider ? "سيخضع البحث لفحص الانتحال ثم يصل إلى مدرّبك للتقييم." : "سيخضع البحث لفحص الانتحال ثم يصل إلى أستاذك للتقييم."), "تمّ رفع البحث");
      setTitle("");
      setAbstractText("");
      setOfferingId(null);
      setFile(null);
      onDone();
    } catch (e) {
      setError(humanizeError(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const selectedOffering = offeringOptions.find((o) => o.id === offeringId) ?? null;
  const fileName = file ? ((file as unknown as { name?: string }).name ?? file.uri ?? "ملف PDF") : null;

  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="رفع بحث جديد"
      footer={
        <View style={{ gap: sp[8] }}>
          {error ? (
            <T variant="sm" color="danger">
              {error}
            </T>
          ) : null}
          {!canSubmit && !busy ? (
            <T variant="xs" color="faint">
              أكمل عنوان البحث (3 أحرف على الأقل) لتتمكّن من الرفع.
            </T>
          ) : null}
          <Button
            label={busy ? "جارٍ الرفع…" : "رفع البحث"}
            kind="primary"
            disabled={!canSubmit}
            loading={busy}
            onPress={() => void submit()}
            icon={<Upload size={16} color={p.primaryFg} />}
          />
        </View>
      }
    >
      <View style={{ gap: sp[12] }}>
        <Field
          label="عنوان البحث (مطلوب)"
          value={title}
          onChangeText={setTitle}
          placeholder="مثال: تطبيق أنماط التصميم في تطبيقات الويب"
          error={title.trim().length > 0 && title.trim().length < 3 ? "يجب أن يكون 3 أحرف على الأقل." : undefined}
        />
        <Field
          label="الملخّص (اختياري)"
          value={abstractText}
          onChangeText={setAbstractText}
          placeholder="اكتب ملخصاً مختصراً عن الفكرة، المنهج، والنتائج…"
          multiline
        />
        <SelectField
          label={provider ? "الدورة المرتبطة (اختياري)" : "المقرّر الأكاديمي المرتبط (اختياري)"}
          value={selectedOffering}
          options={offeringOptions}
          onSelect={(id) => {
            haptics.selection();
            setOfferingId(id);
          }}
          loading={enrollments.isLoading}
          sheetTitle={provider ? "دوراتك المسجَّلة" : "مقرراتك المسجَّلة"}
          emptyLabel={provider ? "لا توجد دورات مسجَّلة" : "لا توجد مقررات مسجَّلة"}
        />

        <View style={{ gap: sp[6] }}>
          <T variant="sm" weight="medium" color="secondary">
            ملف البحث (PDF، اختياري)
          </T>
          <T variant="xs" color="muted">
            {`ملفات PDF فقط، بحد أقصى ${effectivePdfMaxMiB()} ميغابايت. بدون ملف يُسجَّل البحث بعنوانه وملخصه فقط.`}
          </T>
          {fileName && !fileError ? (
            <Card style={{ gap: sp[6] }}>
              <T variant="sm" color="secondary" numberOfLines={1}>
                {fileName}
              </T>
              <Button
                label="إزالة الملف"
                kind="ghost"
                small
                disabled={busy}
                onPress={() => {
                  setFile(null);
                  setFileError(null);
                }}
              />
            </Card>
          ) : (
            <Button label="اختيار ملف PDF" kind="ghost" disabled={busy} onPress={() => void pick()} />
          )}
          {fileError ? (
            <T variant="sm" color="danger">
              {fileError}
            </T>
          ) : null}
          {progress !== null ? (
            <View style={{ gap: sp[4] }}>
              <ProgressBar ratio={progress} accent label="جارٍ رفع الملف…" />
              <T variant="xs" color="muted">
                {`جارٍ رفع الملف… ${latn(Math.round(progress * 100))}%`}
              </T>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}>
          <SimulatedBadge note="فحص النزاهة" />
          <T variant="xs" color="faint">
            يبدأ فحص النزاهة تلقائياً بعد الرفع (نسخة تجريبية).
          </T>
        </View>
      </View>
    </Sheet>
  );
}
