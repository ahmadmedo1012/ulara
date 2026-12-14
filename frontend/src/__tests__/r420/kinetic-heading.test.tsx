/**
 * r420 P5 (impeccable) — KineticHeading contracts:
 *  · final punctuation (. ، ؛ ؟ ! …) is BOUND to the last word in the
 *    same nowrap span — never its own tile, never an orphan line;
 *  · a punctuation token standing alone (the Intl.Segmenter shape)
 *    merges back onto its predecessor — the split never relies on
 *    the segmenter alone;
 *  · the rendered heading's text is the sentence verbatim (spaces
 *    preserved as text nodes), so accessible names are unchanged;
 *  · internal punctuation («جانبنا،») stays inside its word tile.
 */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { KineticHeading, splitKineticWords } from '../../components/kinetic/KineticHeading';
/* r424-a · A9 — the rich contract's <Em> seat (public sheets). */
import { Em } from '../../components/landing/r369/pages/sections';

describe('splitKineticWords — bound punctuation', () => {
  it('binds a trailing period to the last word', () => {
    expect(splitKineticWords('هذه الصفحة تغيّبت عن الحضور.'))
      .toEqual(['هذه', 'الصفحة', 'تغيّبت', 'عن', 'الحضور.']);
  });

  it('binds ؟ and ، runs to the last word', () => {
    expect(splitKineticWords('من أنت؟')).toEqual(['من', 'أنت؟']);
    expect(splitKineticWords('وصلت متأخرًا،')).toEqual(['وصلت', 'متأخرًا،']);
  });

  it('merges a standalone punctuation token onto its word (segmenter shape)', () => {
    expect(splitKineticWords('الحضور .')).toEqual(['الحضور.']);
    expect(splitKineticWords('انتهى العرض ؛')).toEqual(['انتهى', 'العرض؛']);
  });

  it('keeps internal punctuation inside its word tile', () => {
    expect(splitKineticWords('خللٌ من جانبنا، لا من جانبك'))
      .toEqual(['خللٌ', 'من', 'جانبنا،', 'لا', 'من', 'جانبك']);
  });

  it('collapses whitespace and drops empties', () => {
    expect(splitKineticWords('  مرحبا   بعودتك  ')).toEqual(['مرحبا', 'بعودتك']);
    expect(splitKineticWords('')).toEqual([]);
  });
});

describe('KineticHeading — rich children (r424-a A9)', () => {
  it('word-splits text leaves in document order, preserving the Em wrapper + underline', () => {
    const { container } = render(
      <h1><KineticHeading>ما يعمل <Em>اليوم،</Em> وما هو محاكاة</KineticHeading></h1>,
    );
    const tiles = [...container.querySelectorAll('.kh-word')];
    expect(tiles.map((t) => t.textContent)).toEqual(['ما', 'يعمل', 'اليوم،', 'وما', 'هو', 'محاكاة']);
    // the emphasised word keeps its seat + hand-drawn underline svg
    const em = container.querySelector('.w369-em');
    expect(em?.querySelector('.kh-word')?.textContent).toBe('اليوم،');
    expect(em?.querySelector('svg.w369-underline')).not.toBeNull();
    // stagger indices run across the element boundary, in order
    expect(tiles.map((t) => (t as HTMLElement).style.getPropertyValue('--kh-i')))
      .toEqual(['0', '1', '2', '3', '4', '5']);
    // the sentence reads verbatim (accessible name unchanged)
    expect(container.querySelector('h1')?.textContent).toBe('ما يعمل اليوم، وما هو محاكاة');
  });
});

describe('KineticHeading — rendered shape', () => {
  it('renders one nowrap tile per word, punctuation inside the last tile', () => {
    const { container } = render(
      <MemoryRouter>
        <h1><KineticHeading text="هذه الصفحة تغيّبت عن الحضور." /></h1>
      </MemoryRouter>,
    );
    const tiles = container.querySelectorAll('.kh-word');
    expect(tiles.length).toBe(5);
    expect(tiles[4]?.textContent).toBe('الحضور.');
    expect(container.querySelector('h1')?.textContent).toBe('هذه الصفحة تغيّبت عن الحضور.');
  });
});
