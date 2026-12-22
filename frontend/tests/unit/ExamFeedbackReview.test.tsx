import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExamFeedbackReview } from '../../src/pages/exams/ExamFeedbackReview';

const reviewName = 'مراجعة رسائل الاختبار';
const notice = 'تعذّر الحفظ. تبقى إجابتك في الصفحة.';
const rect = (x: number, y: number, width: number, height: number) => new DOMRect(x, y, width, height);

function renderAttempt() {
  return render(
    <div className="content">
      <div className="r321x-taker">
        <div className="oex-bar"><ExamFeedbackReview /></div>
        <textarea className="oex-answer-field" aria-label="إجابة" />
        <div className="oex-submit-bar" />
      </div>
    </div>,
  );
}

let liveStack: HTMLElement | undefined;
afterEach(() => {
  // Run the component cleanup while its live region is still attached.
  cleanup();
  liveStack?.remove();
  liveStack = undefined;
  vi.unstubAllGlobals();
});

function mountShortAttempt() {
  const media = new EventTarget() as EventTarget & { matches: boolean };
  media.matches = true;
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  liveStack = document.createElement('div');
  const stack = liveStack;
  stack.className = 'toast-stack';
  stack.setAttribute('aria-live', 'polite');
  const alert = document.createElement('div');
  alert.className = 'toast';
  alert.setAttribute('role', 'alert');
  const action = document.createElement('button');
  action.className = 'toast-action';
  action.textContent = 'راجع الرسالة';
  const dismiss = document.createElement('button');
  dismiss.className = 'toast-close';
  dismiss.textContent = 'إغلاق';
  alert.append(notice, action, dismiss);
  stack.append(alert);
  document.body.append(stack);

  const view = renderAttempt();
  const attempt = view.container.querySelector<HTMLElement>('.r321x-taker')!;
  const answer = screen.getByRole('textbox', { name: 'إجابة' });
  // jsdom has no layout. Supply an overlapping notice/answer and an
  // otherwise usable space between the two real component seat boundaries.
  vi.spyOn(stack, 'getBoundingClientRect').mockReturnValue(rect(100, 100, 328, 53));
  vi.spyOn(answer, 'getBoundingClientRect').mockReturnValue(rect(105, 115, 320, 44));
  vi.spyOn(attempt.querySelector('.oex-bar')!, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 740, 65));
  vi.spyOn(attempt.querySelector('.oex-submit-bar')!, 'getBoundingClientRect').mockReturnValue(rect(0, 195, 740, 49));
  act(() => answer.focus());
  return { ...view, media, attempt, answer, stack, alert, action, dismiss };
}

describe('ExamFeedbackReview', () => {
  it('does not offer a review control without a live toast stack', () => {
    renderAttempt();
    expect(screen.queryByRole('button', { name: reviewName })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'إجابة' })).toBeVisible();
  });

  it('allows review without duplicating or dismissing the alert, then returns focus and suppresses the original controls on Escape', () => {
    const { attempt, answer, stack, alert, action, dismiss } = mountShortAttempt();
    const toggle = screen.getByRole('button', { name: reviewName });
    expect(attempt).toHaveAttribute('data-oex-feedback', 'closed');
    expect(stack).toHaveAttribute('id', 'exam-feedback-review');
    expect(toggle).toHaveAttribute('aria-controls', stack.id);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(answer).toHaveFocus();
    expect(screen.getByRole('alert')).toBe(alert);
    expect(alert).toHaveTextContent(notice);
    expect(within(alert).queryAllByRole('button')).toHaveLength(0);
    expect([action.inert, dismiss.inert]).toEqual([true, true]);

    // Pointer-down keeps the answer focused until the real panel opens.
    expect(fireEvent.pointerDown(toggle)).toBe(false);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(attempt).toHaveAttribute('data-oex-feedback', 'open');
    expect(stack).toHaveFocus();
    expect(within(alert).getByRole('button', { name: 'راجع الرسالة' })).toBe(action);
    expect(within(alert).getByRole('button', { name: 'إغلاق' })).toBe(dismiss);

    act(() => action.focus());
    fireEvent.keyDown(action, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(answer).toHaveFocus();
    expect(attempt).toHaveAttribute('data-oex-feedback', 'closed');
    expect(screen.getByRole('alert')).toBe(alert);
    expect(alert).toHaveTextContent(notice);
    expect(stack).toHaveAttribute('aria-live', 'polite');
    expect(within(alert).queryAllByRole('button')).toHaveLength(0);
    expect([action.inert, dismiss.inert]).toEqual([true, true]);
  });

  it('releases its seat and its control suppression when leaving the short viewport', () => {
    const { media, attempt, answer, stack, alert, action, dismiss, unmount } = mountShortAttempt();
    fireEvent.click(screen.getByRole('button', { name: reviewName }));
    expect(stack).toHaveFocus();
    media.matches = false;
    act(() => media.dispatchEvent(new Event('change')));
    expect(answer).toHaveFocus();
    expect(screen.queryByRole('button', { name: reviewName })).not.toBeInTheDocument();
    expect(attempt).not.toHaveAttribute('data-oex-feedback');
    expect(stack).not.toHaveAttribute('id');
    expect(stack).not.toHaveAttribute('tabindex');
    expect(within(alert).getAllByRole('button')).toEqual([action, dismiss]);
    expect([action.inert, dismiss.inert]).toEqual([false, false]);
    unmount();
    expect(stack.style.getPropertyValue('--oex-feedback-top')).toBe('');
    expect(stack).toContainElement(alert);
  });
});
