import type { ExperienceTier } from './types';

export function detectInitialTier(): ExperienceTier {
  if (typeof window === 'undefined') return 'T0';

  // Reduced motion or Save-Data -> always Static Twin (T0)
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'T0';
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return 'T0';

  const cores = navigator.hardwareConcurrency ?? 4;
  if (cores <= 2) return 'T1';

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
    });
    if (!gl) return 'T1';
    // Mobile viewports start at T1 if low-memory or small core count, else T2
    const isNarrow = window.innerWidth < 768;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
    if (isNarrow && mem <= 2) return 'T1';
    return 'T2';
  } catch {
    return 'T1';
  }
}

export class LiveTierMonitor {
  private tier: ExperienceTier;
  private samples: number[] = [];
  private lastTick = 0;
  private lastEval = 0;
  private onDowngrade: (next: ExperienceTier) => void;

  constructor(initial: ExperienceTier, onDowngrade: (next: ExperienceTier) => void) {
    this.tier = initial;
    this.onDowngrade = onDowngrade;
  }

  recordFrame(now: number): void {
    if (this.tier === 'T0') return;
    if (this.lastTick === 0) {
      this.lastTick = now;
      this.lastEval = now;
      return;
    }
    const dt = now - this.lastTick;
    this.lastTick = now;
    if (dt > 0 && dt < 250) {
      this.samples.push(dt);
    }

    // Evaluate after initial 600ms, then every 5000ms
    const windowMs = this.samples.length < 40 ? 600 : 5000;
    if (now - this.lastEval >= windowMs && this.samples.length >= 15) {
      const sorted = [...this.samples].sort((a, b) => a - b);
      const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 16.7;
      this.samples.length = 0;
      this.lastEval = now;

      if (this.tier === 'T2' && p95 > 22) {
        this.tier = 'T1';
        this.onDowngrade('T1');
      } else if (this.tier === 'T1' && p95 > 33) {
        this.tier = 'T0';
        this.onDowngrade('T0');
      }
    }
  }
}
