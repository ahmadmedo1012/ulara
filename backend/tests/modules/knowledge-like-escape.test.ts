/**
 * Knowledge search LIKE patterns — user input must reach ILIKE as a
 * literal, never as a wildcard. `searchKnowledge` builds `%token%`
 * patterns from the raw chat query; unescaped `%`/`_`/`\` turned a
 * query like `%` into a match-everything prefilter (retrieval
 * pollution bounded by the 60-candidate cap and the re-ranker —
 * degradation, not a tenant leak, since institutionId stays pinned).
 * DB-free: the pure escaping/pattern helpers are exported.
 */
import { describe, expect, it } from 'vitest';
import { escapeLikeLiteral, knowledgeTokenPatterns } from '../../src/modules/ai/knowledge.js';

describe('escapeLikeLiteral', () => {
  it('escapes %, _ and the backslash escape character itself', () => {
    expect(escapeLikeLiteral('100%')).toBe('100\\%');
    expect(escapeLikeLiteral('a_b')).toBe('a\\_b');
    expect(escapeLikeLiteral('a\\b')).toBe('a\\\\b');
    expect(escapeLikeLiteral('%_\\')).toBe('\\%\\_\\\\');
  });

  it('leaves ordinary Arabic/Latin text untouched', () => {
    expect(escapeLikeLiteral('الذاكرة الافتراضية')).toBe('الذاكرة الافتراضية');
    expect(escapeLikeLiteral('Newton laws')).toBe('Newton laws');
  });
});

describe('knowledgeTokenPatterns', () => {
  it('wraps each escaped token in %…% for the ILIKE ANY branch', () => {
    expect(knowledgeTokenPatterns(['100%', 'a_b', 'الفيزياء'])).toEqual([
      '%100\\%%',
      '%a\\_b%',
      '%الفيزياء%',
    ]);
  });

  it('returns no patterns for no tokens (the caller keeps Prisma.empty)', () => {
    expect(knowledgeTokenPatterns([])).toEqual([]);
  });
});
