import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { apiErrorMessage, formatDateWithYearAr } from '../../lib/format';
import { toast } from '../../lib/toast';
import { Card } from '../primitives';
import { ErrorState } from '../primitives/States';

interface RecordedLicence {
  id: string;
  kind: 'TECHNICAL_LICENSE' | 'OPERATING_PERMIT' | 'ESTABLISHMENT_DECISION' | 'OTHER';
  licenseNumber: string | null;
  status: string;
  expiresAt: string | null;
  documentRef: string | null;
  verifiedAt: string | null;
  updatedAt: string;
  authority: { nameAr: string };
}

const KIND = { TECHNICAL_LICENSE: 'ترخيص فني', OPERATING_PERMIT: 'إذن مزاولة', ESTABLISHMENT_DECISION: 'قرار إنشاء', OTHER: 'ترخيص آخر' };
const STATUS: Record<string, string> = { PENDING: 'قيد الإجراء', ACTIVE: 'ساري', RENEWED: 'مجدَّد', SUSPENDED: 'موقوف', REVOKED: 'ملغى', EXPIRED: 'منتهٍ' };

/** The server only accepts a check of a licence that is in force. */
const isCurrent = (l: RecordedLicence) =>
  (l.status === 'ACTIVE' || l.status === 'RENEWED') && (!l.expiresAt || new Date(l.expiresAt) > new Date());

/** Owner: the licences an institution recorded, and whether ULARA has checked them. */
export function LicenceCheck({ institutionId }: { institutionId: string }) {
  const queryClient = useQueryClient();
  const key = ['owner', 'licences', institutionId];
  const licences = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      (await api.get<{ data: RecordedLicence[] }>(`/owner/institutions/${institutionId}/licenses`, { signal })).data.data,
  });
  const check = useMutation({
    mutationFn: ({ licence, verified }: { licence: RecordedLicence; verified: boolean }) =>
      api.post(`/owner/licenses/${licence.id}/verification`, { verified, seenUpdatedAt: licence.updatedAt }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    onError: (error) => toast.error(apiErrorMessage(error, 'تعذّر حفظ التحقّق'), { title: 'لم يُحفظ التحقّق' }),
  });
  if (licences.isError) {
    return (
      <Card>
        <h2 style={{ fontSize: 'var(--fs-lg)' }}>تراخيص الجهة</h2>
        <ErrorState error={licences.error} onRetry={() => licences.refetch()} />
      </Card>
    );
  }
  if (!Array.isArray(licences.data) || licences.data.length === 0) return null;
  return (
    <Card>
      <h2 style={{ fontSize: 'var(--fs-lg)' }}>تراخيص الجهة</h2>
      <p className="text-sm text-muted">لا تُصدر الجهة شهادات حضور قبل أن تتحقّق أنت من ترخيص ساري لها.</p>
      <ul style={{ listStyle: 'none', margin: 'var(--sp-3) 0 0', padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
        {licences.data.map((licence) => (
          <li key={licence.id} className="flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <span className="ulara-break">
              <strong>{KIND[licence.kind]}</strong>
              {licence.licenseNumber && <> <bdi>{licence.licenseNumber}</bdi></>}
              <span className="text-sm text-muted" style={{ display: 'block' }}>
                {licence.authority.nameAr} · {STATUS[licence.status] ?? licence.status}
                {licence.expiresAt && <> · ينتهي {formatDateWithYearAr(licence.expiresAt)}</>}
                {licence.documentRef && <> · مرجع الوثيقة: <bdi>{licence.documentRef}</bdi></>}
                {licence.verifiedAt && <> · تحقّقتَ منه في {formatDateWithYearAr(licence.verifiedAt)}</>}
              </span>
            </span>
            {(licence.verifiedAt || isCurrent(licence)) && <button
              type="button"
              className="btn ghost sm"
              disabled={check.isPending}
              onClick={() => check.mutate({ licence, verified: !licence.verifiedAt })}
            >
              {licence.verifiedAt ? 'سحب التحقّق' : 'تأكيد التحقّق'}
            </button>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
