import { useEffect } from 'react';
import { Glyph, type GlyphName } from '../icons';
import { useThemeStore, resolveTheme, type ThemeMode } from '../../stores/theme.store';
import { setThemeWithReveal } from './themeReveal';

/**
 * Mounts side-effects to keep `<html data-theme>` in sync with the store.
 * Listens to the OS preference change for `'system'` mode.
 */
export function useThemeSync() {
  const mode = useThemeStore((s) => s.mode);

  useEffect(() => {
    const apply = () => {
      document.documentElement.setAttribute('data-theme', resolveTheme(mode));
    };
    apply();

    if (mode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [mode]);
}

/** A 3-state segmented toggle: Light · Dark · System.
 *
 * r424-F5 — radiogroup semantics with a roving tab stop: ONE segment
 * is tabbable (the checked one), arrows step (Right = previous in
 * RTL — the exam-map law), Home/End hit the edges, and each arrow
 * move ACTS (the checked option follows focus, APG style), riding
 * the same circular reveal a click rides. The thumb still paints
 * through .is-active — the semantics upgrade never touches the look
 * (verified by the r424f-theme-look shots; the vitest unit pins the
 * keyboard contract). */
export function ThemeToggle() {
  const mode = useThemeStore((s) => s.mode);

  const opts: Array<{ value: ThemeMode; icon: GlyphName; label: string }> = [
    { value: 'light',  icon: 'sun',  label: 'فاتح' },
    { value: 'dark',   icon: 'moon', label: 'داكن' },
    { value: 'system', icon: 'auto', label: 'تلقائي' },
  ];

  const pick = (value: ThemeMode, from: HTMLElement) => setThemeWithReveal(value, from);

  const onKeyDown = (e: React.KeyboardEvent) => {
    /* The seat is read off the DOM node under the event (the
       focused segment), because after a programmatic pick the
       re-rendered tabIndex lags one commit — after ArrowLeft sets
       dark, the focused «light» node still carries tabIndex 0 for
       the next press, and computing from the store would double-
       step. The focused radio's index IS the position; Left/Right
       step from it, Home/End from the ends. */
    const focusedIdx = opts.findIndex((o) => o.value === (e.target as HTMLElement).getAttribute('data-theme-value'));
    const activeIdx = focusedIdx >= 0 ? focusedIdx : Math.max(0, opts.findIndex((o) => o.value === mode));
    const stepTo = (idx: number) => {
      const next = opts[((idx % opts.length) + opts.length) % opts.length];
      if (next) pick(next.value, e.currentTarget as HTMLElement);
    };
    switch (e.key) {
      case 'ArrowRight': e.preventDefault(); stepTo(activeIdx - 1); break;
      case 'ArrowLeft': e.preventDefault(); stepTo(activeIdx + 1); break;
      case 'ArrowDown': e.preventDefault(); stepTo(activeIdx + 1); break;
      case 'ArrowUp': e.preventDefault(); stepTo(activeIdx - 1); break;
      case 'Home': e.preventDefault(); stepTo(0); break;
      case 'End': e.preventDefault(); stepTo(opts.length - 1); break;
      default: break;
    }
  };

  return (
    <div className="theme-toggle" role="radiogroup" aria-label="السمة" onKeyDown={onKeyDown}>
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          data-theme-value={o.value}
          aria-checked={mode === o.value}
          tabIndex={mode === o.value ? 0 : -1}
          className={`theme-toggle-option${mode === o.value ? ' is-active' : ''}`}
          onClick={(e) => pick(o.value, e.currentTarget)}
          title={o.label}
          aria-label={o.label}
        >
          <Glyph name={o.icon} size={18} />
        </button>
      ))}
    </div>
  );
}
