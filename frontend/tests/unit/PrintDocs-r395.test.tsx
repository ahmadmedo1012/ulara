/**
 * r395 paper kit — the printable academic documents.
 *
 * Honesty contract (binding): every document renders ONLY what the
 * real record carries — a null grade prints «—», a missing date
 * prints «—», the certificate's verification block is the record
 * id + date + issuer (no QR, no invented verification URL), and an
 * ungraded course is never rendered as a zero.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  PrintDocHost,
  usePrintDoc,
} from '../../src/components/paper/PrintDocHost';
import { PrintableCertificate } from '../../src/components/paper/PrintableCertificate';
import { PrintableTranscript } from '../../src/components/paper/PrintableTranscript';
import { PrintableSchedule } from '../../src/components/paper/PrintableSchedule';

function HostProbe({ onPrint }: { onPrint?: () => void }) {
  const doc = usePrintDoc();
  return (
    <div>
      <button type="button" onClick={() => (onPrint ? onPrint() : doc.show())}>open</button>
      <PrintDocHost open={doc.open} onClose={doc.close} onPrint={doc.print} label="كشف الدرجات">
        <p>paper</p>
      </PrintDocHost>
    </div>
  );
}

describe('PrintDocHost — the print pipeline', () => {
  it('previews OUTSIDE #root (a body-level portal) and tags the body', () => {
    const { getByText } = render(<HostProbe />);
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(document.body.classList.contains('ulara-print-doc-open')).toBe(true);
    const host = document.querySelector('.print-doc-host');
    expect(host).toBeTruthy();
    expect(host?.parentElement).toBe(document.body); // outside the app mount
    expect(getByText('paper')).toBeTruthy();
  });

  it('unwinds the body tag on close AND on the browser afterprint event', () => {
    render(<HostProbe />);
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(document.body.classList.contains('ulara-print-doc-open')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /إغلاق/ }));
    expect(document.body.classList.contains('ulara-print-doc-open')).toBe(false);
    // reopen, then fire the browser's afterprint — the dialog path
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    fireEvent(window, new Event('afterprint'));
    expect(document.body.classList.contains('ulara-print-doc-open')).toBe(false);
  });
});

describe('PrintableCertificate — honesty contract', () => {
  it('renders the real record: recipient, track, serial, Arabic date — and NO invented QR/URL', () => {
    render(
      <PrintableCertificate
        data={{
          recipient: 'فاطمة بن عمران الطاهري',
          title: 'مسار تحليل البيانات التعليمية',
          issuer: 'مركز التدريب المستمر',
          issuedAt: '2026-12-01T00:00:00Z',
          hours: 12,
          serial: 'TC-2026-0042',
          institution: 'جامعة طرابلس',
        }}
      />,
    );
    expect(screen.getByText('فاطمة بن عمران الطاهري')).toBeTruthy();
    expect(screen.getByText(/مسار تحليل البيانات التعليمية/)).toBeTruthy();
    expect(screen.getByText('TC-2026-0042')).toBeTruthy();
    expect(screen.getByText(/12 ساعة تدريبية/)).toBeTruthy();
    const text = document.querySelector('.pcert')?.textContent ?? '';
    expect(text).not.toContain('http'); // no invented verification URL
    expect(document.querySelector('svg[aria-label^="ختم أكاديمي"]')).toBeTruthy();
  });

  it('a missing issue date prints «—», never a date', () => {
    render(
      <PrintableCertificate
        data={{
          recipient: 'اسم',
          title: 'مسار',
          issuer: 'جهة',
          issuedAt: null,
          hours: 3,
          serial: 'S-1',
          institution: 'جامعة',
        }}
      />,
    );
    expect(screen.getByText('تاريخ الإصدار: —')).toBeTruthy();
  });
});

describe('PrintableTranscript — B/W-safe, real grades only', () => {
  it('renders course rows through the ONE formatter; ungraded prints «—»', () => {
    render(
      <PrintableTranscript
        data={{
          recipient: 'طالب',
          institution: 'جامعة طرابلس',
          avgGradePct: 78.4,
          courseCount: 2,
          rows: [
            { courseCode: 'CS101', courseName: 'مقدمة في البرمجة', term: 'خريف 2026', gradePct: 88 },
            { courseCode: 'MA200', courseName: 'تحليل رياضي', term: 'خريف 2026', gradePct: null },
          ],
        }}
      />,
    );
    const rows = document.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('88٪');
    expect(rows[1].textContent).toContain('—'); // ungraded ≠ 0
    expect(screen.getByText(/78\.4٪/)).toBeTruthy();
  });
});

describe('PrintableSchedule — honest empty and filled weeks', () => {
  it('an empty week prints the honest line, no invented «إجازة» rows', () => {
    render(
      <PrintableSchedule
        data={{ recipient: 'طالب', institution: 'جامعة', days: [{ day: 'الأحد', items: [] }] }}
      />,
    );
    expect(screen.getByText('لا توجد محاضرات مجدولة هذا الأسبوع.')).toBeTruthy();
    expect(document.querySelectorAll('table')).toHaveLength(0);
  });

  it('groups slots under their day, chronologically as carried', () => {
    render(
      <PrintableSchedule
        data={{
          recipient: 'طالب',
          institution: 'جامعة',
          days: [
            {
              day: 'الأحد',
              items: [
                { time: '08:00 — 09:30', startTime: '08:00', name: 'رياضيات', room: 'ق 12', teacher: 'د. أحمد' },
                { time: '10:00 — 11:30', startTime: '10:00', name: 'برمجة', room: 'مختبر 3', teacher: 'د. سالم' },
              ],
            },
          ],
        }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'الأحد' })).toBeTruthy();
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
  });
});
