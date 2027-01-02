import { useState } from 'react';
import { useTenantWords } from '../../hooks/useTenantWords';
import { AlertTriangle, X } from 'lucide-react';
import { apiErrorMessage, useCourseRuns, useUpdateRun, type AdminCourse, type CourseRun } from '../../hooks/useResources';
import { RUN_STATUS_LABEL, capacityError, runChanges, runDraftError, runEditDraft, type RunStatusValue, type RunVisibilityValue } from '../../lib/offering-run';
import { toast } from '../../lib/toast';
import { Icon } from '../Icon';
import { Modal } from '../overlays/Modal';
import { AlertRow, FormField } from '../primitives';
import { AddPerson } from './AddPerson';
import { RunApplications } from './RunApplications';
import { RunCompletion } from './RunCompletion';
import { RunFields } from './RunFields';
import { RunSessions } from './RunSessions';

/** A provider's runs of one course: see them, and edit one at a time. */
type RunsCourse = Pick<AdminCourse, 'id' | 'name'>;

export function CourseRunsModal({ course, onClose }: { course: RunsCourse | null; onClose: () => void }) {
  const words = useTenantWords({ passive: true });
  return (
    <Modal open={course !== null} onClose={onClose} ariaLabel={words.provider ? 'دفعات الدورة' : 'دفعات المقرّر'}>
      {course && <Runs key={course.id} course={course} onClose={onClose} />}
    </Modal>
  );
}

function Runs({ course, onClose }: { course: RunsCourse; onClose: () => void }) {
  const runs = useCourseRuns(course.id);
  const [editing, setEditing] = useState<CourseRun | null>(null);
  const [timetable, setTimetable] = useState<CourseRun | null>(null);
  const [completing, setCompleting] = useState<CourseRun | null>(null);
  const [reviewing, setReviewing] = useState<CourseRun | null>(null);
  // `run: null` adds a trainer; a run adds a trainee to it.
  const [adding, setAdding] = useState<{ run: CourseRun | null } | null>(null);
  return (
    <>
      <div className="modal-header">
        <h3 className="modal-title">دفعات «{course.name}»</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
          <Icon icon={X} size={18} />
        </button>
      </div>
      <div className="modal-body" style={{ maxWidth: 480 }}>
        {editing ? (
          <RunEditor key={editing.id} run={editing} onDone={() => setEditing(null)} />
        ) : timetable ? (
          <RunSessions key={timetable.id} run={timetable} onDone={() => setTimetable(null)} />
        ) : adding ? (
          <AddPerson run={adding.run} onDone={() => setAdding(null)} />
        ) : reviewing ? (
          <RunApplications key={reviewing.id} run={reviewing} onDone={() => setReviewing(null)} />
        ) : completing ? (
          <RunCompletion key={completing.id} run={completing} onDone={() => setCompleting(null)} />
        ) : runs.isPending ? (
          <p className="text-sm text-muted">جارٍ تحميل الدفعات…</p>
        ) : runs.isError ? (
          <AlertRow
            color="red"
            icon={AlertTriangle}
            title="تعذّر تحميل الدفعات"
            description={apiErrorMessage(runs.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')}
            actions={<button type="button" className="btn ghost sm" onClick={() => runs.refetch()}>إعادة المحاولة</button>}
          />
        ) : runs.data.length === 0 ? (
          <p className="text-sm text-muted">لا توجد دفعات بعد.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            {runs.data.map((run) => (
              <li key={run.id} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                <span className="ulara-break" style={{ flex: '1 1 14rem' }}>
                  <strong>{run.term}</strong>
                  <span className="text-sm text-muted" style={{ display: 'block' }}>
                    {[run.runStatus ? RUN_STATUS_LABEL[run.runStatus] : null, run.teacher, `${run.enrolled} من ${run.capacity}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <span className="flex" style={{ gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                  <button type="button" className="btn ghost sm" onClick={() => setAdding({ run })} aria-label={`إضافة متدرّب إلى دفعة ${run.term}`}>
                    متدرّب +
                  </button>
                  <button
                    type="button"
                    className={run.applications ? 'btn primary sm' : 'btn ghost sm'}
                    onClick={() => setReviewing(run)}
                    aria-label={`طلبات التسجيل في دفعة ${run.term}${run.applications ? `، ${run.applications} تنتظر` : ''}`}
                  >
                    الطلبات{run.applications ? ` (${run.applications})` : ''}
                  </button>
                  <button type="button" className="btn ghost sm" onClick={() => setCompleting(run)} aria-label={`شهادات دفعة ${run.term}`}>
                    الشهادات
                  </button>
                  <button type="button" className="btn ghost sm" onClick={() => setTimetable(run)} aria-label={`جلسات دفعة ${run.term}`}>
                    الجلسات
                  </button>
                  <button type="button" className="btn ghost sm" onClick={() => setEditing(run)} aria-label={`تعديل دفعة ${run.term}`}>
                    تعديل
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!editing && !timetable && !completing && !reviewing && !adding && (
          <button type="button" className="btn ghost sm" onClick={() => setAdding({ run: null })} style={{ marginBlockStart: 'var(--sp-4)' }}>
            مدرّب جديد
          </button>
        )}
      </div>
    </>
  );
}

function RunEditor({ run, onDone }: { run: CourseRun; onDone: () => void }) {
  const [before] = useState(() => runEditDraft(run));
  const [draft, setDraft] = useState(before);
  const update = useUpdateRun(run.id);
  const changes = runChanges(before, draft);
  const seats = draft.capacity === before.capacity ? null : capacityError(draft.capacity);
  const save = () =>
    update.mutate(changes, {
      onSuccess: () => {
        toast.success(`حُفظت دفعة «${run.term}».`, { title: 'تمّ الحفظ' });
        onDone();
      },
    });
  return (
    <>
      <p className="text-sm ulara-break" style={{ marginBlockEnd: 'var(--sp-3)' }}>دفعة «{run.term}»</p>
      <FormField
        label="الحالة"
        id="run-status"
        hint="المسودة والمغلقة والملغاة لا تقبل تسجيلًا جديدًا. المسجّلون يبقون ولا يُشعَرون تلقائيًا. الإلغاء يلغي الجلسات القادمة"
      >
        <select
          className="input"
          value={draft.status}
          onChange={(event) => setDraft({ ...draft, status: event.target.value as RunStatusValue | '' })}
        >
          {!before.status && <option value="">بلا حالة</option>}
          {Object.entries(RUN_STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </FormField>
      <FormField
        label="طلب التسجيل من المتعلّمين"
        id="run-visibility"
        hint="المتعلّم يطلب وأنت تقبل أو ترفض. لا يصل طلب إلا والدفعة «مفتوحة»"
      >
        <select
          className="input"
          value={draft.visibility}
          onChange={(event) => setDraft({ ...draft, visibility: event.target.value as RunVisibilityValue })}
        >
          <option value="PRIVATE">مغلق: أضيف المتدرّبين بنفسي</option>
          <option value="PUBLIC">متاح: تظهر الدفعة لمتعلّمي المؤسسة</option>
          {before.visibility === 'UNLISTED' && <option value="UNLISTED">غير معلنة</option>}
        </select>
      </FormField>
      <FormField label="السعة" id="run-capacity">
        <input
          className="input"
          type="number"
          min={1}
          max={10000}
          step={1}
          inputMode="numeric"
          value={draft.capacity}
          onChange={(event) => setDraft({ ...draft, capacity: event.target.value })}
        />
      </FormField>
      {seats && <AlertRow color="red" icon={AlertTriangle} title={seats} />}
      <RunFields prefix="run" value={draft} onChange={setDraft} />
      {update.isError && (
        <AlertRow
          color="red"
          icon={AlertTriangle}
          title="تعذّر حفظ الدفعة"
          description={apiErrorMessage(update.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')}
        />
      )}
      <div className="flex" style={{ gap: 'var(--sp-2)', marginBlockStart: 'var(--sp-3)' }}>
        <button
          type="button"
          className="btn primary"
          onClick={save}
          disabled={Object.keys(changes).length === 0 || runDraftError(draft) !== null || seats !== null || update.isPending}
        >
          {update.isPending ? 'جارٍ الحفظ…' : 'حفظ الدفعة'}
        </button>
        <button type="button" className="btn ghost" onClick={onDone}>رجوع</button>
      </div>
    </>
  );
}
