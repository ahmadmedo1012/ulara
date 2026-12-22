import { useLayoutEffect, useRef, useState } from 'react';
import { overlayStack } from '../../lib/overlayStack';
import './exam-feedback-review.css';

const EXAM_FEEDBACK_ID = 'exam-feedback-review';
const TOAST_CONTROLS = '.toast :is(.toast-action, .toast-close)';

/** The portal and its live cards stay mounted; only the active attempt changes their seat. */
export function ExamFeedbackReview() {
  const seatRef = useRef<HTMLSpanElement>(null);
  const toggleRef = useRef<() => void>(() => {});
  const [mode, setMode] = useState<'normal' | 'closed' | 'open'>('normal');

  useLayoutEffect(() => {
    const seat = seatRef.current;
    const rail = seat?.closest<HTMLElement>('.oex-bar');
    const taker = rail?.closest<HTMLElement>('.r321x-taker');
    const submit = taker?.querySelector<HTMLElement>('.oex-submit-bar');
    const paper = taker?.closest<HTMLElement>('.content');
    const stack = document.querySelector<HTMLElement>('body > .toast-stack');
    if (!seat || !rail || !taker || !submit || !stack || !paper) return;
    const media = matchMedia('(641px <= width <= 920px) and (height <= 260px)');
    const viewport = window.visualViewport;
    let current: typeof mode = 'normal';
    let previous: HTMLElement | null = null;
    let fits = false;
    const ownedInert = new Set<HTMLElement>();
    const ownedHidden = new Map<HTMLElement, string | null>();

    // Keep the original alert and text in the live region. Only the two
    // card controls leave pointer, keyboard and AX when hidden or fading.
    function syncControls(next: typeof mode, compact = media.matches) {
      const inactive = new Set<HTMLElement>();
      if (compact && stack) {
        for (const control of stack.querySelectorAll<HTMLElement>(TOAST_CONTROLS)) {
          if (next === 'closed' || control.closest('.toast[data-closing="true"]')) inactive.add(control);
        }
      }
      for (const control of ownedInert) {
        if (!inactive.has(control)) {
          control.inert = false;
          ownedInert.delete(control);
        }
      }
      for (const [control, original] of ownedHidden) {
        if (!inactive.has(control)) {
          if (original === null) control.removeAttribute('aria-hidden');
          else control.setAttribute('aria-hidden', original);
          ownedHidden.delete(control);
        }
      }
      for (const control of inactive) {
        if (!control.inert) {
          control.inert = true;
          ownedInert.add(control);
        }
        if (control.getAttribute('aria-hidden') !== 'true') {
          if (!ownedHidden.has(control)) ownedHidden.set(control, control.getAttribute('aria-hidden'));
          control.setAttribute('aria-hidden', 'true');
        }
      }
    }

    function move(next: typeof mode) {
      syncControls(next);
      if (current === next || !taker || !stack) return;
      current = next;
      if (next === 'normal') {
        delete taker.dataset.oexFeedback;
        stack.removeAttribute('id');
        stack.removeAttribute('tabindex');
      } else {
        taker.dataset.oexFeedback = next;
        stack.id = EXAM_FEEDBACK_ID;
        stack.tabIndex = -1;
      }
      setMode(next);
    }
    function close(next: 'normal' | 'closed') {
      const restore = previous;
      previous = null;
      const active = document.activeElement;
      move(next);
      if (next === 'normal' && seat?.contains(active)) {
        rail?.querySelector<HTMLElement>('.oex-qmap-dot[tabindex="0"]')?.focus({ preventScroll: true });
      } else if (restore?.isConnected && active instanceof HTMLElement &&
          (stack?.contains(active) || seat?.contains(active) || active === document.body)) {
        if (next !== 'normal' || !seat?.contains(restore)) restore.focus({ preventScroll: true });
        else rail?.querySelector<HTMLElement>('.oex-qmap-dot[tabindex="0"]')?.focus({ preventScroll: true });
      }
    }
    function measure() {
      if (!rail || !submit || !stack) return;
      const top = Math.max(rail.getBoundingClientRect().bottom, viewport?.offsetTop ?? 0);
      const bottom = Math.min(submit.getBoundingClientRect().top, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight));
      fits = bottom - top >= 50; // 44px control, border and panel insets
      if (!media.matches || !stack.querySelector('.toast')) {
        if (current !== 'normal') close('normal');
        else syncControls('normal');
        return;
      }
      const active = document.activeElement;
      if (!stack.querySelector('.toast:not([data-closing="true"])')) {
        // The last card may still be mounted for its exit animation.
        // Do not put its controls back in the normal seat during that gap.
        if (current === 'open') close('closed');
        else syncControls(current);
        return;
      }
      if (current === 'open' && active?.closest('.toast[data-closing="true"]') && stack.contains(active)) {
        stack.focus({ preventScroll: true });
      }
      syncControls(current);
      if (!fits) {
        if (current === 'open') close('closed');
        return;
      }
      if (current !== 'normal') {
        stack.style.setProperty('--oex-feedback-top', `${top}px`);
        stack.style.setProperty('--oex-feedback-bottom', `${innerHeight - bottom}px`);
        return;
      }
      if (!(active instanceof HTMLElement) || !taker?.contains(active)) return;
      const answer = active.matches('.oex-answer-field') ? active : active.closest<HTMLElement>('.oex-choice');
      if (!answer) return;
      const box = answer.getBoundingClientRect();
      const notice = stack.getBoundingClientRect();
      if (box.left - 4 < notice.right && box.right + 4 > notice.left &&
          box.top - 4 < notice.bottom && box.bottom + 4 > notice.top) move('closed');
    }
    function keydown(event: KeyboardEvent) {
      if (current !== 'open' || event.key !== 'Escape' || !overlayStack.isEmpty()) return;
      event.preventDefault();
      event.stopPropagation();
      close('closed');
    }
    toggleRef.current = () => {
      if (current === 'open') { close('closed'); return; }
      measure();
      if (current !== 'closed' || !fits || !overlayStack.isEmpty()) return;
      previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      move('open');
      measure();
      stack.focus({ preventScroll: true });
    };
    const paperScrolled = () => { if (current === 'open') measure(); };
    const changes = new MutationObserver(measure);
    changes.observe(stack, { childList: true, attributes: true, subtree: true, attributeFilter: ['data-closing'] });
    const resizing = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resizing?.observe(rail);
    resizing?.observe(submit);
    resizing?.observe(stack);
    taker.addEventListener('focusin', measure);
    paper.addEventListener('scroll', paperScrolled, { passive: true });
    media.addEventListener('change', measure);
    viewport?.addEventListener('resize', measure);
    viewport?.addEventListener('scroll', measure);
    document.addEventListener('keydown', keydown, true);
    measure();
    return () => {
      changes.disconnect();
      resizing?.disconnect();
      taker.removeEventListener('focusin', measure);
      paper.removeEventListener('scroll', paperScrolled);
      media.removeEventListener('change', measure);
      viewport?.removeEventListener('resize', measure);
      viewport?.removeEventListener('scroll', measure);
      document.removeEventListener('keydown', keydown, true);
      syncControls('normal', false);
      delete taker.dataset.oexFeedback;
      stack.removeAttribute('id');
      stack.removeAttribute('tabindex');
      stack.style.removeProperty('--oex-feedback-top');
      stack.style.removeProperty('--oex-feedback-bottom');
    };
  }, []);

  return (
    <span ref={seatRef} className="oex-feedback-seat" hidden={mode === 'normal'}>
      <button type="button" className="oex-feedback-toggle" aria-controls={EXAM_FEEDBACK_ID}
        aria-expanded={mode === 'open'} aria-label={mode === 'open' ? 'إغلاق لوحة الرسائل' : 'مراجعة رسائل الاختبار'}
        onPointerDown={(event) => event.preventDefault()} onClick={() => toggleRef.current()}>
        {mode === 'open' ? 'إغلاق' : 'رسائل'}
      </button>
    </span>
  );
}
