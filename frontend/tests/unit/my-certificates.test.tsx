import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../src/lib/api';
import { MyCertificates } from '../../src/components/student/MyCertificates';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MyCertificates />
    </QueryClientProvider>,
  );
const answer = (data: unknown) => vi.spyOn(api, 'get').mockResolvedValue({ data: { data } } as never);

describe('my certificates', () => {
  it('lists each with its check link and marks a revoked one', async () => {
    answer([{ id: '1', code: 'ABCDEFGH23456789', courseName: 'السلامة المهنية', institutionName: 'مركز', issuedAt: '2027-03-03T00:00:00Z', revokedAt: '2027-03-04T00:00:00Z' }]);
    show();
    expect(await screen.findByRole('link', { name: /ABCD-EFGH-2345-6789/ })).toHaveAttribute('href', '/verify/ABCDEFGH23456789');
    expect(screen.getByText(/ملغاة/)).toBeInTheDocument();
  });

  it('takes no room for a learner with none', async () => {
    const get = answer([]);
    const { container } = show();
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
