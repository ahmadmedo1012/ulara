/**
 * r352 §J — physical laboratories, workshops & resources: PHYSICAL
 * facilities (never the platform's virtual labs), equipment with
 * condition/status, maintenance work orders, reservations, and safety
 * incidents — with filters and dedicated detail routes.
 */
import {
  useState, useNavigate, useParams, Plus,
  PageFrame, PageHeader, toast, formatDate,
  Icon, serverError, DetailList, EnumChip,
  InstFilters, InstFormDialog, InstPagedTable, InstSection,
  InstStates, InstSelect, type InstColumn, type InstField,
  type InstFormValues,
} from './scaffold';
import { Wrench } from 'lucide-react';
import { tripoliTime, tripoliWallTimeInstant } from '../../lib/calendar';
import { KpiBand } from '../../components/patterns';
import { TablePaginationFooter } from '../admin/TablePaginationFooter';
import { useInstitutionScope } from '../../stores/auth.store';
import {
  useEquipment, useFacilities, useFacility, useMyCapabilities,
  useOrgUnitTree, usePrograms, useReservations, useSafetyIncidents, useWorkOrders, useInstActions } from '../../hooks/institutional/queries';
import * as instApi from '../../lib/institutional/api';
import {
  EQUIPMENT_CONDITION_LABELS, EQUIPMENT_STATUS_LABELS, FACILITY_STATUS_LABELS,
  FACILITY_TYPE_LABELS, INCIDENT_KIND_LABELS, INCIDENT_SEVERITY_LABELS,
  RESERVATION_STATUS_LABELS, WORK_ORDER_KIND_LABELS, WORK_ORDER_STATUS_LABELS,
} from '../../lib/institutional/labels';
import type { Equipment, Facility } from '../../lib/institutional/types';
import { flattenUnits } from '../../lib/institutional/orgUnitOptions';

const FAC_UNIT: [string, string, string, string] = ['منشأة واحدة', 'منشأتان', 'منشآت', 'منشأة'];
const EQ_UNIT: [string, string, string, string] = ['جهازًا واحدًا', 'جهازين', 'أجهزة', 'جهاز'];
const RES_UNIT: [string, string, string, string] = ['حجزًا واحدًا', 'حجزين', 'حجوزات', 'حجزًا'];

const RESERVATION_FIELDS: InstField[] = [
  { kind: 'text', name: 'purpose', label: 'الغرض من الحجز', required: true, maxLength: 160 },
  { kind: 'datetime-local', name: 'startsAt', label: 'تاريخ ووقت البدء', required: true },
  { kind: 'datetime-local', name: 'endsAt', label: 'تاريخ ووقت الانتهاء', required: true },
];

function reservationStamp(value: string): string {
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? '—' : `${formatDate(instant)}، ${tripoliTime(instant)}`;
}

export function InstitutionFacilitiesPage() {
  const navigate = useNavigate();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('FACILITIES_MANAGE') ?? false;

  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [eqStatus, setEqStatus] = useState('');
  const [page, setPage] = useState(1);
  const [eqPage, setEqPage] = useState(1);

  const facilitiesQuery = useFacilities({ type: type || undefined, status: status || undefined, page, limit: 10 });
  const equipmentQuery = useEquipment({ status: eqStatus || undefined, page: eqPage, limit: 10 });
  const treeQuery = useOrgUnitTree();
  const mutations = useInstActions(['facilities'], {
    create: (i: Parameters<typeof instApi.createFacility>[0]) => instApi.createFacility(i),
  });
  const equipmentMutations = useInstActions(['equipment'], {
    create: (i: Parameters<typeof instApi.createEquipment>[0]) => instApi.createEquipment(i),
  });

  const [facOpen, setFacOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const unitOptions = (treeQuery.data ? flattenUnits(treeQuery.data) : [])
    .map((u) => ({ value: u.id, label: u.nameAr }));

  const facFields: InstField[] = [
    { kind: 'text', name: 'nameAr', label: 'اسم المنشأة', required: true, maxLength: 160 },
    {
      kind: 'select', name: 'type', label: 'النوع', required: true,
      options: Object.entries(FACILITY_TYPE_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'text', name: 'code', label: 'الرمز', maxLength: 40 },
    { kind: 'select', name: 'orgUnitId', label: 'الوحدة المسؤولة', options: unitOptions },
    { kind: 'text', name: 'building', label: 'المبنى', maxLength: 80 },
    { kind: 'text', name: 'room', label: 'القاعة/الغرفة', maxLength: 80 },
    { kind: 'number', name: 'capacity', label: 'السعة', min: 1, max: 2000 },
    { kind: 'textarea', name: 'safetyNotes', label: 'ملاحظات السلامة', rows: 2, maxLength: 400 },
  ];

  const submit = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      await mutations.create({
        nameAr: values.nameAr as string,
        type: String(values.type),
        code: values.code as string | undefined,
        orgUnitId: values.orgUnitId as string | undefined,
        building: values.building as string | undefined,
        room: values.room as string | undefined,
        capacity: values.capacity as number | undefined,
        safetyNotes: values.safetyNotes as string | undefined,
      });
      toast.success('أُضيفت المنشأة');
      setFacOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّرت الإضافة.');
    } finally {
      setBusy(false);
    }
  };

  const facilitiesOptions = (facilitiesQuery.data?.data ?? []).map((f) => ({
    value: f.id, label: f.nameAr,
  }));

  const eqFields: InstField[] = [
    { kind: 'text', name: 'nameAr', label: 'اسم الجهاز/المعدة', required: true, maxLength: 160 },
    { kind: 'text', name: 'code', label: 'الرمز', maxLength: 40 },
    { kind: 'select', name: 'facilityId', label: 'المنشأة', options: facilitiesOptions, hint: 'اختياري. يمكن ربط الجهاز بوحدة لاحقًا.' },
    { kind: 'text', name: 'category', label: 'الفئة', maxLength: 120 },
    { kind: 'text', name: 'serialNumber', label: 'الرقم التسلسلي', maxLength: 120 },
    {
      kind: 'select', name: 'condition', label: 'الحالة الفنية', required: true,
      options: Object.entries(EQUIPMENT_CONDITION_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'number', name: 'value', label: 'القيمة التقديرية', min: 0, max: 1e9 },
  ];

  const submitEquipment = async (values: InstFormValues): Promise<string | void> => {
    setBusy(true);
    try {
      await equipmentMutations.create({
        nameAr: values.nameAr as string,
        code: values.code as string | undefined,
        facilityId: values.facilityId as string | undefined,
        category: values.category as string | undefined,
        serialNumber: values.serialNumber as string | undefined,
        condition: String(values.condition) as never,
        value: values.value as number | undefined,
      });
      toast.success('أُضيف الجهاز إلى الجرد');
      setEqOpen(false);
    } catch (err) {
      return serverError(err, 'تعذّرت الإضافة.');
    } finally {
      setBusy(false);
    }
  };

  const facColumns: Array<InstColumn<Facility>> = [
    { head: 'المنشأة', cell: (f) => <span className="inst-tree-name ulara-break">{f.nameAr}</span> },
    { head: 'النوع', cell: (f) => FACILITY_TYPE_LABELS[f.type] },
    { head: 'الوحدة', cell: (f) => f.orgUnit?.nameAr ?? '—' },
    { head: 'الموقع', mobileHidden: true, cell: (f) => [f.building, f.room].filter(Boolean).join(' · ') || '—' },
    { head: 'الأجهزة', mobileHidden: true, cell: (f) => <span className="font-mono">{f._count?.equipment ?? '—'}</span> },
    { head: 'الحالة', cell: (f) => <EnumChip value={f.status} labels={FACILITY_STATUS_LABELS} /> },
  ];

  const eqColumns: Array<InstColumn<Equipment>> = [
    { head: 'الجهاز', cell: (e) => <span className="inst-tree-name ulara-break">{e.nameAr}</span> },
    { head: 'الفئة', cell: (e) => e.category ?? '—' },
    { head: 'المنشأة', mobileHidden: true, cell: (e) => e.facility?.nameAr ?? '—' },
    { head: 'الحالة', cell: (e) => <EnumChip value={e.status} labels={EQUIPMENT_STATUS_LABELS} /> },
    { head: 'الصيانة/الحالة الفنية', cell: (e) => <EnumChip value={e.condition} labels={EQUIPMENT_CONDITION_LABELS} /> },
  ];

  return (
    <PageFrame width="wide">
      <PageHeader icon={Wrench}
        title="المعامل والورش والموارد"
        eyebrow="مساحة العمل المؤسسية"
        description="المعامل والورش وقاعات التدريب العملي: أجهزتها وصيانتها وحجوزاتها وسجلات سلامتها."
        meta={canManage ? (
          <button type="button" className="btn primary sm" onClick={() => setFacOpen(true)}>
            <Icon icon={Plus} size={16} /> منشأة جديدة
          </button>
        ) : null}
      />

      {/* R359 final · W3 — the facilities facts ride the KPI band. */}
      <KpiBand
        items={[
          {
            index: '01',
            caption: 'FACILITIES',
            label: 'المنشآت (الاستعلام الحالي)',
            value: facilitiesQuery.data?.meta.total ?? 0,
            empty: facilitiesQuery.data == null,
          },
          {
            index: '02',
            caption: 'EQUIPMENT',
            label: 'الأجهزة والمعدات (الاستعلام الحالي)',
            value: equipmentQuery.data?.meta.total ?? 0,
            empty: equipmentQuery.data == null,
          },
        ]}
      />

      <InstSection index="01" caption="FACILITIES" title="المنشآت" pad="none">
        <div className="sg-pad-in">
        <InstFilters>
          <InstSelect
            ariaLabel="تصفية بالنوع"
            anyLabel="كل الأنواع"
            value={type}
            onChange={(v) => { setType(v); setPage(1); }}
            options={Object.entries(FACILITY_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <InstSelect
            ariaLabel="تصفية بالحالة"
            anyLabel="كل الحالات"
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={Object.entries(FACILITY_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </InstFilters>
        </div>
        <InstPagedTable
          query={facilitiesQuery}
          columns={facColumns}
          rowKey={(f) => f.id}
          ariaLabel="قائمة المنشآت"
          unit={FAC_UNIT}
          onPage={setPage}
          onRowClick={(f) => navigate(`/institution/facilities/${f.id}`)}
        />
      </InstSection>

      <InstSection
        index="02"
        caption="EQUIPMENT"
        title="الأجهزة والمعدات"
        description="جرد الأصول وحالتها الفنية ومسؤوليها. وربطها بالبرامج التي تخدمها من صفحة تفاصيل المنشأة."
        actions={canManage ? (
          <button type="button" className="btn primary sm" onClick={() => setEqOpen(true)}>
            <Icon icon={Plus} size={16} /> جهاز جديد
          </button>
        ) : null}
      >
        <InstFilters>
          <InstSelect
            ariaLabel="تصفية بحالة الجهاز"
            anyLabel="كل الحالات"
            value={eqStatus}
            onChange={(v) => { setEqStatus(v); setEqPage(1); }}
            options={Object.entries(EQUIPMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </InstFilters>
        <InstPagedTable
          query={equipmentQuery}
          columns={eqColumns}
          rowKey={(e) => e.id}
          ariaLabel="قائمة الأجهزة"
          unit={EQ_UNIT}
          onPage={setEqPage}
        />
      </InstSection>

      <InstFormDialog open={facOpen} title="منشأة مادية جديدة" fields={facFields} submitLabel="إضافة" busy={busy} wide onCancel={() => setFacOpen(false)} onSubmit={submit} />
      <InstFormDialog open={eqOpen} title="جهاز/معدة جديدة" fields={eqFields} submitLabel="إضافة" busy={busy} wide onCancel={() => setEqOpen(false)} onSubmit={submitEquipment} />
    </PageFrame>
  );
}

/* ── facility detail (/institution/facilities/:id) ───────────────── */

export function InstitutionFacilityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const scope = useInstitutionScope();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('FACILITIES_MANAGE') ?? false;

  const facilityQuery = useFacility(id ?? null);
  // Programs for the equipment↔program linkage (the PR handoff's
  // documented follow-up: TVET equipment serves specific programs).
  const programsQuery = usePrograms({ page: 1, limit: 100, status: 'ACTIVE' });

  const workOrderMutations = useInstActions(['work-orders'], {
    create: (i: Parameters<typeof instApi.createWorkOrder>[0]) => instApi.createWorkOrder(i),
  });
  const reservationMutations = useInstActions(['reservations'], {
    create: (i: Parameters<typeof instApi.createReservation>[0]) => instApi.createReservation(i),
    update: (i: { id: string; status: string }) => instApi.updateReservation(i.id, { status: i.status }),
  });
  const incidentMutations = useInstActions(['safety-incidents'], {
    create: (i: Parameters<typeof instApi.createSafetyIncident>[0]) => instApi.createSafetyIncident(i),
  });
  const equipmentProgramMutations = useInstActions(
    ['equipment'],
    {
      linkProgram: (i: { equipmentId: string; programId: string }) =>
        instApi.linkEquipmentProgram(i.equipmentId, { programId: i.programId }),
      unlinkProgram: (i: { equipmentId: string; programId: string }) =>
        instApi.unlinkEquipmentProgram(i.equipmentId, i.programId),
    },
  );

  const [woOpen, setWoOpen] = useState(false);
  const [resOpen, setResOpen] = useState(false);
  const [incidentOpen, setIncidentOpen] = useState(false);
  // Equipment↔program linkage: which equipment row, and which mode
  // (link vs unlink — the DELETE takes the program id the caller
  // selects; the list endpoint exposes programLinkCount only).
  const [linkTarget, setLinkTarget] = useState<Equipment | null>(null);
  const [linkMode, setLinkMode] = useState<'link' | 'unlink'>('link');
  const [busy, setBusy] = useState(false);

  const programOptions = (programsQuery.data?.data ?? []).map((p) => ({
    value: p.id, label: `${p.nameAr}${p.code ? ` (${p.code})` : ''}`,
  }));

  const linkFields: InstField[] = [
    {
      kind: 'select', name: 'programId', label: 'البرنامج', required: true,
      options: programOptions,
      hint: linkMode === 'link'
        ? 'الربط يوثّق أن هذا الجهاز يخدم البرنامج المحدد (معايير التدريب العملي).'
        : 'يفصل الجهاز عن البرنامج المحدد. اختر البرنامج الذي تعرفه مربوطًا (الخادم يرفض غير المربوط).',
    },
  ];

  const submitLink = async (values: InstFormValues): Promise<string | void> => {
    if (!linkTarget) return;
    setBusy(true);
    try {
      if (linkMode === 'link') {
        await equipmentProgramMutations.linkProgram({
          equipmentId: linkTarget.id, programId: String(values.programId),
        });
        toast.success('رُبط الجهاز بالبرنامج');
      } else {
        await equipmentProgramMutations.unlinkProgram({
          equipmentId: linkTarget.id, programId: String(values.programId),
        });
        toast.success('فُصل الجهاز عن البرنامج');
      }
      setLinkTarget(null);
    } catch (err) {
      return serverError(err, linkMode === 'link' ? 'تعذّر الربط.' : 'تعذّر الفصل.');
    } finally {
      setBusy(false);
    }
  };

  const facility = facilityQuery.data;
  /* r416: the registers query THIS facility server-side (the backend's
   * facilityId filter) — the old fetches read the institution-wide latest
   * slice then client-filtered, so an older order/incident for this
   * facility vanished whenever newer OTHER-facility records filled the
   * slice (a silent «لا أوامر صيانة مسجلة» while real orders existed). */

  const woFields: InstField[] = [
    { kind: 'text', name: 'titleAr', label: 'عنوان أمر العمل', required: true, maxLength: 160 },
    {
      kind: 'select', name: 'kind', label: 'النوع', required: true,
      options: Object.entries(WORK_ORDER_KIND_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'textarea', name: 'description', label: 'الوصف', rows: 2, maxLength: 500 },
    { kind: 'date', name: 'scheduledDate', label: 'التاريخ المخطط' },
  ];

  const incidentFields: InstField[] = [
    {
      kind: 'select', name: 'kind', label: 'النوع', required: true,
      options: Object.entries(INCIDENT_KIND_LABELS).map(([value, label]) => ({ value, label })),
    },
    {
      kind: 'select', name: 'severity', label: 'الخطورة',
      options: Object.entries(INCIDENT_SEVERITY_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'text', name: 'titleAr', label: 'العنوان', required: true, maxLength: 160 },
    { kind: 'textarea', name: 'description', label: 'التفصيل', rows: 2, maxLength: 500 },
    { kind: 'date', name: 'occurredAt', label: 'تاريخ الحدث', required: true },
  ];

  const submitWo = async (values: InstFormValues): Promise<string | void> => {
    if (!facility) return;
    setBusy(true);
    try {
      await workOrderMutations.create({
        titleAr: values.titleAr as string,
        kind: String(values.kind),
        facilityId: facility.id,
        description: values.description as string | undefined,
        scheduledDate: values.scheduledDate as string | undefined,
      });
      toast.success('أُنشئ أمر العمل');
      setWoOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر الإنشاء.');
    } finally {
      setBusy(false);
    }
  };

  const submitRes = async (values: InstFormValues): Promise<string | void> => {
    if (!facility) return;
    const startsAt = tripoliWallTimeInstant(values.startsAt);
    const endsAt = tripoliWallTimeInstant(values.endsAt);
    if (!startsAt || !endsAt) return 'أدخل تاريخًا ووقتًا صالحين للبدء والانتهاء.';
    if (endsAt <= startsAt) return 'نهاية الحجز يجب أن تكون بعد بدايته.';
    setBusy(true);
    try {
      await reservationMutations.create({
        facilityId: facility.id,
        purpose: values.purpose as string,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      });
      toast.success('طُلب الحجز');
      setResOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر الحجز (تحقق من عدم التداخل).');
    } finally {
      setBusy(false);
    }
  };

  const submitIncident = async (values: InstFormValues): Promise<string | void> => {
    if (!facility) return;
    setBusy(true);
    try {
      await incidentMutations.create({
        kind: String(values.kind),
        severity: values.severity as string | undefined,
        titleAr: values.titleAr as string,
        description: values.description as string | undefined,
        facilityId: facility.id,
        occurredAt: values.occurredAt as string,
      });
      toast.success('سُجِّل الحدث');
      setIncidentOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر التسجيل.');
    } finally {
      setBusy(false);
    }
  };

  const advanceReservation = async (resId: string, next: string) => {
    setBusy(true);
    try {
      await reservationMutations.update({ id: resId, status: next });
      toast.success('حُدِّث الحجز');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر التحديث.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageFrame width="default">
      <PageHeader icon={Wrench}
        title={facility?.nameAr ?? 'تفاصيل المنشأة'}
        eyebrow="المعامل والموارد"
        description={facility ? FACILITY_TYPE_LABELS[facility.type] : undefined}
        meta={facility ? <EnumChip value={facility.status} labels={FACILITY_STATUS_LABELS} /> : null}
        breadcrumbs={[{ label: 'المعامل والموارد', to: '/institution/facilities' }]}
      />
      <InstStates isLoading={facilityQuery.isLoading} error={facilityQuery.error} isEmpty={!facility}>
        {facility && (
          <>
            <InstSection index="01" caption="FACILITY" title="بيانات المنشأة">
              <DetailList
                items={[
                  { label: 'الوحدة المسؤولة', value: facility.orgUnit?.nameAr ?? null },
                  { label: 'المبنى/القاعة', value: [facility.building, facility.room].filter(Boolean).join(' · ') || null },
                  { label: 'السعة', value: facility.capacity ?? null },
                  { label: 'ملاحظات السلامة', value: facility.safetyNotes ?? null },
                ]}
              />
            </InstSection>

            <FacilityEquipmentLedger
              key={JSON.stringify([scope, facility.id, 'equipment'])}
              facilityId={facility.id}
              canManage={canManage}
              busy={busy}
              onSelect={(equipment, mode) => { setLinkMode(mode); setLinkTarget(equipment); }}
            />

            <FacilityMaintenanceLedger
              key={JSON.stringify([scope, facility.id, 'maintenance'])}
              facilityId={facility.id}
              canManage={canManage}
              onCreate={() => setWoOpen(true)}
            />

            <FacilityReservationLedger
              key={JSON.stringify([scope, facility.id])}
              facilityId={facility.id}
              canManage={canManage}
              busy={busy}
              onRequest={() => setResOpen(true)}
              onDecision={advanceReservation}
            />

            <FacilitySafetyLedger
              key={JSON.stringify([scope, facility.id, 'safety'])}
              facilityId={facility.id}
              canManage={canManage}
              onCreate={() => setIncidentOpen(true)}
            />
          </>
        )}
      </InstStates>

      <InstFormDialog open={woOpen} title="أمر صيانة جديد" fields={woFields} submitLabel="إنشاء" busy={busy} onCancel={() => setWoOpen(false)} onSubmit={submitWo} />
      <InstFormDialog open={resOpen} title="طلب حجز المنشأة" description="أدخل التاريخ والوقت بتوقيت طرابلس." fields={RESERVATION_FIELDS} submitLabel="طلب" busy={busy} onCancel={() => setResOpen(false)} onSubmit={submitRes} />
      <InstFormDialog open={incidentOpen} title="تسجيل حادث/تفتيش سلامة" fields={incidentFields} submitLabel="تسجيل" busy={busy} onCancel={() => setIncidentOpen(false)} onSubmit={submitIncident} />

      {/* Equipment↔program linkage (the documented follow-up). */}
      <InstFormDialog
        open={linkTarget !== null}
        title={linkMode === 'link'
          ? `ربط «${linkTarget?.nameAr ?? ''}» ببرنامج`
          : `فصل «${linkTarget?.nameAr ?? ''}» عن برنامج`}
        fields={linkFields}
        submitLabel={linkMode === 'link' ? 'ربط' : 'فصل'}
        busy={busy}
        onCancel={() => setLinkTarget(null)}
        onSubmit={submitLink}
      />
    </PageFrame>
  );
}

function FacilityEquipmentLedger({ facilityId, canManage, busy, onSelect }: {
  facilityId: string;
  canManage: boolean;
  busy: boolean;
  onSelect: (equipment: Equipment, mode: 'link' | 'unlink') => void;
}) {
  const [{ page, previousMeta }, setWindow] = useState<HistoryWindow>({ page: 1 });
  const equipmentQuery = useEquipment({ facilityId, page, limit: 50 });
  const rows = equipmentQuery.data?.data ?? [];
  const meta = (equipmentQuery.isPlaceholderData ? undefined : equipmentQuery.data?.meta) ?? previousMeta;
  return (
    <InstSection
      index="02"
      caption="EQUIPMENT"
      title="أجهزة المنشأة"
      description="جرد المنشأة. كل جهاز يوثّق البرامج التي يخدمها (معايير التدريب العملي)."
    >
      <InstStates
        isLoading={equipmentQuery.isLoading || equipmentQuery.isPlaceholderData}
        error={equipmentQuery.error}
        isEmpty={rows.length === 0}
        onRetry={() => { void equipmentQuery.refetch({ cancelRefetch: false }); }}
      >
        <DetailList
          items={rows.map((e) => ({
            label: (
              <span className="inst-actions">
                {e.nameAr}
                {typeof e.programLinkCount === 'number' && e.programLinkCount > 0 && (
                  <EnumChip value="LINKED" labels={{ LINKED: `برامج: ${e.programLinkCount}` }} />
                )}
              </span>
            ),
            value: (
              <span className="inst-actions">
                <EnumChip value={e.status} labels={EQUIPMENT_STATUS_LABELS} />
                <EnumChip value={e.condition} labels={EQUIPMENT_CONDITION_LABELS} />
                {e.responsiblePerson && <span className="inst-tree-kind ulara-break">{e.responsiblePerson.fullNameAr}</span>}
                {canManage && (
                  <>
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={() => onSelect(e, 'link')}>ربط ببرنامج</button>
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={() => onSelect(e, 'unlink')}>فصل عن برنامج</button>
                  </>
                )}
              </span>
            ),
          }))}
        />
      </InstStates>
      {meta && meta.totalPages > 1 && (
        <TablePaginationFooter
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          unit={EQ_UNIT}
          onPage={(next) => setWindow({ page: next, previousMeta: meta })}
        />
      )}
    </InstSection>
  );
}

function FacilityReservationLedger({ facilityId, canManage, busy, onRequest, onDecision }: {
  facilityId: string;
  canManage: boolean;
  busy: boolean;
  onRequest: () => void;
  onDecision: (id: string, status: 'APPROVED' | 'REJECTED') => void;
}) {
  const [{ page, previousMeta }, setWindow] = useState<{ page: number; previousMeta?: { totalPages: number; total: number } }>({ page: 1 });
  const reservationsQuery = useReservations({ facilityId, page, limit: 20 });
  const rows = reservationsQuery.data?.data ?? [];
  // Keep the back path usable if a later-page request fails. Never show
  // a previous page's reservation rows or actions as the requested page.
  const meta = reservationsQuery.data?.meta ?? previousMeta;
  return (
    <InstSection
      title="الحجوزات"
      description="جميع مواعيد الحجز بتوقيت طرابلس."
      actions={
        <button type="button" className="btn ghost sm" onClick={onRequest}>
          <Icon icon={Plus} size={16} /> طلب حجز
        </button>
      }
    >
      <InstStates
        isLoading={reservationsQuery.isLoading || reservationsQuery.isPlaceholderData}
        error={reservationsQuery.error}
        isEmpty={rows.length === 0}
      >
        <DetailList
          items={rows.map((r) => ({
            label: r.purpose,
            value: (
              <span className="inst-actions">
                <EnumChip value={r.status} labels={RESERVATION_STATUS_LABELS} />
                <span className="inst-tree-kind ulara-break">من <bdi>{reservationStamp(r.startsAt)}</bdi> إلى <bdi>{reservationStamp(r.endsAt)}</bdi></span>
                {canManage && r.status === 'REQUESTED' && (
                  <>
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={() => onDecision(r.id, 'APPROVED')}>اعتماد</button>
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={() => onDecision(r.id, 'REJECTED')}>رفض</button>
                  </>
                )}
              </span>
            ),
          }))}
        />
      </InstStates>
      {meta && meta.totalPages > 1 && (
        <TablePaginationFooter
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          unit={RES_UNIT}
          onPage={(next) => setWindow({ page: next, previousMeta: meta })}
        />
      )}
    </InstSection>
  );
}

interface FacilityHistoryProps { facilityId: string; canManage: boolean; onCreate: () => void }
interface HistoryWindow { page: number; previousMeta?: { totalPages: number; total: number } }
const ORDER_UNIT: [string, string, string, string] = ['أمر واحد', 'أمران', 'أوامر', 'أمرًا'];
const INCIDENT_UNIT: [string, string, string, string] = ['سجل واحد', 'سجلان', 'سجلات', 'سجلًا'];

function FacilityMaintenanceLedger({ facilityId, canManage, onCreate }: FacilityHistoryProps) {
  const [{ page, previousMeta }, setWindow] = useState<HistoryWindow>({ page: 1 });
  const workOrdersQuery = useWorkOrders({ facilityId, page, limit: 50 });
  const workOrders = workOrdersQuery.data?.data ?? [];
  const meta = (workOrdersQuery.isPlaceholderData ? undefined : workOrdersQuery.data?.meta) ?? previousMeta;
  return (
    <InstSection
      title="أوامر الصيانة"
      description="الصيانة الوقائية والتصحيحية وتفتيش السلامة والتركيب."
      actions={canManage ? (
        <button type="button" className="btn ghost sm" onClick={onCreate}>
          <Icon icon={Plus} size={16} /> أمر عمل
        </button>
      ) : null}
    >
      <InstStates
        isLoading={workOrdersQuery.isLoading || workOrdersQuery.isPlaceholderData}
        error={workOrdersQuery.error}
        isEmpty={workOrders.length === 0}
        empty={<p className="inst-section-desc ulara-break">لا أوامر صيانة مسجلة لهذه المنشأة.</p>}
        onRetry={() => { void workOrdersQuery.refetch({ cancelRefetch: false }); }}
      >
        <DetailList
          items={workOrders.map((w) => ({
            label: w.titleAr,
            value: (
              <span className="inst-actions">
                <EnumChip value={w.status} labels={WORK_ORDER_STATUS_LABELS} />
                <span className="inst-tree-kind ulara-break">{WORK_ORDER_KIND_LABELS[w.kind]}</span>
                {w.scheduledDate && <span className="inst-tree-kind ulara-break">{formatDate(w.scheduledDate)}</span>}
              </span>
            ),
          }))}
        />
      </InstStates>
      {meta && meta.totalPages > 1 && (
        <TablePaginationFooter
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          unit={ORDER_UNIT}
          onPage={(next) => setWindow({ page: next, previousMeta: meta })}
        />
      )}
    </InstSection>
  );
}

function FacilitySafetyLedger({ facilityId, canManage, onCreate }: FacilityHistoryProps) {
  const [{ page, previousMeta }, setWindow] = useState<HistoryWindow>({ page: 1 });
  const incidentsQuery = useSafetyIncidents({ facilityId, page, limit: 20 });
  const incidents = incidentsQuery.data?.data ?? [];
  const meta = (incidentsQuery.isPlaceholderData ? undefined : incidentsQuery.data?.meta) ?? previousMeta;
  return (
    <InstSection
      title="سجلات السلامة والحوادث"
      actions={canManage ? (
        <button type="button" className="btn ghost sm" onClick={onCreate}>
          <Icon icon={Plus} size={16} /> تسجيل حدث
        </button>
      ) : null}
    >
      <InstStates
        isLoading={incidentsQuery.isLoading || incidentsQuery.isPlaceholderData}
        error={incidentsQuery.error}
        isEmpty={incidents.length === 0}
        empty={<p className="inst-section-desc ulara-break">لا سجلات سلامة لهذه المنشأة.</p>}
        onRetry={() => { void incidentsQuery.refetch({ cancelRefetch: false }); }}
      >
        <DetailList
          items={incidents.map((i) => ({
            label: i.titleAr,
            value: (
              <span className="inst-actions">
                <span className="inst-tree-kind ulara-break">{INCIDENT_KIND_LABELS[i.kind]}</span>
                {i.severity && <EnumChip value={i.severity} labels={INCIDENT_SEVERITY_LABELS} />}
                <span className="inst-tree-kind ulara-break">{formatDate(i.occurredAt)}</span>
              </span>
            ),
          }))}
        />
      </InstStates>
      {meta && meta.totalPages > 1 && (
        <TablePaginationFooter
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          unit={INCIDENT_UNIT}
          onPage={(next) => setWindow({ page: next, previousMeta: meta })}
        />
      )}
    </InstSection>
  );
}
