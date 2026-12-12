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
