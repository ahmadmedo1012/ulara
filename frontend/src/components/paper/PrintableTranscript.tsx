/**
 * PrintableTranscript — the A4 grade report (كشف الدرجات) from the
 * REAL /me/results record (r395 paper kit, lane D).
 *
 * B/W-safe by construction: hairline table rules, no colour fills;
 * the pass/fail state is TEXT, never colour. Numbers ride the ONE
 * formatter family, every numeral+percent unit rides the bidi()
 * FSI…PDI isolation («87.5٪» never reorders against the RTL cells).
 * A null grade prints «—» — an ungraded course is never rendered as
 * a zero — and the footnote keys the dash when such a row exists.
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import { formatDateAr } from '../../lib/format';
import { formatPctValue, bidi } from '../../utils/numbers';

type TranscriptRow = {
  courseCode: string;
  courseName: string;
  term: string;
  gradePct: number | null;
};

type TranscriptDocData = {
  recipient: string;
  institution: string;
  rows: TranscriptRow[];
  avgGradePct: number | null;
  courseCount: number;
  /** Printing timestamp — the report's own honesty line. */
  printedAt?: string;
};

export function PrintableTranscript({ data }: { data: TranscriptDocData }): JSX.Element {
  const words = useTenantWords({ passive: true });
  return (
    <article className="pdoc paper-doc" dir="rtl" aria-label="كشف الدرجات">
      <header className="pdoc-head">
        <p className="pdoc-institution">{data.institution}</p>
        <h1 className="pdoc-title">كشف الدرجات</h1>
        <p className="pdoc-meta">
          الاسم: <strong>{data.recipient}</strong>
          <span aria-hidden="true"> · </span>
          تاريخ الطباعة: {formatDateAr(data.printedAt ?? null)}
        </p>
      </header>

      <table className="pdoc-table">
        <caption className="visually-hidden">{words.provider ? 'قائمة الدورات والدرجات' : 'قائمة المقرّرات والدرجات'}</caption>
        <thead>
          <tr>
            <th scope="col">الرمز</th>
            <th scope="col">{words.provider ? 'الدورة' : 'المقرّر'}</th>
            <th scope="col">الفصل</th>
            <th scope="col">الدرجة</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={`${r.courseCode}-${r.term}`}>
              <td className="pdoc-mono" dir="ltr">{r.courseCode}</td>
              <td>{r.courseName}</td>
              <td>{r.term}</td>
              <td className="pdoc-mono">{r.gradePct == null ? '—' : bidi(formatPctValue(r.gradePct))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>المتوسط العام ({data.courseCount} مقرّرات مُقيَّمة)</th>
            <td className="pdoc-mono">{data.avgGradePct == null ? '—' : bidi(formatPctValue(data.avgGradePct))}</td>
          </tr>
        </tfoot>
      </table>

      <footer className="pdoc-foot">
        <p>هذا الكشف صادر من سجلّ المنصة بتاريخ طباعته أعلاه، ودرجاته كما وردت من التقييمات الرسمية.</p>
        {/* the null-grade key prints ONLY when an ungraded row exists —
            the dash is never left unexplained on an official sheet. */}
        {data.rows.some((r) => r.gradePct == null) && (
          <p>{words.provider ? '«—» تعني أنّ درجة الدورة لم تُقيّم بعد.' : '«—» تعني أنّ درجة المقرّر لم تُقيّم بعد.'}</p>
        )}
      </footer>
    </article>
  );
}
