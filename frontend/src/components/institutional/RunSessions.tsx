import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import {
  apiErrorMessage,
  useAdminTeachers,
  useCancelSession,
  useCreateSession,
  useRunSessions,
  type CourseRun,
  type RunSession,
} from '../../hooks/useResources';
import { listFacilities } from '../../lib/institutional/api';
import { useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';
import { toast } from '../../lib/toast';
import { AlertRow, FormField } from '../primitives';
import { SessionRoll } from './SessionRoll';

const day = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const clock = new Intl.DateTimeFormat('ar-LY-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

const sessionName = (session: RunSession) =>
  `${day.format(new Date(session.startsAt))} ${clock.format(new Date(session.startsAt))}`;

const EMPTY = { date: '', from: '', to: '', trainerId: '', facilityId: '', room: '', link: '', topic: '' };

/** The dated sessions of one run: list, add, cancel. */
export function RunSessions({ run, onDone }: { run: CourseRun; onDone: () => void }) {
  const sessions = useRunSessions(run.id);
  const teachers = useAdminTeachers(true);
  const inst = useInstitutionScope();
  // Venues are optional: without facility access the form still works.
  const venues = useQuery({
    queryKey: withInstitutionScope(['admin', 'courses', 'venues'], inst),
    queryFn: () => listFacilities({ status: 'ACTIVE', limit: 100 }),
  });
  const venueRows = venues.data?.data ?? [];
  const create = useCreateSession(run.id);
  const cancel = useCancelSession(run.id);
  const [draft, setDraft] = useState(EMPTY);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [rolling, setRolling] = useState<RunSession | null>(null);
  const set = (patch: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...patch }));

  const error = draft.from && draft.to && draft.to <= draft.from ? 'وقت النهاية يجب أن يكون بعد وقت البداية' : null;
  const ready = draft.date && draft.from && draft.to && !error;
  const add = () =>
    create.mutate(
      {
        startsAt: new Date(`${draft.date}T${draft.from}`).toISOString(),
        endsAt: new Date(`${draft.date}T${draft.to}`).toISOString(),
        ...(draft.trainerId ? { trainerId: draft.trainerId } : {}),
        ...(draft.facilityId ? { facilityId: draft.facilityId } : {}),
        ...(draft.room.trim() ? { room: draft.room.trim() } : {}),
        ...(draft.link.trim() ? { link: draft.link.trim() } : {}),
        ...(draft.topic.trim() ? { topic: draft.topic.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success('أُضيفت الجلسة.', { title: 'تمّ الحفظ' });
          // Keep the trainer and place: the next session usually shares them.
          set({ date: '', topic: '' });
        },
      },
    );

  if (rolling) {
    return (
      <SessionRoll
        offeringId={run.id}
        session={rolling}
        title={day.format(new Date(rolling.startsAt))}
        onDone={() => setRolling(null)}
      />
    );
  }

  return (
    <>
      <div className="flex items-center justify-between" style={{ marginBlockEnd: 'var(--sp-3)' }}>
        <p className="text-sm ulara-break">جلسات «{run.term}»</p>
        <button type="button" className="btn ghost sm" onClick={onDone}>رجوع</button>
      </div>
      {sessions.isPending ? (
        <p className="text-sm text-muted">جارٍ تحميل الجلسات…</p>
      ) : sessions.isError ? (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّر تحميل الجلسات" description={apiErrorMessage(sessions.error, 'لم يستجب الخادم للطلب.')} />
      ) : sessions.data.length === 0 ? (
        <p className="text-sm text-muted">لا توجد جلسات بعد.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
          {sessions.data.map((session) => (
            <li key={session.id} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
              <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
                <strong>{day.format(new Date(session.startsAt))}</strong>
                <span className="text-sm text-muted" style={{ display: 'block' }}>
                  {[
                    `${clock.format(new Date(session.startsAt))} إلى ${clock.format(new Date(session.endsAt))}`,
                    `${session.trainer.firstName} ${session.trainer.lastName}`,
                    session.facility?.nameAr ?? session.room,
                    session.topic,
                  ].filter(Boolean).join(' · ')}
                </span>
              </span>
              {session.cancelledAt ? (
                <span className="text-sm text-muted">ملغاة</span>
              ) : (
                <span className="flex" style={{ gap: 'var(--sp-2)', flexShrink: 0 }}>
                  {new Date(session.startsAt).getTime() - 30 * 60 * 1000 <= Date.now() && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => setRolling(session)}
                      aria-label={`حضور جلسة ${sessionName(session)}`}
                    >
                      الحضور
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={cancel.isPending}
                    aria-label={`${confirming === session.id ? 'تأكيد الإلغاء' : 'إلغاء الجلسة'} ${sessionName(session)}`}
                    onClick={(event) => {
                      // The second half of a double-click is not a confirmation.
                      if (event.detail > 1) return;
                      if (confirming === session.id) cancel.mutate(session.id, { onSettled: () => setConfirming(null) });
                      else setConfirming(session.id);
                    }}
                  >
                    {confirming === session.id ? 'تأكيد الإلغاء' : 'إلغاء الجلسة'}
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {cancel.isError && (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّر إلغاء الجلسة" description={apiErrorMessage(cancel.error, 'لم يستجب الخادم للطلب.')} />
      )}

      <h4 style={{ marginBlock: 'var(--sp-4) var(--sp-2)' }}>جلسة جديدة</h4>
      <FormField label="التاريخ" id="session-date">
        <input className="input" type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
      </FormField>
      <FormField label="من" id="session-from">
        <input className="input" type="time" value={draft.from} onChange={(e) => set({ from: e.target.value })} />
      </FormField>
      <FormField label="إلى" id="session-to">
        <input className="input" type="time" value={draft.to} onChange={(e) => set({ to: e.target.value })} />
      </FormField>
      {error && <AlertRow color="red" icon={AlertTriangle} title={error} />}
      <FormField label="المدرّب" id="session-trainer">
        <select className="input" value={draft.trainerId} onChange={(e) => set({ trainerId: e.target.value })}>
          <option value="">مدرّب الدفعة</option>
          {teachers.data?.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
          ))}
        </select>
      </FormField>
      {venueRows.length > 0 && (
        <FormField label="المنشأة (اختياري)" id="session-venue">
          <select className="input" value={draft.facilityId} onChange={(e) => set({ facilityId: e.target.value })}>
            <option value="">بلا منشأة</option>
            {venueRows.map((venue) => (
              <option key={venue.id} value={venue.id}>{venue.nameAr}</option>
            ))}
          </select>
        </FormField>
      )}
      <FormField label="القاعة (اختياري)" id="session-room">
        <input className="input" value={draft.room} maxLength={200} onChange={(e) => set({ room: e.target.value })} />
      </FormField>
      <FormField label="رابط اللقاء (اختياري)" id="session-link" hint="رابط آمن (https) فقط">
        <input className="input" type="url" dir="ltr" value={draft.link} maxLength={500} onChange={(e) => set({ link: e.target.value })} />
      </FormField>
      <FormField label="الموضوع (اختياري)" id="session-topic">
        <input className="input" value={draft.topic} maxLength={200} onChange={(e) => set({ topic: e.target.value })} />
      </FormField>
      {create.isError && (
        <AlertRow color="red" icon={AlertTriangle} title="تعذّرت إضافة الجلسة" description={apiErrorMessage(create.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')} />
      )}
      <button type="button" className="btn primary" disabled={!ready || create.isPending} onClick={add} style={{ marginBlockStart: 'var(--sp-3)' }}>
        {create.isPending ? 'جارٍ الإضافة…' : 'إضافة الجلسة'}
      </button>
    </>
  );
}
