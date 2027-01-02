/** An approved learner gives the seat back. Shown only where the server says `canWithdraw`. */
import { useState } from 'react';
import { useWithdrawSeat } from '../../hooks/resources/provider';
import type { MyApplication } from '../../hooks/resources/applications';
import { apiErrorMessage } from '../../hooks/useResources';
import { toast } from '../../lib/toast';
import { ConfirmDialog } from '../owner/ConfirmDialog';

export function GiveUpSeat({ row }: { row: MyApplication }) {
  const giveUp = useWithdrawSeat();
  const [asking, setAsking] = useState(false);
  const { name } = row.offering.course;

  const leave = async () => {
    try {
      await giveUp.mutateAsync(row.id);
      toast.success('تخلّيت عن مقعدك.', { title: name });
    } catch (error) {
      toast.error(apiErrorMessage(error, 'تعذّر التخلّي عن المقعد. إعادة المحاولة.'), { title: name });
    }
    setAsking(false);
  };

  return (
    <>
      <button type="button" className="btn outline sm" disabled={giveUp.isPending} onClick={() => setAsking(true)} aria-label={`التخلّي عن مقعدي في ${name}`}>
        التخلّي عن مقعدي
      </button>
      <ConfirmDialog
        open={asking}
        title="التخلّي عن المقعد"
        message={`لن يبقى لك مقعد في «${name}» (${row.offering.term}). للعودة ترسل طلبًا جديدًا إن بقي التسجيل مفتوحًا، وقد تدخل قائمة الانتظار.`}
        confirmLabel="التخلّي عن المقعد"
        cancelLabel="الإبقاء على مقعدي"
        danger
        onConfirm={leave}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
