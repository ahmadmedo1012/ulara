import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Program } from '../../src/lib/institutional/types';
import { EquipmentProgramDialog, type EquipmentProgramTarget } from '../../src/pages/institutional/EquipmentProgramDialog';
import { useAuthStore } from '../../src/stores/auth.store';

const { useOptions, refetch } = vi.hoisted(() => ({ useOptions: vi.fn(), refetch: vi.fn() }));
vi.mock('../../src/hooks/institutional/queries', () => ({ useEquipmentProgramOptions: useOptions }));

const institution = { id: 'inst-1', name: 'الجامعة الأولى', slug: 'first' };
const target: EquipmentProgramTarget = {
  mode: 'link',
  equipment: { id: 'equipment-1', institutionId: institution.id, nameAr: 'جهاز المختبر', condition: 'GOOD', status: 'IN_SERVICE' },
};

function program(number: number): Program {
  return {
    id: `program-${number}`, institutionId: institution.id, code: `PROG-${number}`,
    nameAr: `برنامج ${number}`, status: 'ACTIVE', kind: 'ACADEMIC',
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
  };
}

beforeEach(() => {
  useAuthStore.setState({ currentInstitution: institution });
  useOptions.mockReset().mockImplementation((page: number, _term: string, enabled: boolean) => ({
    data: enabled ? {
      data: page === 1 ? [program(99), program(100)] : [program(101)],
      meta: { page, limit: 100, total: 101, totalPages: 2 },
    } : undefined,
    isPending: !enabled, isError: false, isPlaceholderData: false, refetch,
  }));
});

function findLinkDialog() {
  return within(screen.getByRole('dialog', { name: 'ربط «جهاز المختبر» ببرنامج' }));
}

describe('EquipmentProgramDialog', () => {
  it('enables lookup only on open and keeps only the deliberate page-one choice alongside page two', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const props = { scope: institution.id, busy: false, onClose, onSave };
    const { rerender } = render(<EquipmentProgramDialog {...props} target={undefined} />);
    expect(useOptions).toHaveBeenLastCalledWith(1, '', false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<EquipmentProgramDialog {...props} target={target} />);
    expect(useOptions).toHaveBeenLastCalledWith(1, '', true);
    const dialog = findLinkDialog();
    const picker = dialog.getByRole('combobox', { name: 'البرنامج' });
    fireEvent.change(picker, { target: { value: 'program-100' } });
    fireEvent.click(dialog.getByRole('button', { name: 'الصفحة التالية' }));

    expect(useOptions).toHaveBeenLastCalledWith(2, '', true);
    expect(dialog.getByRole('option', { name: 'برنامج 101 (PROG-101)' })).toBeInTheDocument();
    expect(dialog.queryByRole('option', { name: 'برنامج 99 (PROG-99)' })).not.toBeInTheDocument();
    expect(picker).toHaveValue('program-100');
    fireEvent.click(dialog.getByRole('button', { name: 'ربط' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(target, 'program-100');
  });

  it('refuses a chosen program if the active institution has changed before submit', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<EquipmentProgramDialog scope={institution.id} target={target} busy={false} onClose={onClose} onSave={onSave} />);
    const dialog = findLinkDialog();
    fireEvent.change(dialog.getByRole('combobox', { name: 'البرنامج' }), { target: { value: 'program-100' } });
    act(() => useAuthStore.setState({ currentInstitution: { id: 'inst-2', name: 'الجامعة الثانية', slug: 'second' } }));
    fireEvent.click(dialog.getByRole('button', { name: 'ربط' }));

    expect(await dialog.findByText('اختر برنامجًا من مؤسستك الحالية.')).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
