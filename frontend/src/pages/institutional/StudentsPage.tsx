/**
 * r352 §G (learners) — students & trainees: program enrollments (the
 * CANDIDATE→ACTIVE→…→GRADUATED lifecycle) + the statutory
 * credentials (award/revoke, rendered from the credential-type
 * catalog — never a hardcoded list) + training placements live in
 * their own section (التدريب العملي).
 *
 * r352 hardening §5: the learner register is the GENERALIZED domain
 * (GET /academic/learners — STUDENT + TRAINEE, account optional, no
 * Faculty/Department required); the enrollment/award pickers source
 * from it and submit learnerProfileId. The legacy /admin/students
 * platform-profiles surface is NOT this register.
 */
import {
  useState, Plus, PageFrame, PageHeader,
  toast, formatDate, Icon, serverError,
  DetailList, InstFilters, InstFormDialog,
  InstPagedTable, InstSection, InstStates, InstSelect,
  type InstColumn, type InstField, type InstFormValues,
} from './scaffold';
import { useEffect, useId, useMemo, useRef, type KeyboardEvent } from 'react';
import { tripoliDayKey } from '../../lib/calendar';
import { GraduationCap } from 'lucide-react';
import { InstConfirm, StatusFlag } from '../../components/institutional/kit';
import { KpiBand } from '../../components/patterns';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import {
  useActiveLearnerOptions, useCredentialTypes, useCredentials, useEnrollments, useLearners, useMyCapabilities,
  useOrgUnitTree, useStudentProgramOptions, useInstActions } from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import {
  CREDENTIAL_STATUS_LABELS, ENROLLMENT_STATUS_LABELS, LEARNER_CATEGORY_LABELS,
  LEARNER_STATUS_LABELS, ORG_UNIT_TYPE_LABELS,
} from '../../lib/institutional/labels';
import type { AwardedCredential, LearnerProfileRow, Program, ProgramEnrollment } from '../../lib/institutional/types';
import { flattenUnits } from '../../lib/institutional/orgUnitOptions';
import { TablePaginationFooter } from '../admin/TablePaginationFooter';

/** Enrollment transitions (contract §7 — server-enforced). */
const ENROLLMENT_TRANSITIONS: Record<string, string[]> = {
  CANDIDATE: ['ACTIVE', 'WITHDRAWN'],
  ACTIVE: ['ON_LEAVE', 'WITHDRAWN', 'SUSPENDED', 'COMPLETED', 'GRADUATED'],
  ON_LEAVE: ['ACTIVE', 'WITHDRAWN'],
  SUSPENDED: ['ACTIVE', 'WITHDRAWN'],
  WITHDRAWN: [],
  COMPLETED: ['GRADUATED'],
  GRADUATED: [],
};

/* r416 (role-workspaces audit): the two verbs that must ask before they
 * fire — WITHDRAWN is terminal (no transitions out, server table) and
 * SUSPENDED is the legal-discipline seat. Every other step is routine
 * progression and keeps its one-click flow. */
const ENROLLMENT_CONFIRM_NEXT = new Set(['WITHDRAWN', 'SUSPENDED']);

const STUDENT_TABS = [
  { id: 'register', label: 'السجل العام للمتعلمين' },
  { id: 'enrollments', label: 'التسجيل بالبرامج' },
  { id: 'credentials', label: 'الشهادات الممنوحة' },
] as const;
type StudentTab = typeof STUDENT_TABS[number]['id'];

const LEARNER_UNIT: [string, string, string, string] = ['متعلم واحد', 'متعلمان', 'متعلمون', 'متعلم'];
const ENROLL_UNIT: [string, string, string, string] = ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيل'];
const CRED_UNIT: [string, string, string, string] = ['شهادة واحدة', 'شهادتان', 'شهادات', 'شهادة'];

const PROGRAM_UNIT: [string, string, string, string] = ['برنامج واحد', 'برنامجان', 'برامج', 'برنامج'];
const PROGRAM_SEARCH: InstField = { kind: 'search', name: 'programSearch', label: 'البحث عن برنامج', placeholder: 'ابحث بالاسم أو الرمز…', maxLength: 120 };
type ProgramWindow = { page: number; q: string; previousMeta?: { total: number; totalPages: number } };
const FIRST_PROGRAM_PAGE: ProgramWindow = { page: 1, q: '' };

export function InstitutionStudentsPage() {
  const caps = useMyCapabilities();
  const canManagePrograms = caps.data?.has('PROGRAMS_MANAGE') ?? false;
  const canManageCredentials = caps.data?.has('CREDENTIALS_MANAGE') ?? false;
  // Learner-register writes (intake) are PEOPLE_MANAGE per contract §7.
  const canManagePeople = caps.data?.has('PEOPLE_MANAGE') ?? false;
  const scope = useInstitutionScope();

  const [tab, setTab] = useState<StudentTab>('enrollments');
  const tabsId = useId();
  const tabRefs = useRef<Partial<Record<StudentTab, HTMLButtonElement | null>>>({});
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  /* r416: the register's own status filter — the "general register"
 * hardcoded status='ACTIVE' and its status column could only ever
 * show «نشط»; CANDIDATE/SUSPENDED/WITHDRAWN learners were invisible on
 * the register built to list them (the backend fully supports ?status).
 * Empty filter = every status — the register reads as a register now. */
  const [registerStatus, setRegisterStatus] = useState('');
  /* The register/credentials tabs own their page state — the footers
   * must actually page (the old no-op onPage rendered a dead footer). */
  const [registerPage, setRegisterPage] = useState(1);
  const [credPage, setCredPage] = useState(1);
  /* r416: the destructive-verb gate — credential revoke (irreversible,
 * audited server-side) and the terminal enrollment steps ask first
 * (InstConfirm, the workspace's own legal-copy seat). */
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'revoke-credential'; target: AwardedCredential }
    | { kind: 'advance-enrollment'; target: ProgramEnrollment; next: string }
    | null
  >(null);

  const selectTab = (next: StudentTab) => {
    setTab(next);
    if (next === 'enrollments') setPage(1);
  };
  const moveTabFocus = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const count = STUDENT_TABS.length;
    const right = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    const nextIndex = event.key === 'ArrowLeft' ? (i + count - right) % count
      : event.key === 'ArrowRight' ? (i + count + right) % count
        : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : -1;
    const next = STUDENT_TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    selectTab(next.id);
    const target = tabRefs.current[next.id];
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const enrollmentsQuery = useEnrollments({ status: tab === 'enrollments' ? status || undefined : undefined, page, limit: 20 });
  const credentialsQuery = useCredentials({ page: credPage, limit: 20 });
  const credentialTypesQuery = useCredentialTypes();

  const enrollmentMutations = useInstActions(['enrollments'], {
    create: (i: Parameters<typeof instApi.createEnrollment>[0]) => instApi.createEnrollment(i),
    setStatus: (i: { id: string; status: string; completionAt?: string }) =>
      instApi.setEnrollmentStatus(i.id, i.status, i.completionAt),
  });
  const credentialMutations = useInstActions(['credentials'], {
    award: (i: Parameters<typeof instApi.awardCredential>[0]) => instApi.awardCredential(i),
    revoke: (i: { id: string; notes?: string }) => instApi.revokeCredential(i.id, i.notes),
  });

  // The generalized learner register (r416: all statuses by default, the
  // filter narrows it) — the REGISTER's source of truth.
  const learnersQuery = useLearners({ page: registerPage, limit: 100, status: registerStatus || undefined });
  // The pickers' own source of truth — ACTIVE only: the backend's
  // resolveLearner gate 400s a non-ACTIVE learner on enroll/award, so a
  // picker that lists them would offer dead choices.
  const [picker, setPicker] = useState<{ scope: typeof scope; kind: 'enroll' | 'award' } | null>(null);
  const enrollOpen = canManagePrograms && scope !== null && picker?.scope === scope && picker.kind === 'enroll';
  const awardOpen = canManageCredentials && scope !== null && picker?.scope === scope && picker.kind === 'award';
  const activeLearnersQuery = useActiveLearnerOptions(enrollOpen || awardOpen);
  const [programSearch, setProgramSearch] = useState('');
  const [programWindow, setProgramWindow] = useState(FIRST_PROGRAM_PAGE);
  const [heldProgram, setHeldProgram] = useState<Program>();
  const programOpen = enrollOpen || awardOpen;
  const programQuery = useStudentProgramOptions(programWindow.page, programWindow.q, programOpen);
  const programDebouncing = programSearch !== programWindow.q;
  const programPending = programDebouncing || programQuery.isPending || programQuery.isPlaceholderData;
  const programMatches = programPending || programQuery.isError ? [] : programQuery.data?.data ?? [];
  const programChoices = heldProgram && !programMatches.some((program) => program.id === heldProgram.id)
    ? [heldProgram, ...programMatches] : programMatches;
  const programMeta = programDebouncing ? undefined :
    (programQuery.isPlaceholderData ? undefined : programQuery.data?.meta) ?? programWindow.previousMeta;

  useEffect(() => {
    if (!programOpen || !programDebouncing) return;
    const timer = window.setTimeout(() => setProgramWindow({ q: programSearch, page: 1 }), 250);
    return () => window.clearTimeout(timer);
  }, [programOpen, programDebouncing, programSearch]);

  const closePicker = () => {
    setPicker(null);
    setProgramSearch('');
    setProgramWindow(FIRST_PROGRAM_PAGE);
    setHeldProgram(undefined);
  };
  useEffect(closePicker, [scope]);

  const programOverrides = { programId: {
    options: programChoices.map((program) => ({ value: program.id, label: `${program.code} — ${program.nameAr}` })),
    status: <>
      {programPending && <p className="inst-hint" role="status">جارٍ تحميل قائمة البرامج…</p>}
      {!programPending && programQuery.isError && (
        <div className="inst-filters" role="alert">
          <p className="inst-hint">تعذَّر تحميل قائمة البرامج.</p>
          <button type="button" className="btn ghost sm" onClick={() => void programQuery.refetch({ cancelRefetch: false })}>إعادة المحاولة</button>
        </div>
      )}
      {!programPending && !programQuery.isError && programMatches.length === 0 && <p className="inst-hint" role="status">لا برامج في نتائج البحث.</p>}
      {programMeta && programMeta.totalPages > 1 && (
        <TablePaginationFooter
          page={programWindow.page} totalPages={programMeta.totalPages} total={programMeta.total} unit={PROGRAM_UNIT}
          onPage={(page) => setProgramWindow({ ...programWindow, page, previousMeta: programMeta })}
        />
      )}
    </>,
  } };

  const changePickerField = (name: string, value: string | number | boolean) => {
    if (name === 'programSearch') setProgramSearch(String(value).trim());
    if (name === 'programId') setHeldProgram(programChoices.find((program) => program.id === value));
  };
  const validPickerSelection = (values: InstFormValues) => (
    scope !== null && useAuthStore.getState().currentInstitution?.id === scope &&
    values.programId === heldProgram?.id
  );
  const pickerPending = activeLearnersQuery.isFetching || !activeLearnersQuery.data
    ? activeLearnersQuery.isError && !activeLearnersQuery.isFetching
      ? <div><p role="alert">تعذّر تحميل المتعلمين النشطين.</p><button type="button" className="btn ghost sm" onClick={() => void activeLearnersQuery.refetch()}>إعادة المحاولة</button></div>
      : <p role="status">جارٍ تحميل المتعلمين النشطين…</p>
    : null;
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const treeQuery = useOrgUnitTree();
  const learnerMutations = useInstActions(['learners'], {
    create: (i: Parameters<typeof instApi.createLearner>[0]) => instApi.createLearner(i),
  });

  const intakeFields: InstField[] = [
    {
      kind: 'select', name: 'category', label: 'الصنف', required: true,
      options: [
        { value: 'STUDENT', label: LEARNER_CATEGORY_LABELS.STUDENT },
        { value: 'TRAINEE', label: LEARNER_CATEGORY_LABELS.TRAINEE },
      ],
      hint: 'قانون 21/2023 م2. طالب (برامج دراسية) أو متدرب (تكوين/تدريب مهني).',
    },
    { kind: 'text', name: 'learnerNumber', label: 'الرقم الأكاديمي', required: true, maxLength: 64, hint: 'فريد داخل المؤسسة.' },
    { kind: 'text', name: 'fullNameAr', label: 'الاسم الكامل (بالعربية)', required: true, maxLength: 200 },
    { kind: 'text', name: 'fullNameEn', label: 'الاسم بالإنجليزية', maxLength: 200 },
    { kind: 'text', name: 'nationalId', label: 'الرقم الوطني', maxLength: 64, hint: 'يربط السجل عبر المؤسسات (نمط السجل الوطني).' },
    { kind: 'text', name: 'email', label: 'البريد (اختياري)', maxLength: 200 },
    { kind: 'text', name: 'phone', label: 'الهاتف (اختياري)', maxLength: 40 },
    {
      kind: 'select', name: 'orgUnitId', label: 'الوحدة (اختياري)',
      options: (treeQuery.data ? flattenUnits(treeQuery.data) : []).map((u) => ({
        value: u.id, label: `${ORG_UNIT_TYPE_LABELS[u.type]} — ${u.nameAr}`,
      })),
    },
  ];

  const submitIntake = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      await learnerMutations.create({
        category: values.category as 'STUDENT' | 'TRAINEE',
        learnerNumber: values.learnerNumber as string,
        fullNameAr: values.fullNameAr as string,
        fullNameEn: values.fullNameEn as string | undefined,
        nationalId: values.nationalId as string | undefined,
        email: values.email as string | undefined,
        phone: values.phone as string | undefined,
        orgUnitId: values.orgUnitId as string | undefined,
      });
      toast.success('أُضيف المتعلم إلى السجل العام');
      setIntakeOpen(false);
    } catch (err) {
      return serverError(err, 'تعذّر تسجيل المتعلم.');
    } finally {
      setBusy(false);
    }
  };

  const credentialOptions = useMemo(() => (credentialTypesQuery.data ?? []).map((c) => ({ value: c.code, label: c.nameAr })), [credentialTypesQuery.data]);

  const enrollFields = useMemo<InstField[]>(() => [
    {
      kind: 'select', name: 'learnerProfileId', label: 'الطالب/المتدرب', required: true,
      options: activeLearnersQuery.data ?? [],
      hint: 'سجل المتعلمين العام (طلاب ومتدربون). الحساب اختياري والمتدرب بلا كليات/أقسام.',
    },
    PROGRAM_SEARCH,
    { kind: 'select', name: 'programId', label: 'البرنامج', required: true, options: [] },
    { kind: 'date', name: 'expectedCompletionAt', label: 'الإنجاز المتوقع' },
  ], [activeLearnersQuery.data]);

  const awardFields = useMemo<InstField[]>(() => [
    {
      kind: 'select', name: 'learnerProfileId', label: 'الطالب/المتدرب', required: true,
      options: activeLearnersQuery.data ?? [],
    },
    {
      kind: 'select', name: 'credentialTypeCode', label: 'نوع الشهادة', required: true,
      options: credentialOptions,
      hint: 'الأنواع القانونية من دليل الخدمة (قانون 21/2023 م5 وقانون 9/2026).',
    },
    PROGRAM_SEARCH,
    { kind: 'select', name: 'programId', label: 'البرنامج', options: [] },
    { kind: 'text', name: 'decisionNumber', label: 'رقم قرار المنح', maxLength: 80 },
    { kind: 'date', name: 'decisionDate', label: 'تاريخ القرار' },
    { kind: 'date', name: 'conferredAt', label: 'تاريخ المنح' },
    { kind: 'text', name: 'serialNumber', label: 'الرقم التسلسلي', maxLength: 60, hint: 'إن وُجد يجب أن يكون فريدًا.' },
  ], [activeLearnersQuery.data, credentialOptions]);

  const submitEnroll = async (values: InstFormValues): Promise<string | void> => {
    if (!validPickerSelection(values)) return 'تحقق من البرنامج والمؤسسة الحالية.';
    setBusy(true);
    try {
      await enrollmentMutations.create({
        learnerProfileId: values.learnerProfileId as string,
        programId: values.programId as string,
        expectedCompletionAt: values.expectedCompletionAt as string | undefined,
      });
      toast.success('سُجِّل الالتحاق بالبرنامج (مرشح)');
      closePicker();
    } catch (err) {
      return serverError(err, 'تعذَّر التسجيل (تأكد أن الملف من ملفات مؤسستك).');
    } finally {
      setBusy(false);
    }
  };

  const submitAward = async (values: InstFormValues): Promise<string | void> => {
    if (!validPickerSelection(values)) return 'تحقق من البرنامج والمؤسسة الحالية.';
    setBusy(true);
    try {
      await credentialMutations.award({
        learnerProfileId: values.learnerProfileId as string,
        credentialTypeCode: values.credentialTypeCode as string,
        programId: values.programId as string | undefined,
        decisionNumber: values.decisionNumber as string | undefined,
        decisionDate: values.decisionDate as string | undefined,
        conferredAt: values.conferredAt as string | undefined,
        serialNumber: values.serialNumber as string | undefined,
      });
      toast.success('مُنحت الشهادة');
      closePicker();
    } catch (err) {
      return serverError(err, 'تعذَّر منح الشهادة.');
    } finally {
      setBusy(false);
    }
  };

  const advanceEnrollment = async (e: ProgramEnrollment, next: string) => {
    setBusy(true);
    try {
      await enrollmentMutations.setStatus({
        id: e.id,
        status: next,
        completionAt: next === 'COMPLETED' || next === 'GRADUATED'
          ? tripoliDayKey(new Date())
          : undefined,
      });
      toast.success('حُدِّثت حالة الالتحاق');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر التحديث.'));
    } finally {
      setBusy(false);
    }
  };

  const revokeCredential = async (c: AwardedCredential) => {
    setBusy(true);
    try {
      await credentialMutations.revoke({ id: c.id });
      toast.success('سُحبت الشهادة');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر السحب.'));
    } finally {
      setBusy(false);
    }
  };

  const learnerColumns: Array<InstColumn<LearnerProfileRow>> = [
    { head: 'الاسم', cell: (l) => <span className="inst-tree-name ulara-break">{l.fullNameAr}</span> },
    { head: 'الصنف', cell: (l) => <StatusFlag value={l.category} labels={LEARNER_CATEGORY_LABELS} /> },
    { head: 'الرقم', mono: true, cell: (l) => <bdi>{l.learnerNumber}</bdi> },
    { head: 'الوحدة', mobileHidden: true, cell: (l) => l.orgUnit?.nameAr ?? '—' },
    { head: 'الحساب', mobileHidden: true, cell: (l) => (l.user ? l.user.email : <StatusFlag value="NO_ACCOUNT" labels={{ NO_ACCOUNT: 'بلا حساب' }} />) },
    { head: 'الحالة', cell: (l) => <StatusFlag value={l.status} labels={LEARNER_STATUS_LABELS} /> },
  ];

  const enrollmentColumns: Array<InstColumn<ProgramEnrollment>> = [
    {
      head: 'الطالب/المتدرب',
      cell: (e) => (e.student ? <bdi>{`${e.student.firstName} ${e.student.lastName}`}</bdi> : e.studentProfileId),
    },
    { head: 'البرنامج', cell: (e) => e.program?.nameAr ?? e.programId },
    { head: 'منذ', cell: (e) => formatDate(e.entryDate) },
    { head: 'الحالة', cell: (e) => <StatusFlag value={e.status} labels={ENROLLMENT_STATUS_LABELS} /> },
    {
      head: 'إجراءات', mobileHidden: true,
      cell: (e) => canManagePrograms ? (
        <span className="inst-actions">
          {(ENROLLMENT_TRANSITIONS[e.status] ?? []).map((next) => (
            <button
              key={next}
              type="button"
              className="btn ghost sm"
              disabled={busy}
              onClick={() => {
                /* r416: the terminal/legal verbs ask first — the gate
                 * holds the mutation until the confirm. */
                if (ENROLLMENT_CONFIRM_NEXT.has(next)) {
                  setConfirmAction({ kind: 'advance-enrollment', target: e, next });
                } else {
                  void advanceEnrollment(e, next);
                }
              }}
            >
              {ENROLLMENT_STATUS_LABELS[next as keyof typeof ENROLLMENT_STATUS_LABELS]}
            </button>
          ))}
        </span>
      ) : <span className="inst-na ulara-break">—</span>,
    },
  ];

  const credentialColumns: Array<InstColumn<AwardedCredential>> = [
    {
      head: 'الطالب/المتدرب',
      cell: (c) => (c.student ? <bdi>{`${c.student.firstName} ${c.student.lastName}`}</bdi> : c.studentProfileId),
    },
    { head: 'الشهادة', cell: (c) => c.credentialType?.nameAr ?? c.credentialTypeId },
    { head: 'الرقم التسلسلي', mono: true, cell: (c) => (c.serialNumber ? <bdi>{c.serialNumber}</bdi> : '—') },
    { head: 'تاريخ المنح', cell: (c) => (c.conferredAt ? formatDate(c.conferredAt) : '—') },
    { head: 'الحالة', cell: (c) => <StatusFlag value={c.status} labels={CREDENTIAL_STATUS_LABELS} /> },
    {
      head: 'إجراءات', mobileHidden: true,
      cell: (c) => canManageCredentials && c.status === 'AWARDED' ? (
        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setConfirmAction({ kind: 'revoke-credential', target: c })}>سحب</button>
      ) : <span className="inst-na ulara-break">—</span>,
    },
  ];

  return (
    <PageFrame width="wide">
      <PageHeader icon={GraduationCap}
        title="الطلاب والمتدربون"
        eyebrow="مساحة العمل المؤسسية"
        description="التسجيل في البرامج ودورة التقدم، والشهادات القانونية منحًا وسحبًا. الطالب هنا غير المتدرب."
        meta={canManagePrograms || canManageCredentials || canManagePeople ? (
          <span className="inst-actions">
            {canManagePrograms && (
              <button type="button" className="btn ghost sm" onClick={() => setPicker({ scope, kind: 'enroll' })}>
                <Icon icon={Plus} size={16} /> تسجيل بالبرنامج
              </button>
            )}
            {canManageCredentials && (
              <button type="button" className="btn primary sm" onClick={() => setPicker({ scope, kind: 'award' })}>
                <Icon icon={Plus} size={16} /> منح شهادة
              </button>
            )}
            {canManagePeople && (
              <button type="button" className="btn ghost sm" onClick={() => setIntakeOpen(true)}>
                <Icon icon={Plus} size={16} /> متعلم جديد
              </button>
            )}
          </span>
        ) : null}
      />

      {/* R359 final · W3 — the learner facts ride the KPI band (gated
          on the institution context like the family's other registers). */}
      {scope !== null && (
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'LEARNERS',
            /* r416: the register lists every status now — the KPI names
               the register, not the old ACTIVE-only window. */
            label: 'المتعلمون المسجَّلون (الاستعلام الحالي)',
            value: learnersQuery.data?.meta.total ?? 0,
            empty: learnersQuery.data == null,
          },
          {
            index: '02',
            caption: 'ENROLLMENTS',
            label: 'تسجيلات البرامج (الاستعلام الحالي)',
            value: enrollmentsQuery.data?.meta.total ?? 0,
            empty: enrollmentsQuery.data == null,
          },
          {
            index: '03',
            caption: 'CREDENTIALS',
            label: 'الشهادات الممنوحة (الاستعلام الحالي)',
            value: credentialsQuery.data?.meta.total ?? 0,
            empty: credentialsQuery.data == null,
          },
        ]}
        />
      )}

      <div className="inst-tabs" role="tablist" aria-label="أقسام الطلاب والمتعلمين">
        {STUDENT_TABS.map(({ id, label }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="inst-tab"
            id={`${tabsId}-tab-${id}`}
            aria-controls={`${tabsId}-panel-${id}`}
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            ref={(element) => { tabRefs.current[id] = element; }}
            onClick={() => selectTab(id)}
            onKeyDown={(event) => moveTabFocus(event, index)}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${tabsId}-panel-register`} aria-labelledby={`${tabsId}-tab-register`} hidden={tab !== 'register'}>
        {tab === 'register' && <>
          {/* r416: the register's status filter — the "general register"
              hardcoded ACTIVE and hid every other lifecycle state. */}
          <InstFilters>
            <InstSelect
              ariaLabel="تصفية سجل المتعلمين بحالتهم"
              anyLabel="كل الحالات"
              value={registerStatus}
              onChange={(v) => { setRegisterStatus(v); setRegisterPage(1); }}
              options={Object.entries(LEARNER_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </InstFilters>
          <InstSection index="01" caption="LEARNER REGISTER" title="السجل العام للمتعلمين" pad="none">
          <InstPagedTable
            query={learnersQuery}
            columns={learnerColumns}
            rowKey={(l) => l.id}
            ariaLabel="سجل المتعلمين العام"
            unit={LEARNER_UNIT}
            onPage={setRegisterPage}
            empty={null}
          />
          </InstSection>
        </>}
      </div>
      <div role="tabpanel" id={`${tabsId}-panel-enrollments`} aria-labelledby={`${tabsId}-tab-enrollments`} hidden={tab !== 'enrollments'}>
        {tab === 'enrollments' && <>
          <InstFilters>
            <InstSelect
              ariaLabel="تصفية بحالة التسجيل"
              anyLabel="كل الحالات"
              value={status}
              onChange={(v) => { setStatus(v); setPage(1); }}
              options={Object.entries(ENROLLMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </InstFilters>
          <InstSection index="01" caption="PROGRAM ENROLLMENTS" title="التسجيل بالبرامج" pad="none">
          <InstPagedTable
            query={enrollmentsQuery}
            columns={enrollmentColumns}
            rowKey={(e) => e.id}
            ariaLabel="تسجيلات البرامج"
            unit={ENROLL_UNIT}
            onPage={setPage}
          />
          </InstSection>
        </>}
      </div>
      <div role="tabpanel" id={`${tabsId}-panel-credentials`} aria-labelledby={`${tabsId}-tab-credentials`} hidden={tab !== 'credentials'} tabIndex={0}>
        {tab === 'credentials' && <>
          {/* credential-type catalog: rendered from the API only */}
          <InstSection
            index="01"
            caption="CREDENTIAL TYPES"
            title="أنواع الشهادات القانونية"
            description="أنواع الشهادات القانونية كما يعيدها الدليل، من التدريب المهني إلى الإجازة الدقيقة (الدكتوراه)."
          >
            <InstStates
              isLoading={credentialTypesQuery.isLoading}
              error={credentialTypesQuery.error}
              isEmpty={(credentialTypesQuery.data ?? []).length === 0}
            >
              <DetailList
                items={(credentialTypesQuery.data ?? []).map((c) => ({
                  label: c.nameAr,
                  value: (
                    <span className="inst-actions">
                      <span className="inst-tree-kind ulara-break">مستوى {c.level}</span>
                      {c.grantsProgression
                        ? <StatusFlag value="ACTIVE" labels={{ ACTIVE: 'تؤهل لمواصلة الدراسة' }} />
                        : <StatusFlag value="CLOSED" labels={{ CLOSED: 'لا تسمح بمواصلة الدراسة' }} />}
                      {c.legalBasis && <span className="inst-tree-kind ulara-break">{c.legalBasis}</span>}
                    </span>
                  ),
                }))}
              />
            </InstStates>
          </InstSection>
          <InstSection index="02" caption="CREDENTIALS LEDGER" title="الشهادات الممنوحة" pad="none">
          <InstPagedTable
            query={credentialsQuery}
            columns={credentialColumns}
            rowKey={(c) => c.id}
            ariaLabel="الشهادات الممنوحة"
            unit={CRED_UNIT}
            onPage={setCredPage}
          />
          </InstSection>
        </>}
      </div>

      <InstFormDialog open={enrollOpen} title="تسجيل طالب/متدرب في برنامج" fields={enrollFields} pendingContent={pickerPending} submitLabel="تسجيل" busy={busy} selectOverrides={programOverrides} onFieldChange={changePickerField} onCancel={closePicker} onSubmit={submitEnroll} />
      <InstFormDialog open={awardOpen} title="منح شهادة" fields={awardFields} pendingContent={pickerPending} submitLabel="منح" busy={busy} wide selectOverrides={programOverrides} onFieldChange={changePickerField} onCancel={closePicker} onSubmit={submitAward} />
      <InstFormDialog open={intakeOpen} title="متعلم جديد (سجل عام)" description="التسجيل في السجل العام. الحساب اختياري (متدرب بلا حساب منصة)، وبلا كليات/أقسام." fields={intakeFields} submitLabel="إضافة" busy={busy} wide onCancel={() => setIntakeOpen(false)} onSubmit={submitIntake} />

      {/* r416: the destructive-verb gate — one confirm seat for the two
          verbs that must name their consequence before firing. */}
      <InstConfirm
        open={confirmAction !== null}
        danger={confirmAction?.kind === 'revoke-credential' || confirmAction?.next === 'WITHDRAWN'}
        title={confirmAction?.kind === 'revoke-credential'
          ? 'سحب شهادة ممنوحة'
          : confirmAction?.kind === 'advance-enrollment'
            ? `تحويل الحالة إلى «${ENROLLMENT_STATUS_LABELS[confirmAction.next as keyof typeof ENROLLMENT_STATUS_LABELS] ?? confirmAction.next}»`
            : ''}
        description={confirmAction?.kind === 'revoke-credential'
          ? `يُسجَّل سحب الشهادة رقم ${confirmAction.target.serialNumber ?? confirmAction.target.id} في السجل القانوني ولا يمكن التراجع عنه. الشهادة تصبح غير سارية فورًا.`
          : confirmAction?.kind === 'advance-enrollment' && confirmAction.next === 'WITHDRAWN'
            ? 'الانسحاب من البرنامج حالة نهائية لا يمكن التراجع عنها وفق جدول دورة الحياة. يُسجَّل القرار في سجل التدقيق.'
            : confirmAction?.kind === 'advance-enrollment' && confirmAction.next === 'SUSPENDED'
              ? 'إيقاف الالتحاق إجراء نظامي مؤقت. يُسجَّل في سجل التدقيق ويبقى العودة إلى «نشط» متاحة.'
              : undefined}
        confirmLabel={confirmAction?.kind === 'revoke-credential' ? 'سحب الشهادة' : 'تأكيد التحويل'}
        busy={busy}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.kind === 'revoke-credential') {
            setConfirmAction(null);
            void revokeCredential(confirmAction.target);
          } else {
            const { target, next } = confirmAction;
            setConfirmAction(null);
            void advanceEnrollment(target, next);
          }
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </PageFrame>
  );
}
