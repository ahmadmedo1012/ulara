import type { ExperienceTier } from './types';
import { probeExperienceEnv, resolveExperienceTier } from './tier';

/** The runtime probe, delegating to the pure contract in ./tier. */
export function detectInitialTier(): ExperienceTier {
  return resolveExperienceTier(probeExperienceEnv());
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
