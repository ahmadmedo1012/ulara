/**
 * r404 W1 — the display-density register (comfortable · compact).
 *
 * One small module, one HTML attribute (html[data-density="compact"]),
 * one localStorage seat («ulara-density»). The shell's own sheet
 * (styles/shell/app-shell.css §12) reads the attribute for the nav
 * rhythm and card padding; W4's table system drinks the same register
 * for row height. Pure client state — the SPA runs no SSR, and jsdom
 * carries localStorage for the unit pins.
 */
export type Density = 'comfortable' | 'compact';

const KEY = 'ulara-density';

export function readDensity(): Density {
  try {
    return localStorage.getItem(KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function applyDensity(d: Density): void {
  const html = document.documentElement;
  if (d === 'compact') html.setAttribute('data-density', 'compact');
  else html.removeAttribute('data-density');
}

/** Boot the register once (Topbar's state initializer). */
export function initDensity(): Density {
  const d = readDensity();
  applyDensity(d);
  return d;
}

export function toggleDensity(): Density {
  const next: Density = readDensity() === 'compact' ? 'comfortable' : 'compact';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage denied — the session still flips */
  }
  applyDensity(next);
  return next;
}
