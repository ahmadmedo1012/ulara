/**
 * r352 §F (cont.) — council detail + the MEETING lifecycle route.
 *
 * The meeting workspace reads as distinct readable phases (never one
 * oversized form):
 *   1. التحضير — agenda items (add/edit/status) + schedule + location.
 *   2. الانعقاد — mark HELD + bulk attendance.
 *   3. القرارات والتوصيات — resolutions with their own transitions.
 *   4. المحضر — draft (PUT, meeting must be HELD) → approve → sign.
 *   5. المتابعة — follow-up actions (FOLLOW_UP_ACTION resolutions
 *      with due dates and owners).
 * Server rules are the authority: every illegal transition surfaces
 * the server's own Arabic 409 message.
 */
import {
  useState, useNavigate, useParams, Plus,
  PageFrame, PageHeader, toast, formatDate,
  Icon, serverError, DetailList,
  InstFormDialog, InstSection, InstStates, type InstField,
  type InstFormValues,
} from './scaffold';
import { Search, UsersRound } from 'lucide-react';
import { useInstitutionScope } from '../../stores/auth.store';
import { TablePaginationFooter } from '../admin/TablePaginationFooter';
import { StatusFlag } from '../../components/institutional/kit';
import { DataSheet, SheetEmpty } from '../../components/patterns';
import { formatInt } from '../../utils/numbers';
import { tripoliTime, tripoliWallTimeInstant } from '../../lib/calendar';
import {
  useCouncil, useMyCapabilities, useMeeting, useMeetings, usePeople, useInstActions,
  useAttendancePeople,
} from '../../hooks/institutional/queries';

import * as instApi from '../../lib/institutional/api';
/* R359 final · D-6 — the governance documents register + the PDF
 * upload/download UI (r352 §12b), composed inside the council and
 * meeting surfaces. */
import { GovernanceDocuments, GovernanceUploadForm } from '../../components/institutional/documents';
import {
  AGENDA_STATUS_LABELS, ATTENDANCE_LABELS, COUNCIL_ROLE_LABELS, COUNCIL_STATUS_LABELS,
  COUNCIL_TYPE_LABELS, MEETING_STATUS_LABELS, MINUTES_STATUS_LABELS,
  RESOLUTION_KIND_LABELS, RESOLUTION_STATUS_LABELS, MEMBERSHIP_STATUS_LABELS,
} from '../../lib/institutional/labels';
import type { AttendanceStatus, MeetingDetail } from '../../lib/institutional/types';

function MeetingScheduleTime({ value }: { value: string }) {
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return '—';
  return <time dateTime={value}>{formatDate(instant)}، <bdi>{tripoliTime(instant)}</bdi></time>;
}

/* ── council detail (/institution/councils/:id) ─────────────────── */

const MEETING_UNIT: [string, string, string, string] = ['اجتماع واحد', 'اجتماعان', 'اجتماعات', 'اجتماعًا'];

/** The meeting endpoints map — one home for the council detail (adds
 *  create) and the meeting detail (the shared tail). Was a literal
 *  twin, jscpd-counted. */
const meetingEndpoints = () => ({
  update: (i: { id: string; input: Parameters<typeof instApi.updateMeeting>[1] }) =>
    instApi.updateMeeting(i.id, i.input),
  saveAttendance: (i: { meetingId: string; records: Parameters<typeof instApi.saveAttendance>[1] }) =>
    instApi.saveAttendance(i.meetingId, i.records),
  addAgendaItem: (i: { meetingId: string; input: Parameters<typeof instApi.addAgendaItem>[1] }) =>
    instApi.addAgendaItem(i.meetingId, i.input),
  updateAgendaItem: (i: { itemId: string; input: Parameters<typeof instApi.updateAgendaItem>[1] }) =>
    instApi.updateAgendaItem(i.itemId, i.input),
  addResolution: (i: { meetingId: string; input: Parameters<typeof instApi.addResolution>[1] }) =>
    instApi.addResolution(i.meetingId, i.input),
  updateResolution: (i: { id: string; input: Parameters<typeof instApi.updateResolution>[1] }) =>
    instApi.updateResolution(i.id, i.input),
  saveMinutes: (i: { meetingId: string; contentAr: string }) =>
    instApi.saveMinutes(i.meetingId, i.contentAr),
  approveMinutes: (i: { meetingId: string; approvedByPersonId: string }) =>
    instApi.approveMinutes(i.meetingId, i.approvedByPersonId),
  signMinutes: (i: { meetingId: string; signedByPersonId: string }) =>
    instApi.signMinutes(i.meetingId, i.signedByPersonId),
});

export function InstitutionCouncilDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('COUNCILS_MANAGE') ?? false;

  const councilQuery = useCouncil(id ?? null);
  const scope = useInstitutionScope();
  const ledgerKey = JSON.stringify([scope, id]);
  const [meetingWindow, setMeetingWindow] = useState<{ key: string; page: number; previousMeta: { totalPages: number; total: number } }>();
  const currentWindow = meetingWindow?.key === ledgerKey ? meetingWindow : undefined;
  const meetingPage = currentWindow?.page ?? 1;
  const meetingsQuery = useMeetings(id ?? null, { page: meetingPage, limit: 20 });
  const meetingRows = meetingsQuery.data?.data ?? [];
  const meetingMeta = (meetingsQuery.isPlaceholderData ? undefined : meetingsQuery.data?.meta) ?? currentWindow?.previousMeta;
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const mutations = useInstActions(['councils'], {
    addMember: (i: { councilId: string; input: Parameters<typeof instApi.addCouncilMember>[1] }) =>
      instApi.addCouncilMember(i.councilId, i.input),
    endMember: (i: { id: string; endDate?: string; reason?: string }) =>
      instApi.endCouncilMembership(i.id, i),
    addDocument: (i: { councilId: string; input: Parameters<typeof instApi.addCouncilDocument>[1] }) =>
      instApi.addCouncilDocument(i.councilId, i.input),
  });
  const meetingMutations = useInstActions(['meetings'], {
    create: (i: { councilId: string; input: Parameters<typeof instApi.createMeeting>[1] }) =>
      instApi.createMeeting(i.councilId, i.input),
    ...meetingEndpoints(),
  });

  const [memberOpen, setMemberOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [docOpen, setDocOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const council = councilQuery.data;
  const peopleOptions = (peopleQuery.data?.data ?? []).map((p) => ({ value: p.id, label: p.fullNameAr }));

  const memberFields: InstField[] = [
    { kind: 'select', name: 'personId', label: 'العضو', required: true, options: peopleOptions },
    {
      kind: 'select', name: 'role', label: 'الصفة', required: true,
      options: Object.entries(COUNCIL_ROLE_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'date', name: 'startDate', label: 'تاريخ بدء العضوية', required: true },
    { kind: 'date', name: 'endDate', label: 'تاريخ الانتهاء (اختياري)' },
    { kind: 'text', name: 'decisionRef', label: 'مرجع قرار التشكيل', maxLength: 120 },
  ];

  const meetingFields: InstField[] = [
    { kind: 'datetime-local', name: 'scheduledAt', label: 'تاريخ ووقت الاجتماع (بتوقيت طرابلس)', required: true },
    { kind: 'text', name: 'location', label: 'المكان', maxLength: 120 },
    { kind: 'number', name: 'seqNumber', label: 'الرقم التسلسلي', min: 1, hint: 'اختياري. فريد داخل المجلس.' },
    { kind: 'textarea', name: 'agendaSummary', label: 'ملخص جدول الأعمال', rows: 2, maxLength: 400 },
  ];

  const docFields: InstField[] = [
    { kind: 'text', name: 'titleAr', label: 'عنوان المستند', required: true, maxLength: 160 },
    { kind: 'text', name: 'fileUrl', label: 'رابط الملف', maxLength: 300, hint: 'مرجع/رابط. رفع البايتات غير مشمول في هذا العقد.' },
    { kind: 'text', name: 'kind', label: 'النوع', maxLength: 60 },
  ];

  const submitMember = async (values: InstFormValues): Promise<string | void> => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.addMember({
        councilId: id,
        input: {
          personId: values.personId as string,
          role: String(values.role),
          startDate: values.startDate as string,
          endDate: values.endDate as string | undefined,
          decisionRef: values.decisionRef as string | undefined,
        },
      });
      toast.success('أُضيف العضو');
      setMemberOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر إضافة العضو.');
    } finally {
      setBusy(false);
    }
  };

  const submitMeeting = async (values: InstFormValues): Promise<string | void> => {
    if (!id) return;
    const scheduledAt = tripoliWallTimeInstant(values.scheduledAt);
    if (!scheduledAt) return 'أدخل تاريخًا ووقتًا صالحين بتوقيت طرابلس.';
    setBusy(true);
    try {
      const created = await meetingMutations.create({
        councilId: id,
        input: {
          scheduledAt: scheduledAt.toISOString(),
          location: values.location as string | undefined,
          seqNumber: values.seqNumber as number | undefined,
          agendaSummary: values.agendaSummary as string | undefined,
        },
      });
      toast.success('جُدول الاجتماع');
      setMeetingOpen(false);
      navigate(`/institution/councils/${id}/meetings/${created.id}`);
    } catch (err) {
      return serverError(err, 'تعذَّر جدولة الاجتماع.');
    } finally {
      setBusy(false);
    }
  };

  const submitDoc = async (values: InstFormValues): Promise<string | void> => {
    if (!id) return;
    setBusy(true);
    try {
      await mutations.addDocument({
        councilId: id,
        input: {
          titleAr: values.titleAr as string,
          fileUrl: values.fileUrl as string | undefined,
          kind: values.kind as string | undefined,
        },
      });
      toast.success('أُضيف مرجع المستند');
      setDocOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر إضافة المستند.');
    } finally {
      setBusy(false);
    }
  };

  const endMembership = async (membershipId: string) => {
    setBusy(true);
    try {
      await mutations.endMember({ id: membershipId, reason: 'انتهاء العضوية' });
      toast.success('أُنهيت العضوية');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر إنهاء العضوية.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageFrame width="default">
      <PageHeader icon={UsersRound}
        title={council?.nameAr ?? 'تفاصيل المجلس'}
        eyebrow="المجالس واللجان"
        keepDescription description={council ? COUNCIL_TYPE_LABELS[council.type] : undefined}
        meta={council ? <StatusFlag value={council.status} labels={COUNCIL_STATUS_LABELS} /> : null}
        breadcrumbs={[{ label: 'المجالس واللجان', to: '/institution/councils' }]}
      />
      <InstStates isLoading={councilQuery.isLoading} error={councilQuery.error} isEmpty={!council}>
        {council && (
          <>
            <InstSection index="01" caption="LEGAL BASIS" title="النصاب والسند">
              <DetailList
                items={[
                  { label: 'السند القانوني', value: council.legalBasis ?? null },
                  { label: 'مرجع اللائحة', value: council.charterRef ?? null },
                  { label: 'تاريخ الإنشاء', value: council.establishedAt ? formatDate(council.establishedAt) : null },
                  { label: 'الرمز', value: council.code ? <bdi>{council.code}</bdi> : null },
                ]}
              />
            </InstSection>

            <InstSection
              index="02"
              caption="MEMBERSHIP"
              title="العضوية"
              description="الرئيس ونائبه وأمين المجلس والأعضاء والمراقبون. بمراجع قرارات التشكيل ومدد العضوية."
              actions={canManage ? (
                <button type="button" className="btn primary sm" onClick={() => setMemberOpen(true)}>
                  <Icon icon={Plus} size={16} /> إضافة عضو
                </button>
              ) : null}
            >
              <InstStates
                isLoading={councilQuery.isLoading}
                error={null}
                isEmpty={(council.memberships ?? []).length === 0}
              >
                <DetailList
                  items={council.memberships.map((m) => ({
                    label: `${COUNCIL_ROLE_LABELS[m.role]} — ${m.person?.fullNameAr ?? m.personId}`,
                    value: (
                      <span className="inst-actions">
                        <StatusFlag value={m.status} labels={MEMBERSHIP_STATUS_LABELS} />
                        <span className="inst-tree-kind ulara-break">من {formatDate(m.startDate)}</span>
                        {m.decisionRef && <span className="inst-tree-kind ulara-break">بقرار <bdi>{m.decisionRef}</bdi></span>}
                        {canManage && m.status === 'ACTIVE' && (
                          <button type="button" className="btn ghost sm" disabled={busy} onClick={() => endMembership(m.id)}>
                            إنهاء العضوية
                          </button>
                        )}
                      </span>
                    ),
                  }))}
                />
              </InstStates>
            </InstSection>

            <InstSection
              index="03"
              caption="MEETINGS"
              title="الاجتماعات"
              description="مواعيد الاجتماعات بتوقيت طرابلس."
              actions={canManage ? (
                <button type="button" className="btn primary sm" onClick={() => setMeetingOpen(true)}>
                  <Icon icon={Plus} size={16} /> جدولة اجتماع
                </button>
              ) : null}
            >
              {/* R359 — the meetings register rides the sheet-grammar
                  DataSheet (mono seq, flat status flags, clickable rows
                  with Enter/Space); the skeleton mirrors the resolved
                  table anatomy via the sheet's own loading register. */}
              <InstStates
                isLoading={false}
                error={meetingsQuery.error}
                isEmpty={!(meetingsQuery.isLoading || meetingsQuery.isPlaceholderData) && meetingRows.length === 0}
                onRetry={() => { void meetingsQuery.refetch({ cancelRefetch: false }); }}
                empty={(
                  <SheetEmpty
                    code="NO MEETINGS"
                    title="لا اجتماعات مجدولة بعد"
                    desc="جدول أول اجتماع للمجلس من زر «جدولة اجتماع»."
                  />
                )}
              >
                <DataSheet
                  caption="اجتماعات المجلس"
                  columns={[
                    {
                      key: 'seq', label: '#', mono: true,
                      render: (m) => (m.seqNumber != null ? formatInt(m.seqNumber) : '—'),
                    },
                    { key: 'date', label: 'التاريخ والوقت', render: (m) => <MeetingScheduleTime value={m.scheduledAt} /> },
                    { key: 'location', label: 'المكان', render: (m) => m.location ?? '—' },
                    { key: 'status', label: 'الحالة', render: (m) => <StatusFlag value={m.status} labels={MEETING_STATUS_LABELS} /> },
                  ]}
                  rows={meetingRows}
                  onRowClick={(m) => navigate(`/institution/councils/${id}/meetings/${m.id}`)}
                  loading={meetingsQuery.isLoading || meetingsQuery.isPlaceholderData}
                />
              </InstStates>
              {meetingMeta && meetingMeta.totalPages > 1 && (
                <TablePaginationFooter
                  page={meetingPage}
                  totalPages={meetingMeta.totalPages}
                  total={meetingMeta.total}
                  unit={MEETING_UNIT}
                  onPage={(page) => setMeetingWindow({ key: ledgerKey, page, previousMeta: meetingMeta })}
                />
              )}
            </InstSection>

            {/* R359 final · D-6 — the council documents seat: the real
                byte-upload flow (POST /governance/documents/upload →
                attach the storage key to the council) + the metadata
                reference dialog. The per-meeting registers (with the
                authorized PDF download verb) render on each meeting's
                page, where the aggregate serves them. */}
            <InstSection
              index="04"
              caption="DOCUMENTS"
              title="مستندات المجلس"
              description="ارفع ملف PDF (حتى 500 ميجابايت) فيرتبط بالمجلس مباشرة، أو أضف مرجعًا وصفيًا."
              actions={canManage ? (
                <button type="button" className="btn ghost sm" onClick={() => setDocOpen(true)}>إضافة مرجع</button>
              ) : null}
            >
              {canManage ? (
                <GovernanceUploadForm
                  onAttached={() => {
                    /* the council aggregate carries no documents list
                     * today (the register renders per meeting); the
                     * toast + the server's audit trail carry the fact. */
                  }}
                  attach={(upload, titleAr, kind) => {
                    if (!id) return Promise.reject(new Error('لا يوجد مجلس.'));
                    return instApi.addCouncilDocument(id, {
                      titleAr,
                      kind,
                      binaryObjectId: upload.key,
                    });
                  }}
                />
              ) : (
                <p className="inst-section-desc ulara-break">
                  رفع المستندات وتسجيل المراجع يتطلب قدرة «إدارة المجالس» — الجهة المانحة هي إدارة مؤسستك.
                </p>
              )}
            </InstSection>
          </>
        )}
      </InstStates>

      <InstFormDialog open={memberOpen} title="إضافة عضو" fields={memberFields} submitLabel="إضافة" busy={busy} onCancel={() => setMemberOpen(false)} onSubmit={submitMember} />
      <InstFormDialog open={meetingOpen} title="جدولة اجتماع" fields={meetingFields} submitLabel="جدولة" busy={busy} onCancel={() => setMeetingOpen(false)} onSubmit={submitMeeting} />
      <InstFormDialog open={docOpen} title="إضافة مرجع مستند" fields={docFields} submitLabel="إضافة" busy={busy} onCancel={() => setDocOpen(false)} onSubmit={submitDoc} />
    </PageFrame>
  );
}

/* ── meeting detail (/institution/councils/:id/meetings/:meetingId) ─ */

const ATTENDANCE_OPTIONS: Array<{ value: AttendanceStatus; label: string }> = [
  { value: 'PRESENT', label: ATTENDANCE_LABELS.PRESENT },
  { value: 'ABSENT', label: ATTENDANCE_LABELS.ABSENT },
  { value: 'EXCUSED', label: ATTENDANCE_LABELS.EXCUSED },
  { value: 'LATE', label: ATTENDANCE_LABELS.LATE },
];

export function InstitutionMeetingDetailPage() {
  const { id, meetingId } = useParams<{ id: string; meetingId: string }>();
  const caps = useMyCapabilities();
  const canManage = caps.data?.has('COUNCILS_MANAGE') ?? false;

  const meetingQuery = useMeeting(meetingId ?? null);
  const councilQuery = useCouncil(id ?? null);
  const peopleQuery = usePeople({ limit: 100, status: 'ACTIVE' });
  const mutations = useInstActions(['meetings'], meetingEndpoints());

  const [agendaOpen, setAgendaOpen] = useState(false);
  const [resolutionOpen, setResolutionOpen] = useState(false);
  const [minutesText, setMinutesText] = useState('');
  const [minutesEditing, setMinutesEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const scope = useInstitutionScope();
  const meeting = meetingQuery.data;
  const council = councilQuery.data;
  const peopleOptions = (peopleQuery.data?.data ?? []).map((p) => ({ value: p.id, label: p.fullNameAr }));

  const agendaFields: InstField[] = [
    { kind: 'number', name: 'orderNo', label: 'الترتيب', required: true, min: 1 },
    { kind: 'text', name: 'titleAr', label: 'عنوان البند', required: true, maxLength: 200 },
    { kind: 'textarea', name: 'description', label: 'التفصيل', rows: 2, maxLength: 600 },
  ];

  const resolutionFields: InstField[] = [
    {
      kind: 'select', name: 'kind', label: 'النوع', required: true,
      options: Object.entries(RESOLUTION_KIND_LABELS).map(([value, label]) => ({ value, label })),
    },
    { kind: 'textarea', name: 'textAr', label: 'نص القرار/التوصية', required: true, rows: 3, maxLength: 1000 },
    { kind: 'text', name: 'number', label: 'الرقم', maxLength: 40 },
    { kind: 'date', name: 'dueDate', label: 'تاريخ الاستحقاق (لإجراءات المتابعة)' },
    { kind: 'select', name: 'ownerPersonId', label: 'المسؤول عن التنفيذ', options: peopleOptions },
  ];

  const submitAgenda = async (values: InstFormValues): Promise<string | void> => {
    if (!meetingId) return;
    setBusy(true);
    try {
      await mutations.addAgendaItem({
        meetingId,
        input: {
          orderNo: Number(values.orderNo),
          titleAr: values.titleAr as string,
          description: values.description as string | undefined,
        },
      });
      toast.success('أُضيف بند جدول الأعمال');
      setAgendaOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر إضافة البند.');
    } finally {
      setBusy(false);
    }
  };

  const submitResolution = async (values: InstFormValues): Promise<string | void> => {
    if (!meetingId) return;
    setBusy(true);
    try {
      await mutations.addResolution({
        meetingId,
        input: {
          kind: String(values.kind),
          textAr: values.textAr as string,
          number: values.number as string | undefined,
          dueDate: values.dueDate as string | undefined,
          ownerPersonId: values.ownerPersonId as string | undefined,
        },
      });
      toast.success('سُجِّل القرار مسودة');
      setResolutionOpen(false);
    } catch (err) {
      return serverError(err, 'تعذَّر تسجيل القرار.');
    } finally {
      setBusy(false);
    }
  };

  const markHeld = async () => {
    if (!meetingId) return;
    setBusy(true);
    try {
      await mutations.update({ id: meetingId, input: { status: 'HELD' } });
      toast.success('سُجِّل انعقاد الاجتماع');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر تسجيل الانعقاد.'));
    } finally {
      setBusy(false);
    }
  };

  const saveAttendance = async (records: Parameters<typeof instApi.saveAttendance>[1]) => {
    if (!meetingId) return false;
    setBusy(true);
    try {
      await mutations.saveAttendance({ meetingId, records });
      toast.success('حُفظ الحضور');
      return true;
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر حفظ الحضور.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveMinutes = async () => {
    if (!meetingId) return;
    setBusy(true);
    try {
      await mutations.saveMinutes({ meetingId, contentAr: minutesText });
      toast.success('حُفظت مسودة المحضر');
      setMinutesEditing(false);
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر حفظ المحضر.'));
    } finally {
      setBusy(false);
    }
  };

  const approveMinutes = async () => {
    if (!meetingId || !council) return;
    // The approver must be a council member — the honest default is
    // the secretary; the server validates the person belongs.
    const secretary = council.memberships.find((m) => m.role === 'SECRETARY' && m.status === 'ACTIVE');
    if (!secretary) { toast.warning('لا يوجد أمين مجلس نشط لاعتماد المحضر.'); return; }
    setBusy(true);
    try {
      await mutations.approveMinutes({ meetingId, approvedByPersonId: secretary.personId });
      toast.success('اعتُمد المحضر');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر اعتماد المحضر.'));
    } finally {
      setBusy(false);
    }
  };

  const signMinutes = async () => {
    if (!meetingId || !council) return;
    const chair = council.memberships.find((m) => m.role === 'CHAIR' && m.status === 'ACTIVE');
    if (!chair) { toast.warning('لا يوجد رئيس نشط للتوقيع.'); return; }
    setBusy(true);
    try {
      await mutations.signMinutes({ meetingId, signedByPersonId: chair.personId });
      toast.success('وُقِّع المحضر');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر التوقيع.'));
    } finally {
      setBusy(false);
    }
  };

  const advanceResolution = async (resolutionId: string, status: string) => {
    setBusy(true);
    try {
      await mutations.updateResolution({
        id: resolutionId,
        input: {
          status,
          approvedAt: status === 'APPROVED' ? new Date().toISOString() : undefined,
          completedAt: status === 'IMPLEMENTED' ? new Date().toISOString() : undefined,
        },
      });
      toast.success('حُدِّثت حالة القرار');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر تحديث القرار.'));
    } finally {
      setBusy(false);
    }
  };

  const setAgendaStatus = async (itemId: string, status: string) => {
    setBusy(true);
    try {
      await mutations.updateAgendaItem({ itemId, input: { status } });
      toast.success('حُدِّث بند جدول الأعمال');
    } catch (err) {
      toast.error(serverError(err, 'تعذَّر التحديث.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageFrame width="default">
      <PageHeader icon={UsersRound}
        title={`اجتماع ${council?.nameAr ?? 'المجلس'}${meeting?.meeting.seqNumber ? ` — رقم ${formatInt(meeting.meeting.seqNumber)}` : ''}`}
        eyebrow="المجالس واللجان"
        keepDescription description={meeting ? (
          <><MeetingScheduleTime value={meeting.meeting.scheduledAt} /> بتوقيت طرابلس{meeting.meeting.location ? ` · ${meeting.meeting.location}` : ''}</>
        ) : undefined}
        meta={meeting ? <StatusFlag value={meeting.meeting.status} labels={MEETING_STATUS_LABELS} /> : null}
        breadcrumbs={[
          { label: 'المجالس واللجان', to: '/institution/councils' },
          { label: council?.nameAr ?? 'المجلس', to: `/institution/councils/${id}` },
        ]}
      />
      <InstStates isLoading={meetingQuery.isLoading} error={meetingQuery.error} isEmpty={!meeting}>
        {meeting && (
          <>
            {/* 1 · التحضير */}
            <InstSection
              index="01"
              caption="AGENDA"
              title="التحضير. جدول الأعمال"
              description="بنود جدول الأعمال وحالاتها قبل الانعقاد."
              actions={canManage && (
                <span className="inst-actions">
                  {meeting.meeting.status === 'SCHEDULED' && (
                    <button type="button" className="btn primary sm" disabled={busy} onClick={markHeld}>
                      تسجيل الانعقاد
                    </button>
                  )}
                  <button type="button" className="btn ghost sm" onClick={() => setAgendaOpen(true)}>
                    <Icon icon={Plus} size={16} /> بند جديد
                  </button>
                </span>
              )}
            >
              {meeting.agendaItems.length === 0 ? (
                <div className="inst-state">
                  <SheetEmpty
                    code="NO AGENDA"
                    title="جدول الأعمال فارغ"
                    desc="أضف البنود قبل الانعقاد. الترتيب والعنوان والتفصيل."
                  />
                </div>
              ) : (
                <DetailList
                  items={meeting.agendaItems.map((a) => ({
                    label: `${a.orderNo}. ${a.titleAr}`,
                    value: (
                      <span className="inst-actions">
                        <StatusFlag value={a.status} labels={AGENDA_STATUS_LABELS} />
                        {canManage && (
                          <span className="inst-actions">
                            {a.status === 'OPEN' && (
                              <>
                                <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setAgendaStatus(a.id, 'DISCUSSED')}>نوقش</button>
                                <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setAgendaStatus(a.id, 'DEFERRED')}>تأجيل</button>
                              </>
                            )}
                            {(a.status === 'DISCUSSED' || a.status === 'DEFERRED') && (
                              <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setAgendaStatus(a.id, 'CLOSED')}>إغلاق</button>
                            )}
                          </span>
                        )}
                      </span>
                    ),
                  }))}
                />
              )}
            </InstSection>

            {/* 2 · الانعقاد — الحضور */}
            <InstSection
              index="02"
              caption="ATTENDANCE"
              title="الحضور"
              description="سجل الحضور الدقيق: حاضر، غائب، بعذر، متأخر. لكل مشارك صنفه: عضو (يُتحقق من عضويته) أو ضيف (مشارك خارجي موثّق). يُحفظ دفعة واحدة (upsert)."
            >
              {meeting.attendance.length > 0 && (
                <DetailList
                  items={meeting.attendance.map((r) => ({
                    label: (
                      <span className="inst-actions">
                        <bdi>{r.person?.fullNameAr ?? r.personId}</bdi>
                        {r.attendeeKind === 'GUEST' && <StatusFlag value="GUEST" labels={{ GUEST: 'ضيف' }} />}
                      </span>
                    ),
                    value: <StatusFlag value={r.status} labels={ATTENDANCE_LABELS} />,
                  }))}
                />
              )}
              {meeting.attendance.length === 0 && meeting.meeting.status !== 'SCHEDULED' && (
                <SheetEmpty
                  code="NO ATTENDANCE"
                  title="لا حضور مسجّل بعد"
                  desc="لم يُثبَّت حضور هذا الاجتماع بعد."
                />
              )}
              {canManage && meeting.meeting.status === 'HELD' && (
                <MeetingAttendanceEditor
                  key={`${scope}:${meeting.meeting.id}`}
                  attendance={meeting.attendance}
                  busy={busy}
                  onSave={saveAttendance}
                />
              )}
              {meeting.meeting.status === 'SCHEDULED' && (
                <p className="inst-cap-note ulara-break">سجل الانعقاد أولًا لتفعيل تحرير الحضور (قاعدة الخادم).</p>
              )}
            </InstSection>

            {/* 3 · القرارات */}
            <InstSection
              index="03"
              caption="RESOLUTIONS"
              title="القرارات والتوصيات"
              description="قرارات المجلس وتوصياته وإجراءات المتابعة. بحالاتها (مسودة ← معتمد ← منفَّذ)."
              actions={canManage && (
                <button type="button" className="btn ghost sm" onClick={() => setResolutionOpen(true)}>
                  <Icon icon={Plus} size={16} /> قرار جديد
                </button>
              )}
            >
              {meeting.resolutions.length === 0 ? (
                <div className="inst-state">
                  <SheetEmpty
                    code="NO RESOLUTIONS"
                    title="لا قرارات مسجلة لهذا الاجتماع"
                    desc="سجّل قرارات المجلس وتوصياته وإجراءات المتابعة من زر «قرار جديد»."
                  />
                </div>
              ) : (
                meeting.resolutions.map((r) => (
                  <div key={r.id} className="inst-detail ulara-break">
                    <div className="inst-detail-row">
                      <dt>
                        {RESOLUTION_KIND_LABELS[r.kind]}{r.number ? ` — ${r.number}` : ''}
                      </dt>
                      <dd>
                        <div className="inst-actions" style={{ justifyContent: 'space-between', inlineSize: '100%' }}>
                          <StatusFlag value={r.status} labels={RESOLUTION_STATUS_LABELS} />
                          {canManage && r.status === 'DRAFT' && (
                            <>
                              <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceResolution(r.id, 'APPROVED')}>اعتماد</button>
                              <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceResolution(r.id, 'REJECTED')}>رفض</button>
                            </>
                          )}
                          {canManage && r.status === 'APPROVED' && (
                            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => advanceResolution(r.id, 'IMPLEMENTED')}>تنفيذ</button>
                          )}
                        </div>
                        <p className="inst-minutes-body ulara-break" style={{ marginBlockStart: 'var(--sp-2)' }}>{r.textAr}</p>
                        {r.dueDate && <p className="inst-tree-kind ulara-break">استحقاق: {formatDate(r.dueDate)}</p>}
                      </dd>
                    </div>
                  </div>
                ))
              )}
            </InstSection>

            {/* 4 · المحضر */}
            <InstSection
              index="04"
              caption="MINUTES"
              title="المحضر"
              description="المسودة تُحفظ بعد الانعقاد؛ الاعتماد ثم التوقيع خطوتان منفصلتان بتاريخيهما."
            >
              {!meeting.minutes && (
                <p className="inst-cap-note ulara-break">
                  لا محضر بعد. {canManage ? 'اكتب المسودة بعد تسجيل الانعقاد.' : 'سيدوّن أمين المجلس المحضر.'}
                </p>
              )}
              {meeting.minutes && !minutesEditing && (
                <>
                  <div className="inst-actions">
                    <StatusFlag value={meeting.minutes.status} labels={MINUTES_STATUS_LABELS} />
                    {meeting.minutes.approvedAt && <span className="inst-tree-kind ulara-break">اعتُمد {formatDate(meeting.minutes.approvedAt)}</span>}
                    {meeting.minutes.signedAt && <span className="inst-tree-kind ulara-break">وُقِّع {formatDate(meeting.minutes.signedAt)}</span>}
                  </div>
                  <p className="inst-minutes-body ulara-break">{meeting.minutes.contentAr}</p>
                </>
              )}
              {canManage && meeting.minutes?.status === 'DRAFT' && !minutesEditing && (
                <button type="button" className="btn ghost sm" onClick={() => { setMinutesText(meeting.minutes?.contentAr ?? ''); setMinutesEditing(true); }}>
                  تحرير المسودة
                </button>
              )}
              {canManage && !meeting.minutes && meeting.meeting.status === 'HELD' && !minutesEditing && (
                <button type="button" className="btn ghost sm" onClick={() => { setMinutesText(''); setMinutesEditing(true); }}>
                  كتابة مسودة المحضر
                </button>
              )}
              {minutesEditing && (
                <>
                  <label htmlFor="inst-minutes-edit" className="inst-section-title ulara-break">نص المحضر</label>
                  <textarea
                    id="inst-minutes-edit"
                    className="inst-minutes ulara-break"
                    value={minutesText}
                    onChange={(e) => setMinutesText(e.target.value)}
                    rows={8}
                    maxLength={8000}
                  />
                  <div className="inst-actions">
                    <button type="button" className="btn ghost sm" onClick={() => setMinutesEditing(false)}>إلغاء</button>
                    <button type="button" className="btn primary sm" disabled={busy} onClick={saveMinutes}>حفظ المسودة</button>
                  </div>
                </>
              )}
              {canManage && meeting.minutes?.status === 'DRAFT' && !minutesEditing && (
                <button type="button" className="btn primary sm" disabled={busy} onClick={approveMinutes}>
                  اعتماد المحضر (بصفة أمين المجلس)
                </button>
              )}
              {canManage && meeting.minutes?.status === 'APPROVED' && (
                <button type="button" className="btn primary sm" disabled={busy} onClick={signMinutes}>
                  توقيع المحضر (بصفة الرئيس)
                </button>
              )}
            </InstSection>

            {/* 5 · مستندات الاجتماع — R359 final · D-6: the register the
                meeting aggregate serves, with the authorized PDF
                download verb + the meeting-linked byte-upload flow. */}
            <InstSection
              index="05"
              caption="DOCUMENTS"
              title="مستندات الاجتماع"
              description="الملفات والمراجع المرتبطة بهذا الاجتماع. التنزيل يجري عبر قناة الخدمة المصرّح بها (نطاق مؤسستك)."
            >
              <GovernanceDocuments
                documents={meeting.documents ?? []}
                emptyNote={canManage
                  ? 'لا مستندات مرتبطة بهذا الاجتماع بعد. ارفع ملف PDF أو أضف مرجعًا أدناه.'
                  : 'لا مستندات مرتبطة بهذا الاجتماع بعد.'}
              />
              {canManage && (
                <GovernanceUploadForm
                  onAttached={() => void meetingQuery.refetch()}
                  attach={(upload, titleAr, kind) => {
                    if (!id) return Promise.reject(new Error('لا يوجد مجلس.'));
                    return instApi.addCouncilDocument(id, {
                      titleAr,
                      kind,
                      meetingId: meeting.meeting.id,
                      binaryObjectId: upload.key,
                    });
                  }}
                />
              )}
            </InstSection>
          </>
        )}
      </InstStates>

      <InstFormDialog open={agendaOpen} title="بند جديد في جدول الأعمال" fields={agendaFields} submitLabel="إضافة البند" busy={busy} onCancel={() => setAgendaOpen(false)} onSubmit={submitAgenda} />
      <InstFormDialog open={resolutionOpen} title="قرار/توصية جديدة" fields={resolutionFields} submitLabel="تسجيل" busy={busy} onCancel={() => setResolutionOpen(false)} onSubmit={submitResolution} />
    </PageFrame>
  );
}

// The attendance API rejects a bulk save above this limit.
const MAX_ATTENDANCE_BATCH = 200;
const ATTENDEE_UNIT: [string, string, string, string] = ['شخص واحد', 'شخصان', 'أشخاص', 'شخصًا'];

function MeetingAttendanceEditor({ attendance, busy, onSave }: {
  attendance: MeetingDetail['attendance'];
  busy: boolean;
  onSave: (records: Parameters<typeof instApi.saveAttendance>[1]) => Promise<boolean>;
}) {
  const [search, setSearch] = useState('');
  const [{ q, page, previousMeta }, setResults] = useState<{ q: string; page: number; previousMeta?: { total: number; totalPages: number } }>({ q: '', page: 1 });
  const peopleQuery = useAttendancePeople({ q: q || undefined, page, limit: 25, status: 'ACTIVE' });
  const people = peopleQuery.data?.data ?? [];
  const meta = (peopleQuery.isPlaceholderData ? undefined : peopleQuery.data?.meta) ?? previousMeta;
  // The draft belongs to this meeting/institution, not to the current result page.
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [attendeeKindDraft, setAttendeeKindDraft] = useState<Record<string, 'MEMBER' | 'GUEST'>>({});
  const batchFull = Object.keys(attendanceDraft).length >= MAX_ATTENDANCE_BATCH;
  const attendeeKindFor = (personId: string) => attendeeKindDraft[personId]
    ?? attendance.find((record) => record.personId === personId)?.attendeeKind
    ?? 'MEMBER';

  const save = async () => {
    const records = Object.entries(attendanceDraft).map(([personId, status]) => ({ personId, status, attendeeKind: attendeeKindFor(personId) }));
    if (records.length === 0) { toast.warning('لم تحدد أي حالة حضور بعد.'); return; }
    if (await onSave(records)) {
      setAttendanceDraft({});
      setAttendeeKindDraft({});
    }
  };

  return (
    <>
      <p className="inst-section-desc ulara-break">تحديد الحضور الجديد/التعديل:</p>
      <form className="inst-filters" role="search" aria-label="البحث عن مشارك في الحضور" onSubmit={(event) => {
        event.preventDefault();
        const next = search.trim();
        if (next !== q || page !== 1) setResults({ q: next, page: 1 });
      }}>
        <div className="inst-search">
          <Icon icon={Search} size={16} />
          <input type="search" aria-label="البحث عن مشارك في الحضور" placeholder="ابحث بالاسم أو الرقم الوظيفي…" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <button type="submit" className="btn ghost sm">بحث</button>
      </form>
      <InstStates
        isLoading={peopleQuery.isLoading || peopleQuery.isPlaceholderData}
        error={peopleQuery.error}
        isEmpty={people.length === 0}
        empty={<SheetEmpty code="NO PEOPLE" title="لا أشخاص في هذه النتائج" />}
        onRetry={() => { void peopleQuery.refetch(); }}
      >
        {people.map((p) => (
          <div key={p.id} className="inst-attend-row">
            <span className="inst-attend-name ulara-break">{p.fullNameAr}</span>
            <span className="inst-attend-opts" role="group" aria-label={`صنف المشاركة: ${p.fullNameAr}`}>
              {(['MEMBER', 'GUEST'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={busy}
                  className="inst-attend-opt"
                  aria-pressed={attendeeKindFor(p.id) === k}
                  onClick={() => setAttendeeKindDraft((prev) => ({ ...prev, [p.id]: k }))}
                  title={k === 'MEMBER' ? 'عضو. يُتحقق من عضوية نشطة في المجلس' : 'ضيف. مشارك خارجي موثّق من المؤسسة'}
                >
                  {k === 'MEMBER' ? 'عضو' : 'ضيف'}
                </button>
              ))}
            </span>
            <span className="inst-attend-opts" role="group" aria-label={`حضور ${p.fullNameAr}`}>
              {ATTENDANCE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  disabled={busy || (batchFull && attendanceDraft[p.id] === undefined)}
                  className="inst-attend-opt"
                  aria-pressed={attendanceDraft[p.id] === o.value}
                  onClick={() => setAttendanceDraft((prev) => (
                    prev[p.id] === undefined && Object.keys(prev).length >= MAX_ATTENDANCE_BATCH
                      ? prev
                      : { ...prev, [p.id]: o.value }
                  ))}
                >
                  {o.label}
                </button>
              ))}
            </span>
          </div>
        ))}
      </InstStates>
      {meta && meta.totalPages > 1 && (
        <TablePaginationFooter
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          unit={ATTENDEE_UNIT}
          onPage={(next) => setResults({ q, page: next, previousMeta: meta })}
        />
      )}
      {batchFull && (
        <p role="status" className="inst-section-desc ulara-break">
          بلغت الحد الأقصى ({MAX_ATTENDANCE_BATCH}) لهذه الدفعة. احفظ الحضور قبل تحديد حالات إضافية.
        </p>
      )}
      <button type="button" className="btn primary sm" disabled={busy} onClick={save}>
        حفظ الحضور
      </button>
    </>
  );
}
