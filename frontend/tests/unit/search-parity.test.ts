/**
 * search-parity — N12 (r441): the ONE Arabic-normalisation property.
 *
 * The web mirror (`src/lib/search.ts`) and the canonical backend
 * normalizer (`backend/src/modules/search/normalize.ts`) must fold
 * identically — byte-for-byte — or the client-side quick-match answers
 * differently from the server route for the same term. They are
 * deliberately duplicated (no cross-workspace runtime import in the
 * bundles); this test is the drift gate that keeps them twins, run on
 * a property corpus:
 *
 *   · every folding axis (ى/ي, ا/أ/إ/آ/ٱ, ة/ه, ء and its carriers,
 *     tashkeel, tatweel, NFC forms, lowercase Latin),
 *   · generated permutations of those axes,
 *   · mixed digit scripts (the documented decision: search folding
 *     does NOT fold ٠١٢↔012 — the stored searchableNormalized columns
 *     are written with the same algorithm, and folding digits would
 *     reindex them = an owner decision, not a silent change; the test
 *     PINS that behavior so it can never drift by accident either).
 *
 * vitest resolves the backend file by relative path — it is pure TS
 * with no backend-only imports.
 */
import { describe, expect, it } from 'vitest';
import { matchesNormalizedQuery as feMatch, normalizeArabicSearch as feNorm, stripAlPrefix as feStrip } from '../../src/lib/search';
import { matchesNormalizedQuery as beMatch, normalizeArabicSearch as beNorm, stripAlPrefix as beStrip } from '../../../backend/src/modules/search/normalize';

const AXIS = [
  'ى', 'ي', 'ا', 'أ', 'إ', 'آ', 'ٱ', 'ة', 'ه', 'ء', 'ؤ', 'ئ',
  'ـ', 'ً', 'ٌ', 'ٍ', 'َ', 'ُ', 'ِ', 'ّ', 'ْ', 'ٰ',
  '٠', '١', '٥', '9', '0', 'A', 'z', 'ç', 'é', ' ',
];

/** A tiny deterministic PRNG so the corpus is reproducible in CI. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const corpus: string[] = [
  'مساحة أُلارا', 'الأخبار', 'امتحانات', 'بنك الأسئلة والاختبارات',
  'المقرّرات', 'طـول', '٢٠٢٦ فصل', '2026', 'quiz 3', 'الرّياضيّات',
  ...Array.from({ length: 300 }, (_, k) => {
    const rng = mulberry32(k + 1);
    const len = 2 + Math.floor(rng() * 9);
    return Array.from({ length: len }, () => AXIS[Math.floor(rng() * AXIS.length)]!).join('');
  }),
];

describe('the one Arabic-normalisation — web mirror ≡ backend canonical', () => {
  it('normalizeArabicSearch agrees byte-for-byte across the corpus', () => {
    for (const s of corpus) {
      expect(feNorm(s)).toBe(beNorm(s));
    }
  });

  it('stripAlPrefix agrees across the corpus', () => {
    for (const s of corpus) {
      expect(feStrip(feNorm(s))).toBe(beStrip(beNorm(s)));
    }
  });

  it('matchesNormalizedQuery agrees across the corpus (same predicate semantics)', () => {
    const needles = ['مساحه', 'الخوارزميات', '٢٠٢٦', '2026', 'اختبار', 'بنك', 'طالب', 'zzz'];
    for (const hay of corpus.slice(0, 120)) {
      for (const needle of needles) {
        expect(feMatch(hay, needle)).toBe(beMatch(hay, beNorm(needle)));
      }
    }
  });

  it('pins the folding axes (the contract the twins implement)', () => {
    expect(feNorm('ي ى')).toBe(beNorm('ي ى'));
    expect(feNorm('أ إ آ ٱ ا')).toBe(feNorm('ا ا ا ا ا'));
    expect(feNorm('ة ه')).toBe(feNorm('ه ه'));
    expect(feNorm('مسْرّة')).toBe(feNorm('مسرة'));
    expect(feNorm('طـويل')).toBe(feNorm('طويل'));
  });

  it('pins the digit-script decision (no digit folding in search)', () => {
    // Documented owner-scoped decision: stored searchableNormalized rows
    // are written with this exact algorithm; folding ٠١٢↔012 silently
    // would desynchronize every already-written row. Both twins MUST
    // keep digits unfolded until an owner-approved reindex lands.
    expect(feNorm('٠١٢٣')).toBe(beNorm('٠١٢٣'));
    expect(feNorm('٠١٢٣')).toBe('٠١٢٣');
    expect(feNorm('0123')).toBe('0123');
    expect(feMatch('٢٠٢٦', '2026')).toBe(false);
    expect(beMatch('٢٠٢٦', beNorm('2026'))).toBe(false);
  });
});
