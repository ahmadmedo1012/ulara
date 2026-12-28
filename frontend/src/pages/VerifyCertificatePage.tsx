import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { formatCertificateCode, normalizeCertificateCode } from '../lib/certificate-code';
import { formatDateWithYearAr } from '../lib/format';
import { usePageTitle } from '../hooks/usePageTitle';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';

interface CheckedCertificate {
  holderName: string;
  courseName: string;
  institutionName: string;
  runStartsAt: string | null;
  runEndsAt: string | null;
  issuedAt: string;
  revokedAt: string | null;
  status: 'VALID' | 'REVOKED';
  providerSuspended?: boolean;
  licenceVerifiedAtIssue?: boolean;
}

/** Public: anyone holding a certificate's code can check it. */
export default function VerifyCertificatePage() {
  usePageTitle('التحقّق من شهادة');
  const code = normalizeCertificateCode(useParams().code ?? '');
  const navigate = useNavigate();
  const [typed, setTyped] = useState(code ? formatCertificateCode(code) : '');
  // Back and forward change the code in the URL without remounting the page.
  useEffect(() => setTyped(code ? formatCertificateCode(code) : ''), [code]);
  const check = useQuery({
    queryKey: ['certificate', code],
    queryFn: async ({ signal }) =>
      (await api.get<{ data: CheckedCertificate }>(`/certificates/verify/${encodeURIComponent(code)}`, { signal })).data.data,
    enabled: code !== '',
    retry: false,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = normalizeCertificateCode(typed);
    if (next) navigate(`/verify/${encodeURIComponent(next)}`);
  };
  const notFound = check.error instanceof ApiError && check.error.response?.status === 404;
  const found = check.data;

  return (
    <PublicShell>
      <div className="content-inner" style={{ maxWidth: 560, marginInline: 'auto', paddingBlock: 'var(--sp-6)' }}>
        <h1>التحقّق من شهادة</h1>
        <p className="text-muted">أدخل الرمز المكتوب على الشهادة.</p>
        <form onSubmit={submit} className="flex" style={{ gap: 'var(--sp-2)', flexWrap: 'wrap', marginBlock: 'var(--sp-4)' }}>
          <input
            className="input"
            dir="ltr"
            aria-label="رمز الشهادة"
            placeholder="XXXX-XXXX-XXXX-XXXX"
            maxLength={40}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            style={{ flex: '1 1 100%', fontSize: 16, paddingInline: 'var(--sp-1)', textAlign: 'center' }}
          />
          <button type="submit" className="btn primary" disabled={!typed.trim()}>تحقّق</button>
        </form>
        <div aria-live="polite">
          {code === '' ? null : check.isPending ? (
            <p className="text-muted">جارٍ التحقّق…</p>
          ) : notFound ? (
            <p><strong>لا توجد شهادة بهذا الرمز.</strong> راجع الرمز وأعد المحاولة.</p>
          ) : !found ? (
            <p>
              تعذّر التحقّق الآن.{' '}
              <button type="button" className="btn ghost sm" onClick={() => void check.refetch()}>إعادة المحاولة</button>
            </p>
          ) : (
            <div className="card" style={{ padding: 'var(--sp-4)' }}>
              <p>
                <strong>{found.status === 'VALID' ? 'شهادة حضور سارية' : 'شهادة حضور ملغاة'}</strong>
                {found.revokedAt && <> · أُلغيت في {formatDateWithYearAr(found.revokedAt)}</>}
              </p>
              {found.providerSuspended && (
                <p role="alert">
                  <strong>الجهة المصدرة موقوفة حاليًا.</strong>
                  {found.status === 'VALID' && ' هذه الشهادة صدرت قبل الإيقاف وتبقى سارية.'}
                </p>
              )}
              <dl className="ulara-break" style={{ margin: 0, display: 'grid', gap: 'var(--sp-2)' }}>
                {[
                  ['الاسم', found.holderName],
                  ['الدورة', found.courseName],
                  ['الجهة المصدرة', found.institutionName],
                  ['مدّة الدفعة', found.runStartsAt && found.runEndsAt ? `من ${formatDateWithYearAr(found.runStartsAt)} إلى ${formatDateWithYearAr(found.runEndsAt)}` : null],
                  ['تاريخ الإصدار', formatDateWithYearAr(found.issuedAt)],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd style={{ margin: 0 }}>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
        <p className="text-sm text-muted" style={{ marginBlockStart: 'var(--sp-4)' }}>
          شهادة الحضور تثبت حضور الدورة كما سجّلته الجهة المصدرة. ليست مؤهّلًا دراسيًا ولا اعتمادًا من ULARA{found && !found.licenceVerifiedAtIssue && '، ولم تتحقّق ULARA من ترخيص الجهة'}.
        </p>
      </div>
    </PublicShell>
  );
}
