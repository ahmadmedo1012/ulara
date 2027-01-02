import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatCertificateCode } from '../../lib/certificate-code';
import { formatDateWithYearAr } from '../../lib/format';
import { SheetSection } from '../patterns';

interface MyCertificate {
  id: string;
  code: string;
  courseName: string;
  institutionName: string;
  issuedAt: string;
  revokedAt: string | null;
}

/** Certificates of attendance. Nothing for the many learners who have none,
 *  unless the page passes something to say instead. */
export function MyCertificates({ whenNone = null }: { whenNone?: ReactNode }) {
  const certificates = useQuery({
    queryKey: ['me', 'certificates'],
    queryFn: async ({ signal }) => (await api.get<{ data: MyCertificate[] }>('/me/attendance-certificates', { signal })).data.data,
  });
  const rows = Array.isArray(certificates.data) ? certificates.data : [];
  if (certificates.isError) {
    return (
      <p className="text-sm text-muted">
        تعذّر تحميل شهادات الحضور.{' '}
        <button type="button" className="btn ghost sm" onClick={() => void certificates.refetch()}>إعادة المحاولة</button>
      </p>
    );
  }
  if (rows.length === 0) return certificates.isPending ? null : whenNone;
  return (
    <SheetSection title="شهادات الحضور">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 'var(--sp-3)' }}>
        {rows.map((row) => (
          <li key={row.id} className="ulara-break">
            <strong>{row.courseName}</strong>
            <span className="text-sm text-muted" style={{ display: 'block' }}>
              {row.institutionName} · {formatDateWithYearAr(row.issuedAt)}
              {row.revokedAt && ' · ملغاة'}
            </span>
            <a className="text-sm" href={`/verify/${row.code}`} target="_blank" rel="noreferrer">
              صفحة التحقّق <bdi dir="ltr">{formatCertificateCode(row.code)}</bdi>
            </a>
          </li>
        ))}
      </ul>
    </SheetSection>
  );
}
