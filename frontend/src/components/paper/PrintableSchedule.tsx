/**
 * PrintableSchedule — the A4 weekly schedule sheet (جدول الأسبوع)
 * from the real enrollment slots (r395 paper kit, lane D).
 *
 * B/W-safe: hairline rows, day groups as headings, no colour fills.
 * An empty day prints nothing (a free day is not invented into
 * «إجازة» decoration); an empty WEEK prints the honest empty line.
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import { formatDateAr } from '../../lib/format';

type ScheduleSlotDoc = {
  /** «08:00 — 09:30» as the record carries it. */
  time: string;
  startTime: string;
  name: string;
  room: string;
  teacher: string;
};

type ScheduleDocData = {
  recipient: string;
  institution: string;
  /** Day name → its slots, in day order (الأحد first, RTL). */
  days: Array<{ day: string; items: ScheduleSlotDoc[] }>;
  printedAt?: string;
  /** Dated run sessions, one entry per calendar day. */
  dated?: ScheduleDocData['days'];
};

export function PrintableSchedule({ data }: { data: ScheduleDocData }): JSX.Element {
  const words = useTenantWords({ passive: true });
  const filled = [...(data.dated ?? []), ...data.days].filter((d) => d.items.length > 0);
  return (
    <article className="pdoc paper-doc" dir="rtl" aria-label="الجدول الدراسي الأسبوعي">
      <header className="pdoc-head">
        <p className="pdoc-institution">{data.institution}</p>
        <h1 className="pdoc-title">الجدول الدراسي الأسبوعي</h1>
        <p className="pdoc-meta">
          الاسم: <strong>{data.recipient}</strong>
          <span aria-hidden="true"> · </span>
          تاريخ الطباعة: {formatDateAr(data.printedAt ?? null)}
        </p>
      </header>

      {filled.length === 0 ? (
        <p className="pdoc-empty">لا توجد محاضرات مجدولة هذا الأسبوع.</p>
      ) : (
        <div className="pdoc-sched">
          {filled.map((d) => (
            <section key={d.day} className="pdoc-sched-day" aria-label={d.day}>
              <h2 className="pdoc-sched-dayname">{d.day}</h2>
              <table className="pdoc-table pdoc-table--tight">
                <thead>
                  <tr>
                    <th scope="col">الوقت</th>
                    <th scope="col">{words.provider ? 'الدورة' : 'المقرّر'}</th>
                    <th scope="col">القاعة</th>
                    <th scope="col">{words.provider ? 'المدرّب' : 'الأستاذ'}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((s, i) => (
                    <tr key={`${s.startTime}-${i}`}>
                      <td className="pdoc-mono" dir="ltr">{s.time}</td>
                      <td>{s.name}</td>
                      <td>{s.room}</td>
                      <td>{s.teacher}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}

      <footer className="pdoc-foot">
        <p>يُطبع هذا الجدول من سجلّ التسجيلات في المنصة؛ أي تعديل لاحق على الجدول يُتابع من المصدر نفسه.</p>
      </footer>
    </article>
  );
}
