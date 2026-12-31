/**
 * r352 §K — institutional research: projects with their teams (PI +
 * members with roles and allocations), research outputs
 * (publications/patents/prototypes/…) — integrated beside the
 * existing research-paper lifecycle (the ResearchOutput row carries
 * an optional researchPaperId bridge), never a duplicate paper app.
 */
import {
  useState, useNavigate, useParams, Plus,
  Trash2, PageFrame, PageHeader, toast,
  formatDate, Icon, serverError, DetailList,
  EnumChip, InstFilters, InstFormDialog, InstPagedTable,
  InstSection, InstStates, InstSelect, type InstColumn,
  type InstField, type InstFormValues,
} from './scaffold';
import { Microscope } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { formatPctValue } from '../../utils/numbers';
import { KpiBand } from '../../components/patterns';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { TablePaginationFooter } from '../admin/TablePaginationFooter';
import {
  useMyCapabilities, useOrgUnitTree, usePeople, useResearchOutputs, useResearchProject, useResearchProjectOptions, useResearchProjects, useInstActions } from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import {
  RESEARCH_MEMBER_ROLE_LABELS, RESEARCH_OUTPUT_LABELS, RESEARCH_STATUS_LABELS,
} from '../../lib/institutional/labels';
import type { ResearchOutput, ResearchProject } from '../../lib/institutional/types';
import { flattenUnits } from '../../lib/institutional/orgUnitOptions';

const PROJ_UNIT: [string, string, string, string] = ['مشروعًا واحدًا', 'مشروعين', 'مشاريع', 'مشروع'];
const OUT_UNIT: [string, string, string, string] = ['مخرجًا واحدًا', 'مخرجين', 'مخرجات', 'مخرج'];

const PROJECT_TRANSITIONS: Record<string, string[]> = {
  PROPOSED: ['APPROVED'],
  APPROVED: ['ACTIVE'],
  ACTIVE: ['SUSPENDED', 'COMPLETED', 'TERMINATED'],
  SUSPENDED: ['ACTIVE', 'TERMINATED'],
  COMPLETED: [],
  TERMINATED: [],
};

/** The research endpoints map — one home for the list page and the
 *  project-detail page (was a literal twin, jscpd-counted). */
const researchEndpoints = () => ({
  create: (i: Parameters<typeof instApi.createResearchProject>[0]) => instApi.createResearchProject(i),
  update: (i: { id: string; input: Parameters<typeof instApi.updateResearchProject>[1] }) =>
    instApi.updateResearchProject(i.id, i.input),
  addMember: (i: { projectId: string; input: Parameters<typeof instApi.addResearchMember>[1] }) =>
    instApi.addResearchMember(i.projectId, i.input),
  removeMember: (i: { projectId: string; personId: string }) =>
    instApi.removeResearchMember(i.projectId, i.personId),
});

export function InstitutionResearchPage() {
  const navigate = useNavigate();
  const scope = useInstitutionScope();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('RESEARCH_PROJECTS_MANAGE') ?? false;

  const [status, setStatus] = useState('');
  const [outType, setOutType] = useState('');
  const [page, setPage] = useState(1);
  /* r416: the outputs register pages — the old query hard-wired page 1
   * and the footer's onPage was a no-op, so with >10 outputs the
   * InstPagedTable rendered page buttons that did nothing and rows
   * 11+ were unreachable from the workspace built to read them. */
  const [outPage, setOutPage] = useState(1);
  const projectsQuery = useResearchProjects({ status: status || undefined, page, limit: 20 });
  const outputsQuery = useResearchOutputs({ type: outType || undefined, page: outPage, limit: 10 });
  const outputRegister = outputsQuery.isPlaceholderData
    ? { data: undefined, isLoading: true, error: null }
    : outputsQuery;
  const treeQuery = useOrgUnitTree();
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const mutations = useInstActions(['research'], researchEndpoints());
  const outputMutations = useInstActions(['research'], { addOutput: instApi.createResearchOutput }, [['research-outputs']]);

  const [projOpen, setProjOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const unitOptions = (treeQuery.data ? flattenUnits(treeQuery.data) : [])
    .map((u) => ({ value: u.id, label: u.nameAr }));
  const peopleOptions = (peopleQuery.data?.data ?? []).map((p) => ({ value: p.id, label: p.fullNameAr }));

  const projFields: InstField[] = [
    { kind: 'text', name: 'titleAr', label: 'عنوان المشروع', required: true, maxLength: 240 },
    { kind: 'text', name: 'code', label: 'الرمز', maxLength: 40 },
    { kind: 'select', name: 'orgUnitId', label: 'المركز/الوحدة البحثية', options: unitOptions },
    { kind: 'text', name: 'field', label: 'مجال البحث', maxLength: 120 },
    { kind: 'select', name: 'principalInvestigatorId', label: 'الباحث الرئيس', options: peopleOptions },
    { kind: 'date', name: 'startsAt', label: 'تاريخ البدء' },
    { kind: 'date', name: 'endsAt', label: 'تاريخ الانتهاء المتوقع' },
    { kind: 'text', name: 'fundingSource', label: 'مصدر التمويل', maxLength: 160 },
    { kind: 'number', name: 'budget', label: 'الميزانية', min: 0 },
    { kind: 'text', name: 'ethicsApprovalRef', label: 'مرجع الموافقة الأخلاقية', maxLength: 120 },
  ];

  const submitProject = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      const created = await mutations.create({
        titleAr: values.titleAr as string,
        code: values.code as string | undefined,
        orgUnitId: values.orgUnitId as string | undefined,
        field: values.field as string | undefined,
        principalInvestigatorId: values.principalInvestigatorId as string | undefined,
        startsAt: values.startsAt as string | undefined,
        endsAt: values.endsAt as string | undefined,
        fundingSource: values.fundingSource as string | undefined,
        budget: values.budget as number | undefined,
        ethicsApprovalRef: values.ethicsApprovalRef as string | undefined,
      });
      toast.success('سُجِّل المشروع البحثي (مقترح)');
      setProjOpen(false);
      navigate(`/institution/research/${created.id}`);
    } catch (err) {
      return serverError(err, 'تعذَّر التسجيل.');
    } finally {
      setBusy(false);
    }
  };

  const submitOutput = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      await outputMutations.addOutput({
        type: String(values.type),
        title: values.title as string,
        projectId: values.projectId as string | undefined,
        personId: values.personId as string | undefined,
        doi: values.doi as string | undefined,
        referenceUrl: values.referenceUrl as string | undefined,
        publishedAt: values.publishedAt as string | undefined,
      });
      toast.success('سُجِّل المخرج البحثي');
    } catch (err) {
      return serverError(err, 'تعذَّر التسجيل.');
    } finally {
      setBusy(false);
    }
  };

  const columns: Array<InstColumn<ResearchProject>> = [
    { head: 'المشروع', cell: (p) => <span className="inst-tree-name ulara-break">{p.titleAr}</span> },
    { head: 'المجال', cell: (p) => p.field ?? '—' },
    { head: 'البداية', cell: (p) => (p.startsAt ? formatDate(p.startsAt) : '—') },
    { head: 'الحالة', cell: (p) => <EnumChip value={p.status} labels={RESEARCH_STATUS_LABELS} /> },
  ];

  const outColumns: Array<InstColumn<ResearchOutput>> = [
    { head: 'المخرج', cell: (o) => <span className="inst-tree-name ulara-break">{o.title}</span> },
    { head: 'النوع', cell: (o) => RESEARCH_OUTPUT_LABELS[o.type] },
    { head: 'المشروع', cell: (o) => o.project?.titleAr ?? '—' },
    { head: 'النشر', cell: (o) => (o.publishedAt ? formatDate(o.publishedAt) : '—') },
    { head: 'DOI', mobileHidden: true, cell: (o) => <span className="font-mono">{o.doi ?? '—'}</span> },
  ];

  return (
    <PageFrame width="wide">
      <PageHeader icon={Microscope}
        title="البحث العلمي المؤسسي"
        eyebrow="مساحة العمل المؤسسية"
        description="مشاريع مراكز البحث وفرقها ومخرجاتها من منشورات وبراءات، إلى جانب دورة البحوث القائمة."
        meta={canManage ? (
          <span className="inst-actions">
            {scope && <ResearchOutputAction key={scope} scope={scope} peopleOptions={peopleOptions} busy={busy} onSave={submitOutput} />}
            <button type="button" className="btn primary sm" onClick={() => setProjOpen(true)}><Icon icon={Plus} size={16} /> مشروع بحثي</button>
          </span>
        ) : null}
      />

      <InstFilters>
        <InstSelect
          ariaLabel="تصفية بحالة المشروع"
          anyLabel="كل الحالات"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          options={Object.entries(RESEARCH_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </InstFilters>

      {/* R359 final · W3 — the research facts ride the KPI band. */}
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'PROJECTS',
            label: 'المشاريع البحثية (الاستعلام الحالي)',
            value: projectsQuery.data?.meta.total ?? 0,
            empty: projectsQuery.data == null,
          },
          {
            index: '02',
            caption: 'OUTPUTS',
            label: 'المخرجات البحثية (الاستعلام الحالي)',
            value: outputRegister.data?.meta.total ?? 0,
            empty: outputRegister.data == null,
          },
        ]}
      />

      <InstSection index="01" caption="RESEARCH PROJECTS" title="سجلّ المشاريع البحثية" pad="none">
      <InstPagedTable
        query={projectsQuery}
        columns={columns}
        rowKey={(p) => p.id}
        ariaLabel="المشاريع البحثية"
        unit={PROJ_UNIT}
        onPage={setPage}
        onRowClick={(p) => navigate(`/institution/research/${p.id}`)}
      />
      </InstSection>

      <InstSection index="02" caption="RESEARCH OUTPUTS" title="أحدث المخرجات البحثية" pad="none">
        <div className="sg-pad-in">
        <InstFilters>
          <InstSelect
            ariaLabel="تصفية بنوع المخرج"
            anyLabel="كل الأنواع"
            value={outType}
            onChange={(v) => { setOutType(v); setOutPage(1); }}
            options={Object.entries(RESEARCH_OUTPUT_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </InstFilters>
        </div>
        <InstPagedTable
          query={outputRegister}
          columns={outColumns}
          rowKey={(o) => o.id}
          ariaLabel="المخرجات البحثية"
          unit={OUT_UNIT}
          onPage={setOutPage}
        />
      </InstSection>

      <InstFormDialog open={projOpen} title="مشروع بحثي جديد" fields={projFields} submitLabel="تسجيل" busy={busy} wide onCancel={() => setProjOpen(false)} onSubmit={submitProject} />
    </PageFrame>
  );
}

const OUTPUT_FIELDS: InstField[] = [
  {
    kind: 'select', name: 'type', label: 'نوع المخرج', required: true,
    options: Object.entries(RESEARCH_OUTPUT_LABELS).map(([value, label]) => ({ value, label })),
  },
  { kind: 'text', name: 'title', label: 'العنوان', required: true, maxLength: 240 },
  { kind: 'search', name: 'projectSearch', label: 'البحث عن مشروع', placeholder: 'ابحث بالاسم أو الرمز…', maxLength: 120 },
  { kind: 'select', name: 'projectId', label: 'المشروع', placeholder: 'بدون مشروع', options: [] },
  { kind: 'select', name: 'personId', label: 'الباحث', options: [] },
  { kind: 'text', name: 'doi', label: 'DOI', maxLength: 120 },
  { kind: 'text', name: 'referenceUrl', label: 'رابط المرجع', maxLength: 300 },
  { kind: 'date', name: 'publishedAt', label: 'تاريخ النشر' },
];

type ProjectWindow = { q: string; page: number; previousMeta?: { totalPages: number; total: number } };
const FIRST_PROJECT_WINDOW: ProjectWindow = { q: '', page: 1 };

function ResearchOutputAction({ scope, peopleOptions, busy, onSave }: {
  scope: string;
  peopleOptions: Array<{ value: string; label: string }>;
  busy: boolean;
  onSave: (values: InstFormValues) => Promise<string | void>;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [{ q, page, previousMeta }, setResults] = useState(FIRST_PROJECT_WINDOW);
  const [picked, setPicked] = useState<ResearchProject>();
  useEffect(() => {
    if (!open || search === q) return;
    const timeout = setTimeout(() => setResults({ q: search, page: 1 }), 250);
    return () => clearTimeout(timeout);
  }, [open, search, q]);

  const projectQuery = useResearchProjectOptions({ q: q || undefined, page, limit: 25 }, open);
  const loading = search !== q || projectQuery.isPending || projectQuery.isPlaceholderData;
  const projects = loading || projectQuery.isError ? [] : projectQuery.data?.data ?? [];
  const options = picked && !projects.some((project) => project.id === picked.id) ? [picked, ...projects] : projects;
  const meta = search === q ? (projectQuery.isPlaceholderData ? undefined : projectQuery.data?.meta) ?? previousMeta : undefined;

  const close = () => {
    setOpen(false);
    setSearch('');
    setPicked(undefined);
    setResults(FIRST_PROJECT_WINDOW);
  };

  return (
    <>
      <button type="button" className="btn ghost sm" onClick={() => setOpen(true)}><Icon icon={Plus} size={16} /> مخرج بحثي</button>
      {createPortal(
        <InstFormDialog
          open={open}
          title="مخرج بحثي جديد"
          fields={OUTPUT_FIELDS}
          selectOverrides={{
            personId: { options: peopleOptions },
            projectId: {
              options: options.map((project) => ({ value: project.id, label: project.code ? `${project.titleAr} (${project.code})` : project.titleAr })),
              status: (
                <>
                  {loading ? <p className="inst-hint" role="status">جارٍ تحميل قائمة المشاريع…</p>
                    : projectQuery.isError ? (
                      <div className="inst-filters" role="alert">
                        <p className="inst-hint">تعذَّر تحميل قائمة المشاريع.</p>
                        <button type="button" className="btn ghost sm" onClick={() => { void projectQuery.refetch({ cancelRefetch: false }); }}>إعادة المحاولة</button>
                      </div>
                    ) : projects.length === 0 ? <p className="inst-hint" role="status">لا مشاريع في نتائج البحث.</p> : null}
                  {meta && meta.totalPages > 1 && (
                    <TablePaginationFooter
                      page={page}
                      totalPages={meta.totalPages}
                      total={meta.total}
                      unit={PROJ_UNIT}
                      onPage={(next) => setResults({ q, page: next, previousMeta: meta })}
                    />
                  )}
                </>
              ),
            },
          }}
          submitLabel="تسجيل"
          busy={busy}
          wide
          onFieldChange={(name, value) => {
            if (name === 'projectSearch') setSearch(String(value).trim());
            if (name === 'projectId') setPicked(options.find((project) => project.id === value));
          }}
          onCancel={close}
          onSubmit={async (values) => {
            if (useAuthStore.getState().currentInstitution?.id !== scope || (values.projectId && picked?.id !== values.projectId)) {
              return 'اختر مشروعًا من مؤسستك الحالية أو اتركه فارغًا.';
            }
            const error = await onSave(values);
            if (!error) close();
            return error;
          }}
        />,
        document.body,
      )}
    </>
  );
}

/* ── project detail (/institution/research/:id) ──────────────────── */

export function InstitutionResearchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('RESEARCH_PROJECTS_MANAGE') ?? false;

  const projectQuery = useResearchProject(id ?? null);
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const mutations = useInstActions(['research'], researchEndpoints());

  const [memberOpen, setMemberOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const project = projectQuery.data;

  /* r424-F7: the PI row prints the person's NAME — the relation when
   * the aggregate carries it, else the already-loaded people list —
   * never the raw principalInvestigatorId (the look caught
   * «person_1» on the wire). */
  const piName = project?.principalInvestigator?.fullNameAr
    ?? (project?.principalInvestigatorId
      ? peopleQuery.data?.data.find((p) => p.id === project.principalInvestigatorId)?.fullNameAr
      : undefined)
    ?? '—';
  const memberFields: InstField[] = [
    { kind: 'select', name: 'personId', label: 'العضو', required: true, options: (peopleQuery.data?.data ?? []).map((p) => ({ value: p.id, label: p.fullNameAr })) },
    {
      kind: 'select', name: 'role', label: 'الدور في الفريق', required: true,
      options: Object.entries(RESEARCH_MEMBER_ROLE_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'number', name: 'allocationPct', label: 'نسبة التفرغ %', min: 0, max: 100 },
  ];

  const submitMember = async (values: InstFormValues): Promise<string | void> => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.addMember({
        projectId: id,
        input: {
          personId: values.personId as string,
          role: String(values.role),
          allocationPct: values.allocationPct as number | undefined,
        },
      });
      toast.success('أُضيف عضو الفريق');
      setMemberOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّرت الإضافة.');
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (personId: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.removeMember({ projectId: id, personId });
      toast.success('أُزيل عضو الفريق');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر الإزالة.'));
    } finally {
      setBusy(false);
    }
  };

  const advance = async (next: string) => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.update({ id, input: { status: next } });
      toast.success('حُدِّثت حالة المشروع');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر التحديث.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageFrame width="default">
      <PageHeader icon={Microscope}
        title={project?.titleAr ?? 'المشروع البحثي'}
        eyebrow="البحث العلمي المؤسسي"
        keepDescription description={project ? `${project.field ?? ''}${project.orgUnit ? ` · ${project.orgUnit.nameAr}` : ''}` : undefined}
        meta={project ? <EnumChip value={project.status} labels={RESEARCH_STATUS_LABELS} /> : null}
        breadcrumbs={[{ label: 'البحث المؤسسي', to: '/institution/research' }]}
      />
      <InstStates isLoading={projectQuery.isLoading} error={projectQuery.error} isEmpty={!project}>
        {project && (
          <>
            <InstSection
              index="01"
              caption="PROJECT"
              title="بيانات المشروع"
              actions={canManage && (
                <span className="inst-actions">
                  {(PROJECT_TRANSITIONS[project.status] ?? []).map((next) => (
                    <button key={next} type="button" className="btn ghost sm" disabled={busy} onClick={() => advance(next)}>
                      {RESEARCH_STATUS_LABELS[next as keyof typeof RESEARCH_STATUS_LABELS]}
                    </button>
                  ))}
                </span>
              )}
            >
              <DetailList
                items={[
                  { label: 'الرمز', value: project.code ?? null },
                  { label: 'الباحث الرئيس', value: piName },
                  { label: 'البدء', value: project.startsAt ? formatDate(project.startsAt) : null },
                  { label: 'الانتهاء', value: project.endsAt ? formatDate(project.endsAt) : null },
                  { label: 'التمويل', value: project.fundingSource ?? null },
                  { label: 'الميزانية', value: project.budget ?? null },
                  { label: 'الموافقة الأخلاقية', value: project.ethicsApprovalRef ?? null },
                ]}
              />
            </InstSection>

            <InstSection
              index="02"
              caption="TEAM"
              title="فريق البحث"
              actions={canManage && (
                <button type="button" className="btn primary sm" onClick={() => setMemberOpen(true)}>
                  <Icon icon={Plus} size={16} /> عضو فريق
                </button>
              )}
            >
              {(project.members ?? []).length === 0 ? (
                <p className="inst-section-desc ulara-break">لم يُضف فريق بعد.</p>
              ) : (
                <DetailList
                  items={project.members.map((m) => ({
                    label: `${RESEARCH_MEMBER_ROLE_LABELS[m.role]} — ${m.person?.fullNameAr ?? m.personId}`,
                    value: (
                      <span className="inst-actions">
                        {m.allocationPct != null && <span className="inst-tree-kind ulara-break">تفرغ {formatPctValue(m.allocationPct)}</span>}
                        <span className="inst-tree-kind ulara-break">من {formatDate(m.joinedAt)}</span>
                        {canManage && (
                          <button type="button" className="btn ghost sm" aria-label="إزالة العضو" disabled={busy} onClick={() => removeMember(m.personId)}>
                            <Icon icon={Trash2} size={16} />
                          </button>
                        )}
                      </span>
                    ),
                  }))}
                />
              )}
            </InstSection>
          </>
        )}
      </InstStates>

      <InstFormDialog open={memberOpen} title="إضافة عضو فريق بحثي" fields={memberFields} submitLabel="إضافة" busy={busy} onCancel={() => setMemberOpen(false)} onSubmit={submitMember} />
    </PageFrame>
  );
}
