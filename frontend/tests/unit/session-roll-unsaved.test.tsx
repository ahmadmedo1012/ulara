/** Leaving a roll call with marks the server does not have asks first. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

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
});
