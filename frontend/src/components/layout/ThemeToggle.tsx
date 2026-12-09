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

/** A 3-state segmented toggle: Light · Dark · System. */
export function ThemeToggle() {
  const mode = useThemeStore((s) => s.mode);

  /* r404 W1: light/dark flips ride the circular reveal from the
   * pressed segment (themeReveal applies instantly when the resolved
   * theme does not cross — e.g. system→light while the OS is light). */
  const opts: Array<{ value: ThemeMode; icon: GlyphName; label: string }> = [
    { value: 'light',  icon: 'sun',  label: 'فاتح' },
    { value: 'dark',   icon: 'moon', label: 'داكن' },
    { value: 'system', icon: 'auto', label: 'تلقائي' },
  ];

  return (
    <div className="theme-toggle" role="group" aria-label="السمة">
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`theme-toggle-option${mode === o.value ? ' is-active' : ''}`}
          onClick={(e) => setThemeWithReveal(o.value, e.currentTarget)}
          title={o.label}
          aria-label={o.label}
          aria-pressed={mode === o.value}
        >
          <Glyph name={o.icon} size={18} />
        </button>
      ))}
    </div>
  );
}
