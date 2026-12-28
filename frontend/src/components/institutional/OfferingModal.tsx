import { AlertTriangle, X } from 'lucide-react';
import { apiErrorMessage, type AdminCourse, type OfferingFormInput } from '../../hooks/useResources';
import { Icon } from '../Icon';
import { Modal } from '../overlays/Modal';
import { AlertRow, FormField } from '../primitives';
import { runDraftError, type RunDraft } from '../../lib/offering-run';

type Scope = { role: 'registrar' } | { role: 'owner'; institutionName: string };

type OfferingModalProps = {
  scope: Scope;
  course: AdminCourse | null;
  form: OfferingFormInput;
  onChange: (form: OfferingFormInput) => void;
  onClose: () => void;
  onSubmit: () => void;
  teachers: {
    data?: readonly { id: string; name: string }[];
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  submission: { isPending: boolean; isError: boolean; error: unknown };
  /** Present for training providers: dates, delivery mode and price of the run. */
  run?: { value: RunDraft; onChange: (run: RunDraft) => void };
};

/** Both callers supply their own institution-scoped roster. This form does not fetch it. */
export function OfferingModal({ scope, course, form, onChange, onClose, onSubmit, teachers, submission, run }: OfferingModalProps) {
  const prefix = scope.role === 'owner' ? 'owner-offering' : 'offering';
  const runError = run ? runDraftError(run.value) : null;
  return (
    <Modal open={course !== null} onClose={onClose} ariaLabel="فتح شعبة">
      <div className="modal-header">
        <h3 className="modal-title">فتح شعبة</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
          <Icon icon={X} size={18} />
        </button>
      </div>
      <div className="modal-body" style={{ maxWidth: 480 }}>
        {course && (scope.role === 'owner' ? (
          <p className="text-sm text-muted ulara-break" style={{ marginBlockEnd: 'var(--sp-3)' }}>
            سيُدرَّس مقرّر «{course.name}» (<bdi>{course.code}</bdi>) في الشعبة الجديدة داخل «{scope.institutionName}».
          </p>
        ) : (
          <p className="text-sm text-muted" style={{ marginBlockEnd: 'var(--sp-3)' }}>
            {course.name} (<bdi>{course.code}</bdi>)
          </p>
        ))}
        <FormField label={run ? 'اسم الدفعة' : 'الفصل الدراسي'} id={`${prefix}-term`} hint={scope.role === 'owner' ? 'نص حرّ من 1 إلى 50 حرفًا. مثال: 2024-FALL' : undefined}>
          <input
            className="input"
            value={form.term}
            onChange={(event) => onChange({ ...form, term: event.target.value })}
            placeholder={run ? 'دفعة مارس' : '2024-FALL'}
            maxLength={50}
          />
        </FormField>
        <FormField
          label={run ? 'المدرّب' : 'الأستاذ'}
          id={`${prefix}-teacher`}
          hint={scope.role === 'owner' ? 'أساتذة هذه المؤسسة فقط. لا تُسند الشُّعب إلا لعضو هيئة تدريس نشط فيها' : run ? 'مدرّبو مؤسستك فقط' : 'أساتذة مؤسستك فقط'}
        >
          <select
            className="input"
            value={form.teacherId}
            onChange={(event) => onChange({ ...form, teacherId: event.target.value })}
            disabled={teachers.isPending}
          >
            <option value="">{teachers.isPending ? 'جارٍ تحميل الأساتذة…' : run ? 'اختر المدرّب…' : 'اختر الأستاذ…'}</option>
            {teachers.data?.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
            ))}
          </select>
        </FormField>
        <FormField label="القاعة (اختياري)" id={`${prefix}-room`}>
          <input
            className="input"
            value={form.room}
            onChange={(event) => onChange({ ...form, room: event.target.value })}
            placeholder="قاعة A12"
          />
        </FormField>
        <FormField label="السعة" id={`${prefix}-capacity`} hint={scope.role === 'owner' ? 'أقصى عدد طلاب يمكن تسجيلهم في الشعبة' : undefined}>
          <input
            className="input"
            type="number"
            min={1}
            max={10000}
            value={form.capacity}
            onChange={(event) => onChange({ ...form, capacity: Number(event.target.value) })}
          />
        </FormField>
        {run && (
          <>
            <FormField label="تاريخ البداية (اختياري)" id={`${prefix}-starts`}>
              <input
                className="input"
                type="date"
                value={run.value.startDate}
                onChange={(event) => run.onChange({ ...run.value, startDate: event.target.value })}
              />
            </FormField>
            <FormField label="تاريخ النهاية (اختياري)" id={`${prefix}-ends`}>
              <input
                className="input"
                type="date"
                value={run.value.endDate}
                onChange={(event) => run.onChange({ ...run.value, endDate: event.target.value })}
              />
            </FormField>
            <FormField label="طريقة التقديم (اختياري)" id={`${prefix}-mode`}>
              <select
                className="input"
                value={run.value.deliveryMode}
                onChange={(event) => run.onChange({ ...run.value, deliveryMode: event.target.value as RunDraft['deliveryMode'] })}
              >
                <option value="">غير محدّدة</option>
                <option value="IN_PERSON">حضوري</option>
                <option value="ONLINE">عن بُعد</option>
                <option value="HYBRID">مدمج</option>
              </select>
            </FormField>
            <FormField label="السعر بالدينار (اختياري)" id={`${prefix}-price`} hint="يُحفظ مع الدورة. لا يُحصَّل عبر المنصّة">
              <input
                className="input"
                type="number"
                min={0}
                step="0.001"
                inputMode="decimal"
                value={run.value.price}
                onChange={(event) => run.onChange({ ...run.value, price: event.target.value })}
              />
            </FormField>
            {runError && <AlertRow color="red" icon={AlertTriangle} title={runError} />}
          </>
        )}
        {teachers.isError && (
          <AlertRow
            color="red"
            icon={AlertTriangle}
            title="تعذّر تحميل قائمة الأساتذة"
            description={apiErrorMessage(teachers.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')}
            actions={(
              <button type="button" className="btn ghost sm" onClick={() => teachers.refetch()} disabled={teachers.isPending}>
                إعادة المحاولة
              </button>
            )}
          />
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn ghost" onClick={onClose}>إلغاء</button>
        <button
          type="button"
          className="btn primary"
          onClick={onSubmit}
          disabled={!form.term.trim() || !form.teacherId || !(form.capacity >= 1) || form.capacity > 10000 || runError !== null || submission.isPending}
        >
          {submission.isPending ? 'جارٍ الفتح…' : 'فتح الشعبة'}
        </button>
      </div>
      {submission.isError && (
        <AlertRow
          color="red"
          icon={AlertTriangle}
          title="تعذّر فتح الشعبة"
          description={apiErrorMessage(submission.error, 'لم يستجب الخادم للطلب. إعادة المحاولة.')}
        />
      )}
    </Modal>
  );
}
