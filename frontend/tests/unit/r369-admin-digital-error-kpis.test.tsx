/**
 * r369 — a failed metrics load must not paint fabricated zeros in the
 * admin digital-transformation KPI band: the cells ride the honest «—»
 * register (data-empty), the same one pending uses.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/lib/api', async (orig) => {
  const mod = await orig<typeof import('../../src/lib/api')>();
  return { ...mod, api: { ...mod.api, get: vi.fn().mockRejectedValue(new Error('boom')) } };
});

import { AdminDigitalPage } from '../../src/pages/admin/AdminExtraPages';

describe('AdminDigitalPage — failed metrics load (r369)', () => {
  it('the band shows «—» cells, never fabricated zeros', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter><AdminDigitalPage /></MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(qc.isFetching()).toBe(0));
    const cells = container.querySelectorAll('.sg-kpi[data-empty="true"]');
    expect(cells.length).toBe(4);
    for (const c of Array.from(cells)) expect(c.querySelector('.sg-kpi-value')?.textContent).toBe('—');
  });
});
