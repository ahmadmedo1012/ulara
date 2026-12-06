/**
 * palette.ts — the engraving materials read from the design tokens.
 *
 * The shaders need raw RGB, the CSS needs var() names: this module is the one
 * bridge. It reads the engraving seats the token JSON emits (--ink-stroke,
 * --hull-ink, --frame-base) plus the paper/ink/crimson/track seats, and falls
 * back to the same literals if the sheet is unavailable (jsdom, pre-CSS boot).
 */
import type { ExperienceRole } from './types';

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface InkPalette {
  readonly ink: Rgb;
  readonly paper: Rgb;
  readonly inkStroke: Rgb;
  readonly hullInk: Rgb;
  readonly frameBase: Rgb;
  readonly crimson: Rgb;
  readonly track: Readonly<Record<ExperienceRole, Rgb>>;
}

export const INK_FALLBACK_HEX = {
  ink: '#121212',
  paper: '#F3F1E9',
  inkStroke: '#111111',
  hullInk: '#000000',
  frameBase: '#2C2C2E',
  crimson: '#C82924',
  student: '#135D94',
  teacher: '#116938',
  institution: '#7A5600',
} as const;

export function parseColor(value: string): Rgb | null {
  const raw = value.trim();
  const hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1]!;
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return {
      r: parseInt(full.slice(0, 2), 16) / 255,
      g: parseInt(full.slice(2, 4), 16) / 255,
      b: parseInt(full.slice(4, 6), 16) / 255,
    };
  }
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (rgb) {
    return { r: Number(rgb[1]) / 255, g: Number(rgb[2]) / 255, b: Number(rgb[3]) / 255 };
  }
  return null;
}

function readVar(styles: CSSStyleDeclaration | null, name: string, fallback: string): Rgb {
  const raw = styles?.getPropertyValue(name) ?? '';
  return parseColor(raw) ?? parseColor(fallback) ?? { r: 0, g: 0, b: 0 };
}

export function readInkPalette(host?: Element | null): InkPalette {
  const styles =
    typeof window !== 'undefined' && host ? window.getComputedStyle(host) : null;
  return {
    ink: readVar(styles, '--ink', INK_FALLBACK_HEX.ink),
    paper: readVar(styles, '--paper', INK_FALLBACK_HEX.paper),
    inkStroke: readVar(styles, '--ink-stroke', INK_FALLBACK_HEX.inkStroke),
    hullInk: readVar(styles, '--hull-ink', INK_FALLBACK_HEX.hullInk),
    frameBase: readVar(styles, '--frame-base', INK_FALLBACK_HEX.frameBase),
    crimson: readVar(styles, '--accent', INK_FALLBACK_HEX.crimson),
    track: {
      student: readVar(styles, '--c-sky-ink', INK_FALLBACK_HEX.student),
      teacher: readVar(styles, '--c-mint-ink', INK_FALLBACK_HEX.teacher),
      institution: readVar(styles, '--c-yellow-ink', INK_FALLBACK_HEX.institution),
    },
  };
}

export function fallbackPalette(): InkPalette {
  return {
    ink: parseColor(INK_FALLBACK_HEX.ink)!,
    paper: parseColor(INK_FALLBACK_HEX.paper)!,
    inkStroke: parseColor(INK_FALLBACK_HEX.inkStroke)!,
    hullInk: parseColor(INK_FALLBACK_HEX.hullInk)!,
    frameBase: parseColor(INK_FALLBACK_HEX.frameBase)!,
    crimson: parseColor(INK_FALLBACK_HEX.crimson)!,
    track: {
      student: parseColor(INK_FALLBACK_HEX.student)!,
      teacher: parseColor(INK_FALLBACK_HEX.teacher)!,
      institution: parseColor(INK_FALLBACK_HEX.institution)!,
    },
  };
}
