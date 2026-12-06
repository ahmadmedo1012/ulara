/**
 * tier.ts — the T2 → T1 → T0 decision, as a pure function.
 *
 * The plan forbids ever blocking a visitor: weak devices degrade, they are
 * never rejected. Keeping the decision pure means reduced motion, Save-Data,
 * a missing WebGL2 context and a two-core phone are all testable without a
 * browser, and ExperienceShell's runtime probe is a thin adapter.
 */
import type { ExperienceTier } from './types';

export interface ExperienceEnv {
  readonly hasWindow: boolean;
  readonly reducedMotion: boolean;
  readonly saveData: boolean;
  readonly webgl2: boolean;
  readonly hardwareConcurrency: number;
  readonly deviceMemory: number;
  readonly viewportWidth: number;
}

export const NARROW_VIEWPORT = 768;

export function resolveExperienceTier(env: ExperienceEnv): ExperienceTier {
  if (!env.hasWindow) return 'T0';
  if (env.reducedMotion || env.saveData) return 'T0';
  if (env.hardwareConcurrency <= 2) return 'T1';
  if (!env.webgl2) return 'T1';
  if (env.viewportWidth < NARROW_VIEWPORT && env.deviceMemory <= 2) return 'T1';
  return 'T2';
}

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'default' });
    return gl !== null && !gl.isContextLost();
  } catch {
    return false;
  }
}

export function probeExperienceEnv(): ExperienceEnv {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      hasWindow: false,
      reducedMotion: true,
      saveData: false,
      webgl2: false,
      hardwareConcurrency: 1,
      deviceMemory: 1,
      viewportWidth: 0,
    };
  }
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return {
    hasWindow: true,
    reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    saveData: conn?.saveData ?? false,
    webgl2: hasWebGL2(),
    hardwareConcurrency: navigator.hardwareConcurrency ?? 4,
    deviceMemory: mem,
    viewportWidth: window.innerWidth,
  };
}
