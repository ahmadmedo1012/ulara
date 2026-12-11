/**
 * DataSheet (patterns/Sheet) — r415 regression pins for the rowTo
 * contract and the loading table's column parity.
 *
 * Before r415, `rowTo` painted the full clickable register (cursor,
 * hover wash, the inline-end arrow cell, data-clickable) over rows
 * that had NO behaviour: the `to` branch rendered a plain <tr>. The
 * first consumer would have shipped inert rows that look clickable.
 *
 * The r415 contract:
 *   - the FIRST column's content rides a real <Link> (the target for
 *     AT, keyboard and modifier clicks);
 *   - the row delegates plain primary clicks to the same destination;
 *   - modifier clicks fall through to the anchor's own semantics;
 *   - the skeleton (loading) table renders the SAME column count as
 *     the populated one (leading pin cell + trailing arrow cell), so
 *     the skeleton → data handoff never shifts every column.
 */
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { DataSheet } from '../../src/components/patterns/Sheet';

interface Row { id: string; name: string }

const COLUMNS = [
  { key: 'name', label: 'الاسم', render: (r: Row) => r.name },
  { key: 'id', label: 'المعرّف', render: (r: Row) => r.id },
];

const ROWS: Row[] = [
  { id: 'c-01', name: 'مجلس الجودة' },
  { id: 'c-02', name: 'مجلس البحث' },
];

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="loc">{location.pathname}</div>;
}

function mountTable(props: { rowTo?: (r: Row, i: number) => string | undefined; loading?: boolean; rows?: Row[] }) {
  return render(
    <MemoryRouter initialEntries={['/councils']}>
      <LocationProbe />
      <Routes>
        <Route path="/councils" element={
          <DataSheet<Row>
            caption="المجالس"
            columns={COLUMNS}
            rows={props.rows ?? ROWS}
            rowTo={props.rowTo}
            loading={props.loading}
          />
        } />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DataSheet — rowTo (r415)', () => {
  it('renders a real link as the first column content and targets it', () => {
    mountTable({ rowTo: (r) => `/councils/${r.id}` });
    const link = screen.getByRole('link', { name: 'مجلس الجودة' });
    expect(link).toHaveAttribute('href', '/councils/c-01');
    // every row carries the clickable register — the affordance is real now
    expect(document.querySelectorAll('tr[data-clickable="true"]')).toHaveLength(2);
  });

  it('a plain click anywhere on the row navigates to the row target', () => {
    mountTable({ rowTo: (r) => `/councils/${r.id}` });
    // Click a cell OUTSIDE the anchor (the second column's cell).
    const secondCell = screen.getByText('c-02').closest('td')!;
    fireEvent.click(secondCell);
    expect(screen.getByTestId('loc').textContent).toBe('/councils/c-02');
  });

  it('a click on the anchor itself navigates exactly once (the anchor is the target)', () => {
    mountTable({ rowTo: (r) => `/councils/${r.id}` });
    const link = screen.getByRole('link', { name: 'مجلس الجودة' });
    fireEvent.click(link);
    expect(screen.getByTestId('loc').textContent).toBe('/councils/c-01');
  });

  it('modifier clicks do not produce a delegated push (the anchor owns new-tab semantics)', () => {
    mountTable({ rowTo: (r) => `/councils/${r.id}` });
    const secondCell = screen.getByText('c-02').closest('td')!;
    fireEvent.click(secondCell, { ctrlKey: true });
    // still on /councils — the delegated navigation refused the modifier
    expect(screen.getByTestId('loc').textContent).toBe('/councils');
  });

  it('rows without rowTo render no anchor and no data-clickable register', () => {
    mountTable({});
    expect(screen.queryByRole('link')).toBeNull();
    expect(document.querySelector('tr[data-clickable="true"]')).toBeNull();
  });

  it('the loading table renders the same column count as the populated table', () => {
    mountTable({ rowTo: (r) => `/councils/${r.id}`, loading: true, rows: [] });
    // the busy region is labelled + focusable exactly like the data one
    const region = screen.getByRole('region', { name: 'المجالس' });
    expect(region).toHaveAttribute('aria-busy', 'true');
    const headerCells = region.querySelectorAll('thead th');
    // pin + 2 columns + arrow = 4 header cells (the populated count)
    expect(headerCells).toHaveLength(4);
    const firstBodyRow = region.querySelector('tbody tr')!;
    // every skeleton row carries the same cell count as a populated row
    expect(firstBodyRow.querySelectorAll('td')).toHaveLength(4);
  });
});
