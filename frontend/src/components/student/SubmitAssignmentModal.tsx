/**
 * SubmitAssignmentModal — the student's assignment hand-in dialog.
 *
 * r400-era: this lived inside pages/student/CoursesPage.tsx (the only
 * caller). The student-experience pass moved it to the student
 * component kit so the submission surface can serve any page that
 * shows an assignment (the modal owns the whole loop: validation,
 * discard guard, pending/failure feedback, the late-submission
 * banner, and the «تابع حالة التقييم» pointer to /student/results).
 *
 * Contracts preserved verbatim (SubmissionModal.test.tsx +
 * r170d-a11y-pins.test.tsx): the single role=alert on the primary
 * answer field, focus moving to the first invalid control, the
 * dirty-guard parity with the teacher authoring modals, and the
 * variables-gated pending state of useSubmitAssignment.
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { FormField } from '../primitives';
import { Modal } from '../overlays/Modal';
import { useDiscardGuard } from '../curriculum/AuthoringModal';
import { Icon } from '../Icon';
import {
  useSubmitAssignment,
  validateSubmissionDraft,
  apiErrorMessage,
  type StudentDashboard,
  type Submission,
} from '../../hooks/useResources';
import { formatDate } from '../../utils/numbers';

/** The dashboard agenda's assignment row — the modal's contract shape. */
type AgendaAssignment = StudentDashboard['agenda']['assignments'][number];

/** Exported for unit tests (submission-modal validation wiring). */
export type SubmitModalAssignment = AgendaAssignment;

export function SubmitAssignmentModal({
  assignment,
  offeringId,
  onClose,
}: {
  assignment: AgendaAssignment;
  offeringId: string;
  onClose: () => void;
}) {
  const submit = useSubmitAssignment(offeringId, assignment.id);
  const [textAnswer, setTextAnswer] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [done, setDone] = useState<Submission | null>(null);
  /* r170d (WCAG 2.2 — 3.3.1 error identification / focus management): the
   * first invalid control. The shared validation error is announced on the
   * primary answer field (role=alert + aria-describedby + aria-invalid are
   * already wired by FormField); what was missing is the FOCUS move — a
   * keyboard user's focus stayed on the submit button after a failed
   * attempt, forcing a blind Tab hunt for the flagged field. */
  const textAnswerRef = useRef<HTMLTextAreaElement>(null);

  /* Close-parity (A10 P1-1): the student's answer is the same class of
     long-form prose the 11 teacher-side authoring modals guard — an
     8000-character draft must not vanish on a stray Esc / scrim click.
     Dirty while any field carries text and the submission hasn't landed;
     inert while the mutation is in flight (A10's teacher-side pattern). */
  const { requestClose, escapeLocked, guard } = useDiscardGuard({
    dirty: !done && (textAnswer.trim() !== '' || fileUrl.trim() !== ''),
    pending: submit.isPending,
    onClose,
  });

  const onSubmit = async () => {
    const draft = {
      textAnswer: textAnswer.trim() || undefined,
      fileUrl: fileUrl.trim() || undefined,
    };
    const err = validateSubmissionDraft(draft);
    if (err) {
      setValidationError(err);
      // r170d: focus moves to the first invalid field so the error context
      // (and its aria-describedby message) is where the user is looking.
      textAnswerRef.current?.focus();
      return;
    }
    setValidationError(null);
    try {
      const submission = await submit.mutateAsync(draft);
      setDone(submission);
    } catch {
      // surfaced inline from submit.isError below
    }
  };

  const late = done?.status === 'LATE';

  return (
    <Modal
      open
      onClose={requestClose}
      ariaLabel={`تسليم الواجب ${assignment.title}`}
      closeOnOverlayClick={!submit.isPending}
      closeOnEscape={!escapeLocked}
    >
      {/* r365 (4-a): the dialog slots (.modal-header/-title/-body) lost
          their sheet rules — the chrome re-seats on the shared utilities
          + token styles (the page's banner grammar). The header is the
          §2 hairline head bar; the body is the scrolling region. */}
      <div
        className="modal-header flex items-center justify-between gap-2"
        style={{
          padding: 'var(--sp-4) var(--sp-6)',
          borderBlockEnd: '1px solid var(--rule)',
          flexShrink: 0,
        }}
      >
        <div className="modal-title font-semibold">تسليم الواجب</div>
        <button type="button" className="icon-btn" onClick={requestClose} aria-label="إغلاق" disabled={submit.isPending}>
          <Icon icon={X} size={16} />
        </button>
      </div>
      <div
        className="modal-body"
        style={{ padding: 'var(--sp-4) var(--sp-6)', overflowY: 'auto' }}
      >
        <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{assignment.title}</div>
        <div className="text-xs text-subtle" style={{ marginBottom: 'var(--sp-4)' }}>
          {assignment.courseName} · <bdi className="font-mono">{assignment.courseCode}</bdi> · الموعد النهائي:{' '}
          {formatDate(assignment.dueAt, { dateStyle: 'medium' })}
        </div>

        {done ? (
          <div
            role="status"
            style={{
              padding: 'var(--sp-4)',
              borderRadius: 'var(--r-md)',
              background: late ? 'var(--warning-soft)' : 'var(--success-soft)',
              // R131-F12b (A7 §5-1 sweep): banner ink chains through the
              // -ink tier — base --success/--warning on the soft washes
              // measured 2.53/2.04:1 in light (text, 1.4.3); dark -ink ≡
              // base, so dark is unchanged.
              color: late ? 'var(--warning-ink)' : 'var(--success-ink)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--sp-1)',
            }}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Icon icon={late ? AlertTriangle : CheckCircle2} size={16} />
              {late ? 'تمّ التسليم · بعد الموعد النهائي' : 'تمّ التسليم بنجاح'}
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)', lineHeight: 'var(--lh-base)' }}>
              {late
                ? 'استُلمت إجابتك وسيُعلَّم تسليمك كمتأخر؛ الحسم النهائي يعود إلى أستاذ المقرّر.'
                : 'استُلمت إجابتك وستظهر للأستاذ بانتظار التقييم.'}
            </p>
            {/* r164-e (assessment loop): the timeline's next step is a
                PLACE, not a dead end — the submission now lives on the
                results page until the teacher's grade lands. */}
            <Link to="/student/results" className="text-xs" style={{ color: late ? 'var(--warning-ink)' : 'var(--success-ink)', textDecoration: 'underline' }}>
              تابع حالة التقييم ودرجتك من صفحة النتائج
            </Link>
          </div>
        ) : (
          <>
            {/* r152c (A2): both fields join the FormField canon. The
                shared validation error lives on the primary answer field
                (single role=alert contract preserved for the test pins);
                the URL format copy moves to the hint slot so it is
                ALWAYS associated — the old conditional aria-describedby
                pointed at a hint that rendered unconditionally. */}
            <FormField
              label="إجابتك النصيّة"
              id="submit-text"
              error={validationError ?? undefined}
            >
              <textarea
                ref={textAnswerRef}
                className="input"
                rows={5}
                placeholder="اكتب إجابتك هنا…"
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                disabled={submit.isPending}
                maxLength={8000}
                style={{ resize: 'vertical', fontFamily: 'inherit' }}
              />
            </FormField>

            <FormField
              label="رابط ملف (اختياري)"
              id="submit-file"
              hint="رابط خارجي اختياري يبدأ بـ https:// إن توفّر لديك (مثل ملف على Drive). إجابتك النصيّة وحدها تكفي للتسليم."
            >
              <input
                type="text"
                className="input"
                placeholder="https://…"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                disabled={submit.isPending}
                dir="ltr"
                maxLength={500}
                style={{ fontFamily: 'var(--font-mono)' }}
              />
            </FormField>

            {submit.isError && (
              <p role="alert" className="text-xs" style={{ color: 'var(--danger-ink)', marginTop: 'var(--sp-2)' }}>
                {apiErrorMessage(submit.error, 'تعذَّر تسليم الواجب. تحقّق من اتصالك وحاول مرة أخرى.')}
              </p>
            )}
          </>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn ghost" onClick={requestClose} disabled={submit.isPending}>
          {done ? 'إغلاق' : 'إلغاء'}
        </button>
        {!done && (
          <button
            type="button"
            className="btn primary"
            onClick={() => void onSubmit()}
            disabled={submit.isPending}
          >
            {submit.isPending ? 'جارٍ التسليم…' : 'تسليم الواجب'}
          </button>
        )}
      </div>
      {guard}
    </Modal>
  );
}
