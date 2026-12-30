/** Leaving a roll call with marks the server does not have asks first. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/hooks/useResources', () => ({
  apiErrorMessage: () => '',
  useSessionRoll: () => ({ data: [{ studentId: 's1', name: 'آمنة', status: null }], isPending: false, isError: false, error: null }),
  useSaveRoll: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

import { SessionRoll } from '../../src/components/institutional/SessionRoll';

describe('session roll call', () => {
  it('leaves at once when clean, and asks when a mark is unsaved', () => {
    const onDone = vi.fn();
    render(<SessionRoll offeringId="o1" session={{ id: 'ses1' } as never} title="الأحد" onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'رجوع' }));
    expect(onDone).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByRole('combobox', { name: 'حضور آمنة' }), { target: { value: 'ABSENT' } });
    fireEvent.click(screen.getByRole('button', { name: 'رجوع' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'خروج دون حفظ' }));
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it('holds an in-app link until confirmed, and tells the host it is dirty', async () => {
    const followed = vi.fn();
    const onDirty = vi.fn();
    render(
      <>
        <a href="/elsewhere" onClick={(e) => { e.preventDefault(); followed(); }}>الرئيسية</a>
        <SessionRoll offeringId="o1" session={{ id: 'ses1' } as never} title="الأحد" onDone={vi.fn()} onDirtyChange={onDirty} />
      </>,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'حضور آمنة' }), { target: { value: 'ABSENT' } });
    expect(onDirty).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole('link', { name: 'الرئيسية' }));
    expect(followed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'خروج دون حفظ' }));
    await waitFor(() => expect(followed).toHaveBeenCalledTimes(1));
    expect(onDirty).toHaveBeenLastCalledWith(false);
  });
});
