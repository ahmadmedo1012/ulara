/**
 * PrintableCertificate — the A4 training-completion certificate
 * (r395 paper kit, lane D).
 *
 * Honesty contract (binding): this document renders ONLY what the
 * real record carries — recipient, track title, issuer, hours, the
 * issue date, and the record id as the verification serial. No QR
 * code and no verification URL is drawn unless a real verification
 * surface exists behind it; the serial block states the serial +
 * date + issuer, nothing invented.
 *
 * Layout: A4 PORTRAIT, RTL (the r395 ship decision — the sheet's
 * printable width is 182mm; the early landscape sketch is retired).
 * Warm paper, double indigo hairline frame, ONE amber rule under the
 * recipient's name, the academic seal at the footnote, the signature
 * rule opposite the seal. B/W-safe: hierarchy is carried by type
 * scale + hairlines, never by colour fills.
 */
import { formatDateAr, arUnit } from '../../lib/format';
import { AcademicSeal } from '../../lib/illustrations/seals';

type CertificateDocData = {
  /** Recipient display name (real record). */
  recipient: string;
  /** Track/course title as recorded. */
  title: string;
  /** Issuing body as recorded (the track's issuer). */
  issuer: string;
  /** ISO date or null — a null prints «—», never a date. */
  issuedAt: string | null;
  hours: number;
  /** The real record id — printed as the verification serial. */
  serial: string;
  /** Institution display name (header). */
  institution: string;
};

export function PrintableCertificate({ data }: { data: CertificateDocData }): JSX.Element {
  const hours = arUnit(data.hours, 'ساعة تدريبية واحدة', 'ساعتان تدريبيتان', 'ساعات تدريبية');
  return (
    <article className="pcert paper-doc" dir="rtl" aria-label="شهادة إتمام مسار تدريبي">
      <div className="paper-doc-frame pcert-frame">
        <header className="pcert-head">
          <p className="pcert-institution">{data.institution}</p>
          <h1 className="pcert-title">شهادة إتمام</h1>
          <p className="pcert-sub">تُمنح هذه الشهادة لِما تمّ إتمامه بنجاح من مسار تدريبي معتمد على المنصة</p>
        </header>

        <section className="pcert-body">
          <p className="pcert-recipient-label">المتدرب/ـة</p>
          <p className="pcert-recipient">{data.recipient}</p>
          <p className="pcert-rule" aria-hidden="true" />
          <p className="pcert-line">
            لإتمامه مسار <strong className="pcert-track">{data.title}</strong> ({hours})
          </p>
          <p className="pcert-line">الجهة المانحة: {data.issuer}</p>
        </section>

        <footer className="pcert-foot">
          <div className="pcert-serial">
            <p className="pcert-serial-line">رقم التوثيق: <span dir="ltr">{data.serial}</span></p>
            <p className="pcert-serial-line">تاريخ الإصدار: {formatDateAr(data.issuedAt)}</p>
            <p className="pcert-serial-note">يُتحقق من الشهادة برقم التوثيق لدى الجهة المانحة.</p>
          </div>
          {/* the signature rule: the registrar/issuer signs over the
              line — the label names the seat, no invented name. */}
          <div className="pcert-sign">
            <span className="pcert-sign-rule" aria-hidden="true" />
            <span className="pcert-sign-label">توقيع الجهة المانحة</span>
          </div>
          <div className="pcert-seal">
            <AcademicSeal size={104} label={data.institution} />
          </div>
        </footer>
      </div>
    </article>
  );
}
