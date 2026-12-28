import { useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { apiErrorMessage, useAddTrainee, useAddTrainer, usePasswordLink, type CourseRun } from '../../hooks/useResources';
import { toast } from '../../lib/toast';
import { AlertRow, FormField } from '../primitives';

const FALLBACK = 'لم يستجب الخادم للطلب. إعادة المحاولة.';
const EMPTY = { firstName: '', lastName: '', email: '', specialty: '' };

/** A provider adds a trainee to one run, or (with no run) a new trainer. */
export function AddPerson({ run, onDone }: { run: CourseRun | null; onDone: () => void }) {
  const trainee = useAddTrainee(run?.id ?? '');
  const trainer = useAddTrainer();
  const link = usePasswordLink();
  const active = run ? trainee : trainer;
  const [draft, setDraft] = useState(EMPTY);
  const [added, setAdded] = useState<{ userId: string; name: string; created: boolean } | null>(null);
  const set = (patch: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...patch }));
  const ready = draft.firstName.trim() && draft.lastName.trim() && draft.email.includes('@') && (run || draft.specialty.trim().length >= 2);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || active.isPending) return;
    const person = { firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), email: draft.email.trim() };
    const done = (userId: string, created: boolean) => {
      setAdded({ userId, created, name: `${person.firstName} ${person.lastName}` });
      setDraft(EMPTY);
      link.reset();
    };
    if (run) trainee.mutate(person, { onSuccess: (r) => done(r.userId, r.created) });
    else trainer.mutate({ ...person, specialty: draft.specialty.trim() }, { onSuccess: (r) => done(r.userId, true) });
  };
  const copy = (url: string) =>
    void navigator.clipboard.writeText(url).then(() => toast.success('نُسخ الرابط.', { title: 'تمّ' }));

  return (
    <>
      <div className="flex items-center justify-between" style={{ marginBlockEnd: 'var(--sp-3)' }}>
        <p className="text-sm ulara-break">{run ? `متدرّب جديد في «${run.term}»` : 'مدرّب جديد'}</p>
        <button type="button" className="btn ghost sm" onClick={onDone}>رجوع</button>
      </div>
      {added && (
        <div role="status" style={{ marginBlockEnd: 'var(--sp-3)' }}>
          <p className="text-sm ulara-break">أُضيف {added.name}.</p>
          {!added.created ? (
            <p className="text-sm text-muted">له حساب لديكم من قبل، ويدخل بكلمة مروره.</p>
          ) : link.data ? (
            <>
              <p className="text-sm text-muted">سلّم الرابط لصاحبه فقط. صالح ثلاثين دقيقة ولمرة واحدة.</p>
              <input className="input" dir="ltr" readOnly aria-label="رابط تعيين كلمة المرور" value={link.data.url} onFocus={(e) => e.target.select()} />
              <button type="button" className="btn ghost sm" onClick={() => copy(link.data.url)}>نسخ الرابط</button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">ليست له كلمة مرور بعد. يعيّنها من «نسيت كلمة المرور»، أو برابط تسلّمه له الآن.</p>
              <button type="button" className="btn ghost sm" disabled={link.isPending} onClick={() => link.mutate(added.userId)}>
                رابط تعيين كلمة المرور
              </button>
              {link.isError && <AlertRow color="red" icon={AlertTriangle} title="تعذّر إنشاء الرابط" description={apiErrorMessage(link.error, FALLBACK)} />}
            </>
          )}
        </div>
      )}
      <form onSubmit={submit}>
        <FormField label="الاسم" id="person-first">
          <input className="input" value={draft.firstName} maxLength={60} onChange={(e) => set({ firstName: e.target.value })} />
        </FormField>
        <FormField label="اللقب" id="person-last">
          <input className="input" value={draft.lastName} maxLength={60} onChange={(e) => set({ lastName: e.target.value })} />
        </FormField>
        <FormField label="البريد الإلكتروني" id="person-email">
          <input className="input" type="email" dir="ltr" value={draft.email} maxLength={120} onChange={(e) => set({ email: e.target.value })} />
        </FormField>
        {!run && (
          <FormField label="التخصّص" id="person-specialty">
            <input className="input" value={draft.specialty} maxLength={120} onChange={(e) => set({ specialty: e.target.value })} />
          </FormField>
        )}
        {active.isError && <AlertRow color="red" icon={AlertTriangle} title="تعذّرت الإضافة" description={apiErrorMessage(active.error, FALLBACK)} />}
        <button type="submit" className="btn primary" disabled={!ready || active.isPending} style={{ marginBlockStart: 'var(--sp-3)' }}>
          {active.isPending ? 'جارٍ الإضافة…' : 'إضافة'}
        </button>
      </form>
    </>
  );
}
