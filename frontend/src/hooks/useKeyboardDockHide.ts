/**
 * useKeyboardDockHide — r397 (W2/T205): the phone dock is position:fixed
 * to the LAYOUT viewport, so while the software keyboard is open it
 * floats ON TOP of the keyboard, unreachable and covering the focused
 * field's actions. The visual viewport shrinks when the keyboard opens;
 * a >150px delta is the keyboard signal. The shell gets one
 * `has-keyboard-open` class; polish.css docks the bottom nav away
 * (compositor-only transform) and the content clearance relaxes.
 * No-op without visualViewport (old desktop engines — no keyboard UI).
 * Reduced motion: the dock jump is instant there (motion.css already
 * strips transitions), which is the correct behaviour.
 */
import { useEffect } from 'react';

export function useKeyboardDockHide(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const KEYBOARD_MIN_DELTA = 150;
    const onResize = () => {
      const open = window.innerHeight - vv.height > KEYBOARD_MIN_DELTA;
      document.documentElement.classList.toggle('has-keyboard-open', open);
    };
    vv.addEventListener('resize', onResize);
    onResize();
    return () => {
      vv.removeEventListener('resize', onResize);
      document.documentElement.classList.remove('has-keyboard-open');
    };
  }, []);
}
