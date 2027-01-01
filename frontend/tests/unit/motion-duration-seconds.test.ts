import { afterEach, describe, expect, it } from 'vitest';
import { readMotionDurationMs } from '../../src/components/overlays/useDelayedUnmount';

describe('readMotionDurationMs', () => {
  afterEach(() => document.documentElement.removeAttribute('style'));

  it('reads ms and the minified seconds form alike', () => {
    for (const [raw, ms] of [['160ms', 160], ['.16s', 160], ['1.2s', 1200], ['1ms', 1]] as const) {
      document.documentElement.style.setProperty('--motion-duration-short', raw);
      expect(readMotionDurationMs('--motion-duration-short', 0)).toBe(ms);
    }
  });
});
