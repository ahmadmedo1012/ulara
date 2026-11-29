/**
 * r374 S1 — work screens are silent.
 *
 * The owner's rule: sounds stay OFF by default and are disabled entirely on
 * exam / assignment screens. This pins the route guard in lib/sound.ts: even
 * with the preference ON and no system veto, nothing is constructed or
 * played on those paths.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playSound, setSoundEnabled } from '../../src/lib/sound';

const play = vi.fn().mockResolvedValue(undefined);

class FakeAudio {
  currentTime = 0;
  constructor(public src: string) {}
  play = play;
  pause = vi.fn();
}

function setPath(path: string) {
  window.history.replaceState({}, '', path);
}

describe('sound: exam / assignment screens never sound', () => {
  beforeEach(() => {
    play.mockClear();
    vi.stubGlobal('Audio', FakeAudio as unknown as typeof window.Audio);
    setSoundEnabled(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setSoundEnabled(false);
    setPath('/');
  });

  for (const path of [
    '/student/exams',
    '/student/exams/exam_42',
    '/teacher/exams',
    '/student/assignments',
    '/teacher/assignments/sub_1',
    '/student/submissions',
  ]) {
    it(`stays silent on ${path}`, () => {
      setPath(path);
      playSound('confirm');
      expect(play).not.toHaveBeenCalled();
    });
  }

  it('still plays on an ordinary screen when the user opted in', () => {
    setPath('/student/dashboard');
    playSound('confirm');
    expect(play).toHaveBeenCalledTimes(1);
  });
});
