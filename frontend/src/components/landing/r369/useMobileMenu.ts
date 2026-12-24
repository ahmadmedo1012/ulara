import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The phone menu's open/close state, shared by the landing nav and the public
 * pages' nav. The menu stays mounted through its short close animation
 * (open, closing, gone); Escape closes it and focus returns to the burger.
 */
const CLOSE_MS = 220;

export function useMobileMenu() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const burgerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef(0);
  const toggle = useCallback((next: boolean, immediate = false) => {
    window.clearTimeout(closeTimer.current);
    setOpen(next);
    if (next || immediate) setMounted(next);
    else closeTimer.current = window.setTimeout(() => setMounted(false), CLOSE_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  const close = useCallback(() => {
    toggle(false);
    // the a11y contract: focus returns to the control that opened it
    burgerRef.current?.focus();
  }, [toggle]);
  useEffect(() => {
    // r410 (WCAG 2.4.3/3.2.1): the listener is registered ONLY while the
    // menu is open — it used to fire on every page, yanking focus to the
    // burger whenever the user pressed Escape in any form field.
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);
  return { open, mounted, toggle, burgerRef, state: open ? 'open' : 'closing' } as const;
}
