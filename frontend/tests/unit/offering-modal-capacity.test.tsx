import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OfferingModal } from '../../src/components/institutional/OfferingModal';

const open = (capacity: number) =>
  render(
    <OfferingModal
      scope={{ role: 'registrar' }}
      course={{ id: 'c1', name: 'شبكات', code: 'CS1' } as never}
      form={{ term: '2026-F', teacherId: 't1', room: '', capacity } as never}
      onChange={vi.fn()}
      onClose={vi.fn()}
      onSubmit={vi.fn()}
      teachers={{ data: [{ id: 't1', name: 'سالم' }], isPending: false, isError: false, error: null, refetch: vi.fn() }}
      submission={{ isPending: false, isError: false, error: null }}
    />,
  );

describe('OfferingModal capacity', () => {
  it('refuses a fractional capacity before it reaches the server', () => {
    open(10.5);
    expect(screen.getByRole('button', { name: 'فتح الشعبة' })).toBeDisabled();
    expect(screen.getByText('السعة عدد صحيح دون كسور')).toBeInTheDocument();
  });

  it('accepts a whole capacity', () => {
    open(10);
    expect(screen.getByRole('button', { name: 'فتح الشعبة' })).toBeEnabled();
  });
});
