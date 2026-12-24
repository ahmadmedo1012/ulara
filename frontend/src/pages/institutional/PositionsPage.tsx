/**
 * r352 §D — positions & appointments: the statutory position catalog
 * (rendered from /catalog/position-templates — the official titles,
 * never "Administrator" for everything) + the appointment workflows
 * (create / end / cancel, holder, unit scope, authority, decision
 * refs, term dates). The legal/institutional title stays visually
 * separate from academic rank and platform role.
 */
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, UserPlus } from 'lucide-react';
import { PageFrame, PageHeader, KpiBand } from '../../components/patterns';
import { toast } from '../../lib/toast';
import { formatDate } from '../../utils/numbers';
import { serverError,
  DetailList, EnumChip, InstFilters, InstFormDialog, InstPagedTable, InstSection,
  InstSelect, InstStates, StatusFlag, type InstColumn, type InstField, type InstFormValues,
} from '../../components/institutional/kit';
import { Icon } from '../../components/Icon';
import {
  useAppointment, useAppointments, useMyCapabilities, useMyInstitutionProfile,
  useOrgUnitTree, usePeople, usePositionTemplates, useInstActions} from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import {
  APPOINTMENT_STATUS_LABELS, ORG_UNIT_TYPE_LABELS, POSITION_CATEGORY_LABELS,
} from '../../lib/institutional/labels';
import type { Appointment, AppointmentListRow, PositionTemplateRow } from '../../lib/institutional/types';
import { flattenUnits } from '../../lib/institutional/orgUnitOptions';
import { useInstitutionScope } from '../../stores/auth.store';

const APPT_UNIT: [string, string, string, string] = ['تعيين واحد', 'تعيينان', 'تعيينات', 'تعيين'];

// Option and hint updates must not recreate the form schema and reset the draft.
const APPOINTMENT_FIELDS: InstField[] = [
  { kind: 'select', name: 'personId', label: 'الفرد (شاغل المنصب)', required: true, options: [] },
  { kind: 'select', name: 'positionCode', label: 'المنصب', required: true, options: [] },
  { kind: 'select', name: 'orgUnitId', label: 'الوحدة (نطاق التعيين)', options: [] },
  { kind: 'text', name: 'appointedByAuthority', label: 'جهة التعيين', maxLength: 120, hint: 'مثال: وزارة التعليم العالي، مجلس الجامعة.' },
  { kind: 'text', name: 'decisionNumber', label: 'رقم القرار', maxLength: 80 },
  { kind: 'date', name: 'decisionDate', label: 'تاريخ القرار' },
  { kind: 'date', name: 'startDate', label: 'تاريخ بدء المباشرة', required: true },
  { kind: 'date', name: 'endDate', label: 'تاريخ الانتهاء (اختياري)' },
  { kind: 'number', name: 'termMonths', label: 'مدة النيابة (بالأشهر)', min: 1, max: 96, hint: 'اختياري. للمناصب ذات المدة القانونية.' },
  { kind: 'checkbox', name: 'acting', label: 'تكليف بالوكالة', hint: 'الوكالة لا تحجز المقصود الأصلي للمنصب.' },
];

const APPOINTMENT_REGISTER_STATE = 'ularaAppointmentRegister';

type AppointmentRegisterState = { scope: string; status: string; page: number };

function restoreAppointmentRegister(scope: string | null): AppointmentRegisterState | undefined {
  if (scope === null || typeof window === 'undefined') return;
  const saved = window.history.state?.[APPOINTMENT_REGISTER_STATE] as AppointmentRegisterState | undefined;
  if (saved?.scope === scope && Number.isSafeInteger(saved.page) && saved.page >= 1
    && (saved.status === '' || Object.hasOwn(APPOINTMENT_STATUS_LABELS, saved.status))) return saved;
}

export function InstitutionPositionsPage() {
  const scope = useInstitutionScope();
  // The shell can switch institutions without navigating. Remount only
  // this register before its first render under the new institution.
  return <AppointmentRegister key={scope} scope={scope} />;
}

function AppointmentRegister({ scope }: { scope: string | null }) {
  const navigate = useNavigate();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('APPOINTMENTS_MANAGE') ?? false;
  const profileQuery = useMyInstitutionProfile();

  const previousRegister = restoreAppointmentRegister(scope);
  const [status, setStatus] = useState(previousRegister?.status ?? '');
  const [page, setPage] = useState(previousRegister?.page ?? 1);

  const openAppointment = (appointment: Appointment) => {
    // Save on the register's existing entry, not on the new detail entry.
    // Leave the router's history fields, the URL and scroll handling alone.
    if (scope !== null) {
      try {
        window.history.replaceState({
          ...window.history.state,
          [APPOINTMENT_REGISTER_STATE]: { scope, status, page },
        }, '');
      } catch { /* unavailable history storage must not block the detail view */ }
    }
    navigate(`/institution/appointments/${appointment.id}`);
  };
  const appointmentsQuery = useAppointments({ status: status || undefined, page, limit: 20 }, { checkScopeOnRefetch: true });

  const templatesQuery = usePositionTemplates();
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const treeQuery = useOrgUnitTree();
  const mutations = useInstActions(['appointments'], {
    create: (i: Parameters<typeof instApi.createAppointment>[0]) => instApi.createAppointment(i),
    end: (i: { id: string; endDate?: string; notes?: string }) => instApi.endAppointment(i.id, i),
    cancel: (i: { id: string; notes?: string }) => instApi.cancelAppointment(i.id, i.notes),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [endTarget, setEndTarget] = useState<Appointment | null>(null);

  const kindCode = profileQuery.data?.kind?.code ?? null;

  /** Eligible templates for THIS institution kind (contract §5: the
   * server validates eligibility; the UI mirrors it for honest
   * options, and the server stays the authority). */
  const eligibleTemplates = useMemo(
    () => (templatesQuery.data ?? []).filter(
      (t) => t.eligibleInstitutionTypeCodes.length === 0
        || t.eligibleInstitutionTypeCodes.includes(kindCode ?? ''),
    ),
    [templatesQuery.data, kindCode],
  );

  const peopleOptions = (peopleQuery.data?.data ?? []).map((p) => ({
    value: p.id, label: p.fullNameAr,
  }));

  /** scopeRequirement (contract): the chosen unit must satisfy the
   * template's required unit type — the UI filters to valid units,
   * the server enforces (400 APPOINTMENT_UNIT_TYPE_REQUIRED). */
  const unitOptionsFor = (templateCode: string) => {
    const tpl = (templatesQuery.data ?? []).find((t) => t.code === templateCode);
    const units = treeQuery.data ? flattenUnits(treeQuery.data) : [];
    return units
      .filter((u) => u.status === 'ACTIVE')
      .filter((u) => !tpl?.scopeRequirement || u.type === tpl.scopeRequirement)
      .map((u) => ({ value: u.id, label: `${ORG_UNIT_TYPE_LABELS[u.type]} — ${u.nameAr}` }));
  };

  const [templateChoice, setTemplateChoice] = useState('');
  const [unitChoice, setUnitChoice] = useState('');
  const template = (templatesQuery.data ?? []).find((t) => t.code === templateChoice);
  const unitOptions = unitOptionsFor(templateChoice);
  const unitIsAvailable = (id: string | number | boolean) => unitOptions.some((unit) => unit.value === id);
  const incompatibleUnit = unitChoice !== '' && !unitIsAvailable(unitChoice);
  const closeAppointmentForm = () => {
    setFormOpen(false);
    setTemplateChoice('');
    setUnitChoice('');
  };

  const submitAppointment = async (values: InstFormValues): Promise<string | void> => {
    // A previous unit can still be in the draft even when the new menu no longer offers it.
    if (values.orgUnitId && !unitIsAvailable(values.orgUnitId)) return;
    setBusy(true);
    try {
      await mutations.create({
        personId: values.personId as string,
        positionCode: values.positionCode as string,
        orgUnitId: values.orgUnitId as string | undefined,
        appointedByAuthority: values.appointedByAuthority as string | undefined,
        decisionNumber: values.decisionNumber as string | undefined,
        decisionDate: values.decisionDate as string | undefined,
        startDate: values.startDate as string,
        endDate: values.endDate as string | undefined,
        termMonths: values.termMonths as number | undefined,
        acting: Boolean(values.acting),
      });
      toast.success('سُجِّل التعيين');
      closeAppointmentForm();
    } catch (err) {
      return serverError(err, 'تعذَّر تسجيل التعيين.');
    } finally {
      setBusy(false);
    }
  };


  /** Group the catalog by category for the catalog section. */
  const catalogByCategory = useMemo(() => {
    const map = new Map<string, PositionTemplateRow[]>();
    for (const t of eligibleTemplates) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    return [...map.entries()];
  }, [eligibleTemplates]);

  const columns: Array<InstColumn<AppointmentListRow>> = [
    {
      head: 'المنصب',
      cell: (a) => (
        <span className="inst-tree-name ulara-break">
          {a.position?.titleAr.trim() || '—'}
          {a.acting && <span className="inst-tree-kind ulara-break"> (وكالة)</span>}
        </span>
      ),
    },
    { head: 'منذ', cell: (a) => formatDate(a.startDate) },
    { head: 'حتى', cell: (a) => (a.endDate ? formatDate(a.endDate) : '—') },
    { head: 'الحالة', cell: (a) => <StatusFlag value={a.status} labels={APPOINTMENT_STATUS_LABELS} /> },
    { head: 'بقرار', mobileHidden: true, mono: true, cell: (a) => (a.decisionNumber ?? '—') },
    {
      head: 'إجراءات', mobileHidden: true,
      cell: (a) => canManage && (a.status === 'ACTIVE' || a.status === 'SCHEDULED') ? (
        <span className="inst-actions">
          <button type="button" className="btn ghost sm" onClick={(e) => { e.stopPropagation(); setEndTarget(a); }}>إنهاء</button>
          <button
            type="button"
            className="btn ghost sm"
            onClick={async (e) => {
              e.stopPropagation();
              try {
                await mutations.cancel({ id: a.id });
                toast.success('أُلغي التعيين');
              } catch (err) {
                toast.error(serverError(err, 'تعذَّر الإلغاء.'));
              }
            }}
          >
            إلغاء
          </button>
        </span>
      ) : <span className="inst-na ulara-break">—</span>,
    },
  ];

  return (
    <PageFrame width="wide">
      <PageHeader icon={UserPlus}
        title="المناصب والتعيينات"
        eyebrow="مساحة العمل المؤسسية"
        description="المناصب القانونية وتعيين شاغليها: المسمى ونطاق الوحدة ومرجع القرار."
        meta={canManage ? (
          <button type="button" className="btn primary sm" onClick={() => setFormOpen(true)}>
            <Icon icon={Plus} size={16} /> تعيين جديد
          </button>
        ) : null}
      />

      <InstFilters>
        <InstSelect
          ariaLabel="تصفية بحالة التعيين"
          anyLabel="كل الحالات"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          options={Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </InstFilters>

      {/* R359 final · W3 — the appointments facts ride the KPI band. */}
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'APPOINTMENTS',
            label: 'التعيينات (الاستعلام الحالي)',
            value: appointmentsQuery.data?.meta.total ?? 0,
            empty: appointmentsQuery.data == null,
          },
          {
            index: '02',
            caption: 'POSITION TEMPLATES',
            label: 'قوالب المناصب المؤهلة لنوع مؤسستك',
            value: eligibleTemplates.length,
            empty: templatesQuery.data == null,
          },
          {
            index: '03',
            caption: 'CATEGORIES',
            label: 'فئات الدليل المعروضة',
            value: catalogByCategory.length,
            empty: templatesQuery.data == null,
          },
        ]}
      />

      <InstSection index="01" caption="APPOINTMENTS" title="سجلّ التعيينات" pad="none">
      <InstPagedTable
        query={appointmentsQuery}
        columns={columns}
        rowKey={(a) => a.id}
        ariaLabel="سجل التعيينات"
        unit={APPT_UNIT}
        onPage={setPage}
        empty={null}
        onRowClick={openAppointment}
      />
      </InstSection>

      <InstSection
        index="02"
        caption="POSITION CATALOG"
        title="دليل المناصب المعتمدة"
        description="القوالب القانونية العائدة للدليل. تُعرض كما تعيدها الخدمة، مؤهلةً لنوع مؤسستك."
      >
        <InstStates
          isLoading={templatesQuery.isLoading}
          error={templatesQuery.error}
          isEmpty={eligibleTemplates.length === 0}
        >
          {catalogByCategory.map(([category, list]) => (
            <div key={category} className="inst-catalog-group">
              <h4 className="inst-catalog-group-title ulara-break">
                {POSITION_CATEGORY_LABELS[category as keyof typeof POSITION_CATEGORY_LABELS] ?? category}
              </h4>
              <DetailList
                items={list.map((t) => ({
                  label: t.titleAr,
                  value: (
                    <span className="inst-actions">
                      {t.scopeRequirement && (
                        <span className="inst-tree-kind ulara-break">يتطلب: {ORG_UNIT_TYPE_LABELS[t.scopeRequirement]}</span>
                      )}
                      {t.isLocalVariant && <EnumChip value="DRAFT" labels={{ DRAFT: 'نسخة محلية' }} />}
                      <span className="font-mono inst-tree-kind">{t.code}</span>
                    </span>
                  ),
                }))}
              />
            </div>
          ))}
        </InstStates>
      </InstSection>

      <InstFormDialog
        open={formOpen}
        title="تعيين جديد"
        description="يتحقق الخادم من أهلية المنصب لنوع المؤسسة، ونوع الوحدة المطلوبة، وعدم تعارض التعيين مع تعيين قائم."
        fields={APPOINTMENT_FIELDS}
        selectOverrides={{
          personId: { options: peopleOptions },
          positionCode: {
            options: eligibleTemplates.map((t) => ({ value: t.code, label: t.titleAr })),
            status: <p className="inst-hint">{template?.scopeRequirement
              ? `هذا المنصب يتطلب وحدة من نوع: ${ORG_UNIT_TYPE_LABELS[template.scopeRequirement]}.`
              : 'المناصب المعروضة مؤهلة لنوع مؤسستك حسب الدليل.'}</p>,
          },
          orgUnitId: {
            options: unitOptions,
            status: incompatibleUnit && <p className="inst-hint" role="alert">اختر وحدة تناسب المنصب المحدد.</p>,
          },
        }}
        submitLabel="تسجيل التعيين"
        busy={busy}
        wide
        onFieldChange={(name, value) => {
          if (name === 'positionCode') setTemplateChoice(String(value));
          if (name === 'orgUnitId') setUnitChoice(String(value));
        }}
        onCancel={closeAppointmentForm}
        onSubmit={submitAppointment}
      />

      {/* end-appointment confirm */}
      {endTarget && (
        <InstFormDialog
          open
          title="إنهاء التعيين"
          description="سيُسجَّل الإنهاء بتاريخه مع مرجع القرار إن وُجد."
          fields={[
            { kind: 'date', name: 'endDate', label: 'تاريخ الإنهاء' },
            { kind: 'text', name: 'notes', label: 'ملاحظات', maxLength: 300 },
          ]}
          submitLabel="إنهاء"
          busy={busy}
          onCancel={() => setEndTarget(null)}
          onSubmit={async (values) => {
            if (!endTarget) return 'لا يوجد تعيين محدد.';
            setBusy(true);
            try {
              await mutations.end({
                id: endTarget.id,
                endDate: values.endDate as string | undefined,
                notes: values.notes as string | undefined,
              });
              toast.success('أُنهي التعيين');
              setEndTarget(null);
            } catch (err) {
              return serverError(err, 'تعذَّر إنهاء التعيين.');
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </PageFrame>
  );
}

/* ── the standalone appointment record (/institution/appointments/:id) ── */

/** The PR handoff's documented follow-up: a standalone appointment
 *  detail — the full statutory record (holder, position, unit scope,
 *  decision refs, term dates, the acting flag) on its own route, so
 *  the register links from the person file AND the appointments
 *  table. Read-only here; the lifecycle actions stay on the owning
 *  surfaces (table end/cancel + the server's guards). */
export function InstitutionAppointmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const query = useAppointment(id ?? null);

  const a = query.data;

  return (
    <PageFrame width="default">
      <PageHeader icon={UserPlus}
        title={a ? (a.position?.titleAr ?? 'سجل تعيين') : 'سجل تعيين'}
        eyebrow="المناصب والتعيينات"
        description="السجل الكامل للتعيين. الحامل، المنصب القانوني، نطاق الوحدة، مراجع القرار، ومدة الشغل."
        meta={a ? (
          <span className="inst-actions">
            <EnumChip value={a.status} labels={APPOINTMENT_STATUS_LABELS} />
            {a.acting && <EnumChip value="ACTING" labels={{ ACTING: 'بالوكالة' }} />}
          </span>
        ) : null}
      />
      <InstStates isLoading={query.isLoading} error={query.error} isEmpty={!a}>
        {a && (
          <InstSection index="01" caption="RECORD" title="بيانات السجل">
            <DetailList
              items={[
                { label: 'الحامل', value: a.person?.fullNameAr ?? '—' },
                { label: 'المنصب', value: a.position ? (<>{a.position.titleAr} (<bdi>{a.position.code}</bdi>)</>) : '—' },
                {
                  label: 'نطاق الوحدة',
                  value: a.orgUnit
                    ? `${a.orgUnit.nameAr} (${ORG_UNIT_TYPE_LABELS[a.orgUnit.type] ?? a.orgUnit.type})`
                    : 'على مستوى المؤسسة',
                },
                { label: 'منذ', value: formatDate(a.startDate) },
                { label: 'حتى', value: a.endDate ? formatDate(a.endDate) : 'مفتوح' },
                { label: 'مدة (أشهر)', value: a.termMonths ? String(a.termMonths) : '—' },
                { label: 'رقم القرار', value: a.decisionNumber ? <bdi>{a.decisionNumber}</bdi> : '—' },
                { label: 'تاريخ القرار', value: a.decisionDate ? formatDate(a.decisionDate) : '—' },
              ]}
            />
          </InstSection>
        )}
      </InstStates>
    </PageFrame>
  );
}
