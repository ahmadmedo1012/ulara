/**
 * r352 §G (practical training) — work-based training placements:
 * the practical/practicum side of the programs (host unit or external
 * host, supervisor, period, status, evaluation summary + score).
 */
import { useEffect, useMemo, useState } from 'react';
import { Plus, Briefcase } from 'lucide-react';
import { PageFrame, PageHeader } from '../../components/patterns';
import { toast } from '../../lib/toast';
import { formatDate, formatPctValue } from '../../utils/numbers';

import { serverError, StatusFlag,
  InstFilters, InstFormDialog, InstPagedTable, InstSection, InstSelect,
  type InstColumn, type InstField, type InstFormValues,
} from '../../components/institutional/kit';
import { KpiBand } from '../../components/patterns';
import { useInstitutionScope } from '../../stores/auth.store';
import { Icon } from '../../components/Icon';
import {
  useActiveLearnerOptions, useMyCapabilities, useOrgUnitTree, usePeople, usePlacements, useInstActions } from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import { PLACEMENT_STATUS_LABELS } from '../../lib/institutional/labels';
import type { TrainingPlacement } from '../../lib/institutional/types';
import { flattenUnits } from '../../lib/institutional/orgUnitOptions';

const PLACE_UNIT: [string, string, string, string] = ['تدريب واحد', 'تدريبان', 'تدريبات', 'تدريب'];

const EVALUATE_FIELDS: InstField[] = [
  { kind: 'textarea', name: 'evaluationSummary', label: 'خلاصة التقييم', rows: 3, maxLength: 600 },
  { kind: 'number', name: 'evaluationScore', label: 'درجة التقييم', min: 0, max: 100, step: 0.1 },
  { kind: 'select', name: 'status', label: 'الحالة', options: Object.entries(PLACEMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
];

function placementLearnerName(p: TrainingPlacement): string {
  return p.learnerProfile?.fullNameAr
    ?? (p.student ? `${p.student.firstName} ${p.student.lastName}` : 'متدرب غير مرتبط');
}

// Prisma Decimal scores arrive as strings on the wire. Keep zero as a score,
// not as the empty optional field, and do not turn a blank string into zero.
function placementScore(value: TrainingPlacement['evaluationScore']): number | undefined {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return undefined;
  const score = Number(value);
  return Number.isFinite(score) ? score : undefined;
}

/* r416 (role-workspaces audit): the picker's source of truth is the
 * generalized learner register — the StudentsPage contract (this
 * file's own header note says the legacy /admin/students surface is
 * NOT this register). The old loadLearners was dead three ways: the
 * legacy surface caps limit at 50 so limit=100 was a 400 the catch
 * swallowed (the REQUIRED picker stayed empty — the form could never
 * submit); it returned USER ids while placementCreateSchema resolves
 * a StudentProfile/LearnerProfile id; and it required ADMIN/OWNER, so
 * a QUALITY member with PROGRAMS_MANAGE was 403'd anyway. The register
 * query is capability-honest and the submit sends learnerProfileId —
 * the schema's native path (either/or by .strict() refine). */
export function InstitutionTrainingPage() {
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('PROGRAMS_MANAGE') ?? false;
  const scope = useInstitutionScope();

  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const placementsQuery = usePlacements({ status: status || undefined, page, limit: 20 });
  const treeQuery = useOrgUnitTree();
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const mutations = useInstActions(['placements'], {
    create: (i: Parameters<typeof instApi.createPlacement>[0]) => instApi.createPlacement(i),
    update: (i: { id: string; input: Parameters<typeof instApi.updatePlacement>[1] }) =>
      instApi.updatePlacement(i.id, i.input),
  });

  const [openScope, setOpenScope] = useState<typeof scope>(null);
  useEffect(() => setOpenScope(null), [scope]);
  const open = canManage && scope !== null && openScope === scope;
  const activeLearnersQuery = useActiveLearnerOptions(open);
  const pickerPending = activeLearnersQuery.isFetching || !activeLearnersQuery.data
    ? activeLearnersQuery.isError && !activeLearnersQuery.isFetching
      ? <div><p role="alert">تعذّر تحميل المتعلمين النشطين.</p><button type="button" className="btn ghost sm" onClick={() => void activeLearnersQuery.refetch()}>إعادة المحاولة</button></div>
      : <p role="status">جارٍ تحميل المتعلمين النشطين…</p>
    : null;
  const [evaluateTarget, setEvaluateTarget] = useState<TrainingPlacement | null>(null);
  const [busy, setBusy] = useState(false);
  // InstFormDialog resets on new defaults. Capture them once per opened row,
  // not again on a pending write, failed write, or list refresh.
  const evaluationInitial = useMemo<InstFormValues | undefined>(() => evaluateTarget ? {
    evaluationSummary: evaluateTarget.evaluationSummary ?? '',
    evaluationScore: placementScore(evaluateTarget.evaluationScore) ?? '',
    status: evaluateTarget.status,
  } : undefined, [evaluateTarget]);

  const unitOptions = useMemo(() => (treeQuery.data ? flattenUnits(treeQuery.data) : [])
    .filter((u) => u.status === 'ACTIVE')
    .map((u) => ({ value: u.id, label: u.nameAr })), [treeQuery.data]);
  const supervisorOptions = useMemo(() => (peopleQuery.data?.data ?? []).map((p) => ({ value: p.id, label: p.fullNameAr })), [peopleQuery.data]);

  const fields = useMemo<InstField[]>(() => [
    {
      kind: 'select', name: 'learnerProfileId', label: 'الطالب/المتدرب', required: true,
      options: activeLearnersQuery.data ?? [],
      hint: 'سجل المتعلمين العام (طلاب ومتدربون) — النشطون فقط، لأنّ إسناد التدريب لمتعلم غير نشط يرفضه الخادم.',
    },
    { kind: 'select', name: 'hostOrgUnitId', label: 'الوحدة المستضيفة (داخليًا)', options: unitOptions },
    { kind: 'text', name: 'externalHost', label: 'الجهة المستضيفة الخارجية', maxLength: 160, hint: 'إن كان التدريب لدى جهة خارج المؤسسة.' },
    { kind: 'select', name: 'supervisorPersonId', label: 'المشرف', options: supervisorOptions },
    { kind: 'date', name: 'startsAt', label: 'تاريخ البدء', required: true },
    { kind: 'date', name: 'endsAt', label: 'تاريخ الانتهاء' },
  ], [activeLearnersQuery.data, unitOptions, supervisorOptions]);

  const submit = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      await mutations.create({
        learnerProfileId: values.learnerProfileId as string,
        hostOrgUnitId: values.hostOrgUnitId as string | undefined,
        externalHost: values.externalHost as string | undefined,
        supervisorPersonId: values.supervisorPersonId as string | undefined,
        startsAt: values.startsAt as string,
        endsAt: values.endsAt as string | undefined,
      });
      toast.success('خُطِّط التدريب العملي');
      setOpenScope(null);
    } catch (err) {
      return serverError(err, 'تعذَّر إنشاء التدريب.');
    } finally {
      setBusy(false);
    }
  };

  const submitEvaluation = async (values: InstFormValues): Promise<string | void> => {
    if (!evaluateTarget || !evaluationInitial) return;
    // The form omits blank fields. An empty summary is a supported PATCH,
    // but the API has no way to remove a stored score (null/empty coerce to 0).
    const summary = typeof values.evaluationSummary === 'string' ? values.evaluationSummary.trim() : '';
    const score = placementScore(values.evaluationScore as string | number | undefined);
    if (score === undefined && typeof evaluationInitial.evaluationScore === 'number') {
      return 'لا يمكن حذف درجة محفوظة. أعد الدرجة الحالية أو أدخل درجة بين 0 و100.';
    }
    const status = values.status as string | undefined;
    if (!status) return 'اختر حالة التدريب.';
    // Prefill is for context, not permission to rewrite untouched fields.
    const input = {
      evaluationSummary: summary !== evaluationInitial.evaluationSummary ? summary : undefined,
      evaluationScore: score !== evaluationInitial.evaluationScore ? score : undefined,
      status: status !== evaluationInitial.status ? status : undefined,
    };
    if (Object.values(input).every((value) => value === undefined)) {
      setEvaluateTarget(null);
      return;
    }
    setBusy(true);
    try {
      await mutations.update({ id: evaluateTarget.id, input });
      toast.success('حُفظ تقييم التدريب');
      setEvaluateTarget(null);
    } catch (err) {
      return serverError(err, 'تعذَّر حفظ التقييم.');
    } finally {
      setBusy(false);
    }
  };

  const columns: Array<InstColumn<TrainingPlacement>> = [
    {
      head: 'الطالب/المتدرب',
      cell: (p) => <bdi>{placementLearnerName(p)}</bdi>,
    },
    { head: 'الجهة المستضيفة', cell: (p) => p.externalHost ?? p.hostOrgUnit?.nameAr ?? 'داخل المؤسسة' },
    { head: 'منذ', cell: (p) => formatDate(p.startsAt) },
    { head: 'الحالة', cell: (p) => <StatusFlag value={p.status} labels={PLACEMENT_STATUS_LABELS} /> },
    {
      head: 'التقييم', mobileHidden: true, numeric: true,
      cell: (p) => formatPctValue(placementScore(p.evaluationScore)) || '—',
    },
    {
      head: 'إجراءات', mobileHidden: true,
      cell: (p) => canManage ? (
        <button type="button" className="btn ghost sm" onClick={() => setEvaluateTarget(p)}>تقييم</button>
      ) : <span className="inst-na ulara-break">—</span>,
    },
  ];

  return (
    <PageFrame width="wide">
      <PageHeader icon={Briefcase}
        title="التدريب العملي والتطبيقي"
        eyebrow="مساحة العمل المؤسسية"
        description="تدريبات العمل الميدانية والورشية لدى وحدات المؤسسة أو جهات خارجية. بالإشراف والتقييم وتوثيق الكفاءات."
        meta={canManage ? (
          <button type="button" className="btn primary sm" onClick={() => setOpenScope(scope)}>
            <Icon icon={Plus} size={16} /> تدريب جديد
          </button>
        ) : null}
      />

      {/* R359 — the placements facts ride the KPI band (gated on the
          institution context like the family's other registers). */}
      {scope !== null && (
        <KpiBand
          items={[
            {
              index: '01',
              caption: 'PLACEMENTS',
              label: 'التدريبات (الاستعلام الحالي)',
              value: placementsQuery.data?.meta.total ?? 0,
              empty: placementsQuery.data == null,
            },
            {
              index: '02',
              caption: 'RESULTS',
              label: 'نتائج الصفحة الحاليّة',
              value: placementsQuery.data?.data.length ?? 0,
              empty: placementsQuery.data == null,
            },
            {
              index: '03',
              caption: 'HOST UNITS',
              label: 'الوحدات المستضيفة النشطة',
              value: unitOptions.length,
              empty: treeQuery.data == null,
            },
          ]}
        />
      )}

      <InstFilters>
        <InstSelect
          ariaLabel="تصفية بحالة التدريب"
          anyLabel="كل الحالات"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          options={Object.entries(PLACEMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </InstFilters>

      <InstSection index="01" caption="PLACEMENTS" title="سجلّ التدريبات العملية" pad="none">
      <InstPagedTable
        query={placementsQuery}
        columns={columns}
        rowKey={(p) => p.id}
        ariaLabel="قائمة التدريبات العملية"
        unit={PLACE_UNIT}
        onPage={setPage}
      />
      </InstSection>

      <InstFormDialog open={open} title="تدريب عملي جديد" fields={fields} pendingContent={pickerPending} submitLabel="تخطيط" busy={busy} onCancel={() => setOpenScope(null)} onSubmit={submit} />
      {evaluateTarget && (
        <InstFormDialog
          open
          title={`تقييم التدريب: ${placementLearnerName(evaluateTarget)}`}
          fields={EVALUATE_FIELDS}
          initialValues={evaluationInitial}
          submitLabel="حفظ التقييم"
          busy={busy}
          onCancel={() => setEvaluateTarget(null)}
          onSubmit={submitEvaluation}
        />
      )}
    </PageFrame>
  );
}

