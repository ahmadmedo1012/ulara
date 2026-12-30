import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.fn();
const empty = { data: { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } }, isLoading: false, isError: false, isPlaceholderData: false, refetch: vi.fn() };

vi.mock('../../src/stores/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/stores/auth.store')>()),
  useInstitutionScope: () => 'inst-1',
}));
vi.mock('../../src/hooks/institutional/queries', () => ({
  useMyCapabilities: () => ({ data: new Set(['ACCREDITATION_MANAGE']) }),
  useLicenses: () => ({
    ...empty,
    data: {
      data: [{ id: 'lic-1', kind: 'OPERATING_PERMIT', licenseNumber: 'L-77', status: 'ACTIVE', expiresAt: null, authorityId: 'a1' }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    },
  }),
  useInspections: () => empty,
  useFindings: () => empty,
  useAuthorities: () => ({ data: [] }),
  usePeople: () => ({ data: { data: [] } }),
  useInstActions: () => ({ create: vi.fn(), update, addCorrective: vi.fn() }),
}));

import { InstitutionLicensesPage } from '../../src/pages/institutional/LicensesPage';

const open = () => render(<MemoryRouter><InstitutionLicensesPage /></MemoryRouter>);
const first = (name: string) => screen.getAllByRole('button', { name })[0]!;

describe('licence status changes', () => {
  beforeEach(() => { update.mockReset(); update.mockResolvedValue({}); });

  it('revoking waits for the confirmation, and cancel changes nothing', async () => {
    open();
    fireEvent.click(first('ملغى'));
    expect(update).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(first('ملغى'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'تأكيد' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ id: 'lic-1', input: { status: 'REVOKED' } }));
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('suspending, which can be undone, stays one click', async () => {
    open();
    fireEvent.click(first('موقوف'));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ id: 'lic-1', input: { status: 'SUSPENDED' } }));
  });
});
