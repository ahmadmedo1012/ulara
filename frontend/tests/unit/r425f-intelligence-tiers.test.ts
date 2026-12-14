/** r425 FS4 — the tier ladder filters: visibleRisks narrows the
 * risk board to one severity (or keeps all), preserving order. */
import { describe, expect, it } from 'vitest';
import { visibleRisks } from '../../src/pages/teacher/TeacherIntelligencePage';

const rows = [
  { studentId: '1', riskLevel: 'CRITICAL' as const, name: 'محمود الشريف' },
  { studentId: '2', riskLevel: 'AT_RISK' as const, name: 'ليلى بن عيسى' },
  { studentId: '3', riskLevel: 'CRITICAL' as const, name: 'سارة محمود' },
  { studentId: '4', riskLevel: 'WATCH' as const, name: 'عمر خالد' },
];

describe('r425 FS4 — visibleRisks tier filter', () => {
  it("'all' keeps every row in board order", () => {
    expect(visibleRisks(rows, 'all').map((r) => r.studentId)).toEqual(['1', '2', '3', '4']);
  });

  it('a tier narrows to that severity only', () => {
    expect(visibleRisks(rows, 'CRITICAL').map((r) => r.studentId)).toEqual(['1', '3']);
    expect(visibleRisks(rows, 'AT_RISK').map((r) => r.studentId)).toEqual(['2']);
    expect(visibleRisks(rows, 'WATCH').map((r) => r.studentId)).toEqual(['4']);
  });

  it('an absent tier yields an empty board (the empty-filter cell shows)', () => {
    expect(visibleRisks(rows.slice(0, 2), 'WATCH')).toHaveLength(0);
  });

  /* r425 FS4b — the name query narrows within the tier. */
  it('the name query filters by Arabic substring, combined with the tier', () => {
    expect(visibleRisks(rows, 'all', 'محمود').map((r) => r.studentId)).toEqual(['1', '3']);
    expect(visibleRisks(rows, 'CRITICAL', 'ليلى')).toHaveLength(0);
    expect(visibleRisks(rows, 'all', '  ')).toHaveLength(4);
  });

  /* r427 D3 — the query rides the canonical Arabic fold (lib/search):
   * hamza/alif variants, ى→ي, ة→ه, tashkeel, the «ال» tolerance. */
  it('the query folds Arabic variants before matching (r427 D3)', () => {
    const hamza = [{ studentId: '9', riskLevel: 'WATCH' as const, name: 'أمنة الفيتوري' }];
    expect(visibleRisks(hamza, 'all', 'امنه')).toHaveLength(1); // ا vs أ
    expect(visibleRisks(hamza, 'all', 'الفيتورى')).toHaveLength(1); // ى vs ي
    const marbuta = [{ studentId: '8', riskLevel: 'AT_RISK' as const, name: 'خديجة المصرية' }];
    expect(visibleRisks(marbuta, 'all', 'المصريه')).toHaveLength(1); // ة vs ه
    const tashkeel = [{ studentId: '7', riskLevel: 'CRITICAL' as const, name: 'مُحَمَّود الشريف' }];
    expect(visibleRisks(tashkeel, 'all', 'محمود')).toHaveLength(1); // diacritics stripped
    const article = [{ studentId: '6', riskLevel: 'WATCH' as const, name: 'الشريف' }];
    expect(visibleRisks(article, 'all', 'شريف')).toHaveLength(1); // «ال» tolerance
  });
});
