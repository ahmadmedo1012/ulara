import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../src/lib/api';
import { LicenceCheck } from '../../src/components/institutional/LicenceCheck';

const licence = {
  id: 'l1', kind: 'OPERATING_PERMIT', licenseNumber: 'T-1', status: 'ACTIVE', expiresAt: null, documentRef: null,
  verifiedAt: null, updatedAt: '2027-03-03T10:00:00.000Z', authority: { nameAr: 'جهة اختبار' },
};

describe('owner licence check', () => {
  it('sends the decision with the version of the record that was read', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: { data: [licence] } } as never);
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <LicenceCheck institutionId="i1" />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'تأكيد التحقّق' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/owner/licenses/l1/verification', { verified: true, seenUpdatedAt: licence.updatedAt }));
    expect(get.mock.calls[0]![0]).toBe('/owner/institutions/i1/licenses');
  });
});
