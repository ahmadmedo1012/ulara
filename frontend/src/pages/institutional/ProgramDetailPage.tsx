/**
 * r352 §G (cont.) — program detail: versions lifecycle (DRAFT →
 * APPROVED → ACTIVE → RETIRED, one ACTIVE per program) + the plan's
 * course links (add/remove existing institution courses — the course
 * entity itself belongs to the existing courses surfaces).
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import { useEffect, useState } from 'react';
import { CancelledError, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Plus, Trash2, Compass } from 'lucide-react';
import { PageFrame, PageHeader, DataSheet, SheetEmpty, type DataSheetColumn } from '../../components/patterns';
import { toast } from '../../lib/toast';
import { formatDate, formatInt } from '../../utils/numbers';
import { api, unwrap } from '../../lib/api';
import { withInstitutionScope } from '../../lib/queryClient';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { serverError,
  DetailList, InstFormDialog, InstSection, InstStates, StatusFlag,
  type InstField, type InstFormValues,
} from '../../components/institutional/kit';
import { Icon } from '../../components/Icon';
import {
  useMyCapabilities, useProgram, useVersionCourses, useInstActions } from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import {
  PROGRAM_COURSE_KIND_LABELS, PROGRAM_KIND_LABELS, PROGRAM_STATUS_LABELS,
  VERSION_STATUS_LABELS,
} from '../../lib/institutional/labels';
import type { ProgramCourseRow, ProgramVersion } from '../../lib/institutional/types';

/** The version lifecycle transitions (contract §7 — enforced server-side). */
const VERSION_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['APPROVED'],
  APPROVED: ['ACTIVE'],
  ACTIVE: ['RETIRED'],
  RETIRED: [],
};

/** Minimal course row — the courses catalog shape the plan links to. */
interface CourseOption { id: string; name: string; code: string }

export function InstitutionProgramDetailPage() {
  const words = useTenantWords();
  const { id } = useParams<{ id: string }>();
  const scope = useInstitutionScope();
  const institutionSlug = useAuthStore((s) => s.currentInstitution?.slug);
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('PROGRAMS_MANAGE') ?? false;

  const programQuery = useProgram(id ?? null);
  const [versionId, setVersionId] = useState<string | null>(null);
  const mutations = useInstActions(['programs'], {
    update: (i: { id: string; input: Parameters<typeof instApi.updateProgram>[1] }) =>
      instApi.updateProgram(i.id, i.input),
    createVersion: (i: { programId: string; input: Parameters<typeof instApi.createProgramVersion>[1] }) =>
      instApi.createProgramVersion(i.programId, i.input),
    updateVersion: (i: { id: string; input: Parameters<typeof instApi.updateProgramVersion>[1] }) =>
      instApi.updateProgramVersion(i.id, i.input),
    addCourse: (i: { versionId: string; input: Parameters<typeof instApi.addVersionCourse>[1] }) =>
      instApi.addVersionCourse(i.versionId, i.input),
    removeCourse: (i: { versionId: string; courseId: string }) =>
      instApi.removeVersionCourse(i.versionId, i.courseId),
  });

  const [versionOpen, setVersionOpen] = useState(false);
  const [courseTarget, setCourseTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const program = programQuery.data;
  const versions = program?.versions ?? [];
  const activeVersion = versionId
    ? versions.find((v) => v.id === versionId)
    : versions.find((v) => v.status === 'ACTIVE') ?? versions[0] ?? null;
  const coursesQueryState = useVersionCourses(activeVersion?.id ?? null);

  const courseDialogKey = JSON.stringify([scope, activeVersion?.id]);

  const versionFields: InstField[] = [
    { kind: 'text', name: 'label', label: 'وسم الإصدار', required: true, maxLength: 60, hint: 'مثال: خطة 2027.' },
    { kind: 'date', name: 'effectiveFrom', label: 'ساري من' },
    { kind: 'text', name: 'approvalRef', label: 'مرجع الاعتماد', maxLength: 120 },
  ];

  const submitVersion = async (values: InstFormValues): Promise<string | void> => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.createVersion({
        programId: id,
        input: {
          label: values.label as string,
          effectiveFrom: values.effectiveFrom as string | undefined,
          approvalRef: values.approvalRef as string | undefined,
        },
      });
      toast.success('أُنشئ إصدار الخطة (مسودة)');
      setVersionOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر إنشاء الإصدار.');
    } finally {
      setBusy(false);
    }
  };

  const submitCourse = async (values: InstFormValues): Promise<string | void> => {
    if (!activeVersion || !scope || useAuthStore.getState().currentInstitution?.id !== scope) return 'اختر إصدار الخطة في مؤسستك الحالية أولًا.';
    setBusy(true);
    try {
      await mutations.addCourse({
        versionId: activeVersion.id,
        input: {
          courseId: values.courseId as string,
          termNo: values.termNo as number | undefined,
          kind: String(values.kind),
          creditHours: values.creditHours as number | undefined,
        },
      });
      toast.success(words.provider ? 'أُضيفت الدورة إلى الخطة' : 'أُضيف المقرر إلى الخطة');
      setCourseTarget(null);
    } catch (err) {
      return serverError(err, words.provider ? 'تعذَّر إضافة الدورة (تأكد أنها من دورات مؤسستك).' : 'تعذَّر إضافة المقرر (تأكد أنه من مقررات مؤسستك).');
    } finally {
      setBusy(false);
    }
  };

  const advanceVersion = async (v: ProgramVersion, next: string) => {
    setBusy(true);
    try {
      await mutations.updateVersion({ id: v.id, input: { status: next } });
      toast.success(`انتقل الإصدار إلى: ${VERSION_STATUS_LABELS[next as keyof typeof VERSION_STATUS_LABELS]}`);
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر تغيير حالة الإصدار.'));
    } finally {
      setBusy(false);
    }
  };

  const removeCourse = async (courseId: string) => {
    if (!activeVersion) return;
    setBusy(true);
    try {
      await mutations.removeCourse({ versionId: activeVersion.id, courseId });
      toast.success(words.provider ? 'أُزيلت الدورة من الخطة' : 'أُزيل المقرر من الخطة');
    } catch (err) {
      toast.error(serverError(err, words.provider ? 'تعذَّر إزالة الدورة.' : 'تعذَّر إزالة المقرر.'));
    } finally {
      setBusy(false);
    }
  };

  const advanceProgram = async (next: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.update({ id, input: { status: next } });
      toast.success('حُدِّثت حالة البرنامج');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر تحديث حالة البرنامج.'));
    } finally {
      setBusy(false);
    }
  };

  /* R359 — the versions register: the label is the row's title, the
   * status rides the flat flag, the course count is the numeric mono
   * datum, the lifecycle buttons ride the label-less action cell; the
   * inspected version pins accent via the row tone. */
  const versionColumns: DataSheetColumn<ProgramVersion>[] = [
    { key: 'label', label: 'الإصدار', render: (v) => <span className="sg-cell-title">{v.label}</span> },
    { key: 'from', label: 'ساري من', render: (v) => (v.effectiveFrom ? formatDate(v.effectiveFrom) : '—') },
    { key: 'status', label: 'الحالة', render: (v) => <StatusFlag value={v.status} labels={VERSION_STATUS_LABELS} /> },
    { key: 'courses', label: words.provider ? 'الدورات' : 'المقررات', numeric: true, render: (v) => (v._count?.courses != null ? formatInt(v._count.courses) : '—') },
    {
      key: 'actions', label: 'إجراءات', noLabel: true,
      render: (v) => {
        const moves = canManage ? (VERSION_TRANSITIONS[v.status] ?? []) : [];
        return moves.length > 0 ? (
          <span className="inst-actions">
            {moves.map((next) => (
              <button
                key={next}
                type="button"
                className="btn ghost sm"
                disabled={busy}
                onClick={(e) => { e.stopPropagation(); void advanceVersion(v, next); }}
              >
                {VERSION_STATUS_LABELS[next as keyof typeof VERSION_STATUS_LABELS]}
              </button>
            ))}
          </span>
        ) : null;
      },
    },
  ];

  /* R359 — the plan-courses register: the linked course is the title,
   * term/hours ride the numeric mono cells, the removal is the
   * label-less action cell (the course entity stays in its own
   * surfaces — this register only links it into the plan). */
  const courseColumns: DataSheetColumn<ProgramCourseRow>[] = [
    {
      key: 'course', label: words.provider ? 'الدورة' : 'المقرر',
      render: (row) => (row.course ? <><bdi>{row.course.code}</bdi> — {row.course.name}</> : row.courseId),
    },
    { key: 'kind', label: 'الصنف', render: (row) => PROGRAM_COURSE_KIND_LABELS[row.kind] },
    { key: 'term', label: 'الفصل', numeric: true, render: (row) => (row.termNo != null ? formatInt(row.termNo) : '—') },
    ...(words.provider ? [] : [{ key: 'hours', label: 'الساعات', numeric: true, render: (row: ProgramCourseRow) => (row.creditHours != null ? formatInt(row.creditHours) : '—') }]),
    ...(canManage ? [{
      key: 'remove', label: 'إزالة', noLabel: true,
      render: (row: ProgramCourseRow) => (
        <button type="button" className="btn ghost sm" aria-label={`إزالة ${row.course?.name ?? ''}`} disabled={busy} onClick={() => removeCourse(row.courseId)}>
          <Icon icon={Trash2} size={16} />
        </button>
      ),
    }] : []),
  ];

  return (
    <PageFrame width="default">
      <PageHeader icon={Compass}
        title={program?.nameAr ?? 'تفاصيل البرنامج'}
        eyebrow="البرامج والخطط الدراسية"
        keepDescription description={program ? (<>{PROGRAM_KIND_LABELS[program.kind]} · رمز <bdi>{program.code}</bdi></>) : undefined}
        meta={program ? <StatusFlag value={program.status} labels={PROGRAM_STATUS_LABELS} /> : null}
        breadcrumbs={[{ label: 'البرامج', to: '/institution/programs' }]}
      />
      <InstStates isLoading={programQuery.isLoading} error={programQuery.error} isEmpty={!program}>
        {program && (
          <>
            <InstSection
              index="01"
              caption="PROGRAM"
              title="بيانات البرنامج"
              actions={canManage && (
                <span className="inst-actions">
                  {program.status === 'DRAFT' && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceProgram('APPROVED')}>اعتماد</button>}
                  {program.status === 'APPROVED' && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceProgram('ACTIVE')}>تفعيل</button>}
                  {program.status === 'ACTIVE' && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceProgram('SUSPENDED')}>إيقاف مؤقت</button>}
                  {program.status === 'SUSPENDED' && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceProgram('ACTIVE')}>إعادة تفعيل</button>}
                </span>
              )}
            >
              <DetailList
                items={[
                  { label: 'المدة', value: program.durationMonths ? `${formatInt(program.durationMonths)} شهر` : null },
                  ...(words.provider ? [] : [{ label: 'الساعات المعتمدة', value: program.totalCreditHours != null ? formatInt(program.totalCreditHours) : null }]),
                  { label: 'مرجع الاعتماد', value: program.approvalRef ? <bdi>{program.approvalRef}</bdi> : null },
                ]}
              />
            </InstSection>

            <InstSection
              index="02"
              caption="CURRICULUM VERSIONS"
              title="إصدارات الخطة الدراسية"
              description="إصدار واحد نشط لكل برنامج (قاعدة الخادم). انتقالات: مسودة ← معتمدة ← سارية ← متقاعدة."
              actions={canManage && (
                <button type="button" className="btn primary sm" onClick={() => setVersionOpen(true)}>
                  <Icon icon={Plus} size={16} /> إصدار جديد
                </button>
              )}
            >
              {versions.length === 0 ? (
                <div className="inst-state">
                  <SheetEmpty
                    code="NO VERSIONS"
                    title="لا إصدارات بعد"
                    desc="أنشئ الإصدار الأول من الخطة الدراسية. يبدأ مسودة، ثم اعتماد، ثم سريان."
                  />
                </div>
              ) : (
                <DataSheet
                  caption="إصدارات الخطة الدراسية"
                  columns={versionColumns}
                  rows={versions}
                  rowTone={(v) => (activeVersion?.id === v.id ? 'signal' : undefined)}
                  onRowClick={(v) => setVersionId(v.id)}
                />
              )}
            </InstSection>

            {activeVersion && (
              <InstSection
                index="03"
                caption="PLAN COURSES"
                title={words.provider ? `دورات الخطة: ${activeVersion.label}` : `مقررات الخطة: ${activeVersion.label}`}
                description={words.provider ? 'ربط الدورات القائمة بالخطة. الدورة نفسها تُدار من إدارة الدورات.' : 'ربط المقررات القائمة بالخطة. المقرر نفسه يُدار من إدارة المقررات.'}
                actions={canManage && (
                  <button type="button" className="btn primary sm" onClick={() => setCourseTarget(courseDialogKey)}>
                    <Icon icon={Plus} size={16} /> {' '}{words.provider ? 'ربط دورة' : 'ربط مقرر'}
                  </button>
                )}
              >
                <InstStates
                  isLoading={false}
                  error={coursesQueryState.error}
                  isEmpty={!coursesQueryState.isLoading && (coursesQueryState.data ?? []).length === 0}
                  empty={(
                    <SheetEmpty
                      code="NO COURSES"
                      title={words.provider ? 'لا دورات في هذه الخطة' : 'لا مقررات في هذه الخطة'}
                      desc={words.provider ? 'اربط دورات مؤسستك القائمة بالخطة من زر «ربط دورة». لا تُنشأ نسخ مكررة هنا.' : 'اربط مقررات مؤسستك القائمة بالخطة من زر «ربط مقرر». لا تُنشأ نسخ مكررة هنا.'}
                    />
                  )}
                >
                  <DataSheet
                    caption={words.provider ? 'دورات الخطة' : 'مقررات الخطة الدراسية'}
                    columns={courseColumns}
                    rows={coursesQueryState.data ?? []}
                    loading={coursesQueryState.isLoading}
                  />
                </InstStates>
              </InstSection>
            )}

            <p className="inst-crumb ulara-break">
              <Link to="/institution/students">{words.provider ? 'التسجيل والمنح للبرنامج تتم من قسم المتدرّبين ←' : 'التسجيل والمنح للبرنامج تتم من قسم الطلاب والمتدربين ←'}</Link>
            </p>
          </>
        )}
      </InstStates>

      <InstFormDialog open={versionOpen} title="إصدار خطة جديد" fields={versionFields} submitLabel="إنشاء" busy={busy} onCancel={() => setVersionOpen(false)} onSubmit={submitVersion} />
      {activeVersion && scope && institutionSlug && (
        <PlanCourseDialog
          key={courseDialogKey}
          open={courseTarget === courseDialogKey}
          scope={scope}
          institutionSlug={institutionSlug}
          busy={busy}
          onCancel={() => setCourseTarget(null)}
          onSave={submitCourse}
        />
      )}
    </PageFrame>
  );
}

const PLAN_COURSE_FIELDS: InstField[] = [
  { kind: 'search', name: 'search', label: 'البحث في مقررات المؤسسة', placeholder: 'اسم المقرر أو رمزه…', maxLength: 120 },
  { kind: 'select', name: 'courseId', label: 'المقرر', required: true, options: [] },
  { kind: 'number', name: 'termNo', label: 'الفصل داخل الخطة', min: 1, max: 16 },
  {
    kind: 'select', name: 'kind', label: 'الصنف داخل الخطة', required: true,
    options: Object.entries(PROGRAM_COURSE_KIND_LABELS).map(([value, label]) => ({ value, label })),
  },
  { kind: 'number', name: 'creditHours', label: 'الساعات المعتمدة', min: 0, max: 30 },
];

function PlanCourseDialog({ open, scope, institutionSlug, busy, onCancel, onSave }: {
  open: boolean;
  scope: string;
  institutionSlug: string;
  busy: boolean;
  onCancel: () => void;
  onSave: (values: InstFormValues) => Promise<string | void>;
}) {
  const words = useTenantWords();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<CourseOption>();
  useEffect(() => {
    if (!open || q === search) return;
    const timer = setTimeout(() => setQ(search), 250);
    return () => clearTimeout(timer);
  }, [open, q, search]);

  const scopeIsCurrent = () => {
    const current = useAuthStore.getState().currentInstitution;
    return current?.id === scope && current?.slug === institutionSlug;
  };
  const catalog = useQuery({
    queryKey: withInstitutionScope(['inst', 'plan-course-catalog', institutionSlug, q], scope),
    enabled: () => open && scopeIsCurrent(),
    queryFn: ({ signal }) => {
      if (!scopeIsCurrent() || signal.aborted) throw new CancelledError({ revert: true });
      return unwrap<CourseOption[]>(api.get('/courses', { params: { limit: 100, institutionSlug, q: q || undefined }, signal }));
    },
  });
  const loading = search !== q || catalog.isPending;
  // Don't offer a previous search's rows, but hold on to a deliberate choice in this dialog.
  const results = !loading && !catalog.isError ? catalog.data ?? [] : [];
  const options = picked && !results.some((course) => course.id === picked.id) ? [picked, ...results] : results;
  const reset = () => { setSearch(''); setQ(''); setPicked(undefined); };

  return (
    <InstFormDialog
      open={open}
      title={words.provider ? 'ربط دورة بالخطة' : 'ربط مقرر بالخطة'}
      description={words.provider ? 'ابحث بالاسم أو الرمز في دورات مؤسستك. تُعرض حتى 100 نتيجة في كل بحث.' : 'ابحث بالاسم أو الرمز في مقررات مؤسستك. تُعرض حتى 100 نتيجة في كل بحث.'}
      fields={words.provider
        ? PLAN_COURSE_FIELDS.filter((f) => f.name !== 'creditHours').map((f) => (f.name === 'search'
          ? { ...f, label: 'البحث في دورات المؤسسة', placeholder: 'اسم الدورة أو رمزها…' }
          : f.name === 'courseId' ? { ...f, label: 'الدورة' } : f))
        : PLAN_COURSE_FIELDS}
      selectOverrides={{ courseId: {
        options: options.map((course) => ({ value: course.id, label: `${course.code} — ${course.name}` })),
        status: loading ? <p className="inst-hint" role="status">{words.provider ? 'جارٍ تحميل قائمة الدورات…' : 'جارٍ تحميل قائمة المقررات…'}</p>
          : catalog.isError ? (
            <div role="alert" className="inst-filters">
              <p className="inst-hint">{words.provider ? 'تعذَّر تحميل قائمة الدورات.' : 'تعذَّر تحميل قائمة المقررات.'}</p>
              <button type="button" className="btn ghost sm" onClick={() => { void catalog.refetch({ cancelRefetch: false }); }}>إعادة المحاولة</button>
            </div>
          ) : results.length === 0 ? <p className="inst-hint" role="status">{words.provider ? 'لا دورات تطابق البحث.' : 'لا مقررات تطابق البحث.'}</p> : null,
      } }}
      submitLabel="ربط"
      busy={busy}
      onFieldChange={(name, value) => {
        if (name === 'search') setSearch(String(value).trim());
        if (name === 'courseId') setPicked(options.find((course) => course.id === value));
      }}
      onCancel={() => { reset(); onCancel(); }}
      onSubmit={async (values) => {
        if (!scopeIsCurrent() || !options.some((course) => course.id === values.courseId)) return words.provider ? 'اختر دورة من دورات مؤسستك الحالية.' : 'اختر مقررًا من مقررات مؤسستك الحالية.';
        const error = await onSave(values);
        if (!error) reset();
        return error;
      }}
    />
  );
}
