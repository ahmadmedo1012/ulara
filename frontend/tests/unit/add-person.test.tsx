import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ trainee: vi.fn(), trainer: vi.fn(), link: vi.fn(), created: true }));
vi.mock('../../src/hooks/useResources', () => {
  const mutation = (mutate: (...args: unknown[]) => void) => ({ mutate, reset: vi.fn(), isPending: false, isError: false, data: undefined });
  return {
    apiErrorMessage: () => 'خطأ',
    useAddTrainee: () => mutation((body, options) => {
      mocks.trainee(body);
      (options as { onSuccess: (r: unknown) => void }).onSuccess({ userId: 'u1', created: mocks.created });
    }),
    useAddTrainer: () => mutation(mocks.trainer),
    usePasswordLink: () => mutation(mocks.link),
  };
});

import { AddPerson } from '../../src/components/institutional/AddPerson';

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fillPerson = () => {
  fill('الاسم', ' سالم ');
  fill('اللقب', 'الطاهر');
  fill('البريد الإلكتروني', 's@example.ly');
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'إضافة' }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.created = true;
});

describe('add person', () => {
  it('adds a trainee and offers a password link only for a new account', () => {
    const first = render(<AddPerson run={{ id: 'r1', term: 'مارس' } as never} onDone={() => {}} />);
    fillPerson();
    submit();
    expect(mocks.trainee).toHaveBeenCalledWith({ firstName: 'سالم', lastName: 'الطاهر', email: 's@example.ly' });
    fireEvent.click(screen.getByRole('button', { name: 'رابط تعيين كلمة المرور' }));
    expect(mocks.link).toHaveBeenCalledWith('u1');
    first.unmount();

    mocks.created = false;
    render(<AddPerson run={{ id: 'r1', term: 'مارس' } as never} onDone={() => {}} />);
    fillPerson();
    submit();
    expect(screen.queryByRole('button', { name: 'رابط تعيين كلمة المرور' })).not.toBeInTheDocument();
  });

  it('needs a specialty for a trainer', () => {
    render(<AddPerson run={null} onDone={() => {}} />);
    fillPerson();
    expect(screen.getByRole('button', { name: 'إضافة' })).toBeDisabled();
    fill('التخصّص', 'السلامة');
    submit();
    expect(mocks.trainer.mock.calls[0]![0]).toMatchObject({ specialty: 'السلامة', email: 's@example.ly' });
  });
});
