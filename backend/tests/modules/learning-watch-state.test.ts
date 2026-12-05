import { describe, expect, it } from 'vitest';
import { decideWatchState } from '../../src/modules/learning/learning-rules.js';

describe('decideWatchState (extracted from POST /lectures/:id/watch, behaviour pinned)', () => {
  it('first tick, not claiming completion: clamps to total, not completed', () => {
    expect(decideWatchState(null, { watchedSec: 120, totalSec: 100 }, 1000)).toEqual({
      effectiveWatchedSec: 100,
      nextCompleted: false,
    });
  });
  it('never rewinds a stored high-water mark', () => {
    expect(decideWatchState({ completed: false, watchedSec: 500 }, { watchedSec: 40, totalSec: 1000 }, 1000)).toEqual({
      effectiveWatchedSec: 500,
      nextCompleted: false,
    });
  });
  it('a completion claim below 95% is refused; at exactly 95% it is earned', () => {
    expect(decideWatchState(null, { watchedSec: 949, totalSec: 1000, completed: true }, 1000).nextCompleted).toBe(false);
    expect(decideWatchState(null, { watchedSec: 950, totalSec: 1000, completed: true }, 1000).nextCompleted).toBe(true);
  });
  it('completion is monotonic: completed:false cannot undo it', () => {
    expect(decideWatchState({ completed: true, watchedSec: 990 }, { watchedSec: 10, totalSec: 1000, completed: false }, 1000)).toEqual({
      effectiveWatchedSec: 990,
      nextCompleted: true,
    });
  });
  it('a lecture with no known duration can never be completed by claim', () => {
    expect(decideWatchState(null, { watchedSec: 1000, totalSec: 1000, completed: true }, 0).nextCompleted).toBe(false);
  });
});
