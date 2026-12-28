import { AlertTriangle } from 'lucide-react';
import { AlertRow, FormField } from '../primitives';
import { runDraftError, type RunDraft } from '../../lib/offering-run';

/** Dates, delivery mode and price of a provider's run. Shared by the open and edit forms. */
export function RunFields<T extends RunDraft>({ prefix, value, onChange }: { prefix: string; value: T; onChange: (value: T) => void }) {
  const error = runDraftError(value);
  return (
    <>
      <FormField label="تاريخ البداية (اختياري)" id={`${prefix}-starts`}>
        <input
          className="input"
          type="date"
          value={value.startDate}
          onChange={(event) => onChange({ ...value, startDate: event.target.value })}
        />
      </FormField>
      <FormField label="تاريخ النهاية (اختياري)" id={`${prefix}-ends`}>
        <input
          className="input"
          type="date"
          value={value.endDate}
          onChange={(event) => onChange({ ...value, endDate: event.target.value })}
        />
      </FormField>
      {/* Next to the dates, so it is on screen while the button is disabled. */}
      {error && <AlertRow color="red" icon={AlertTriangle} title={error} />}
      <FormField label="طريقة التقديم (اختياري)" id={`${prefix}-mode`}>
        <select
          className="input"
          value={value.deliveryMode}
          onChange={(event) => onChange({ ...value, deliveryMode: event.target.value as RunDraft['deliveryMode'] })}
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
          value={value.price}
          onChange={(event) => onChange({ ...value, price: event.target.value })}
        />
      </FormField>
    </>
  );
}
