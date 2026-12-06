import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, CHAPTER_COUNT, chapterAt, chaptersForAct, firstChapterOfAct } from '../../src/components/landing/experience/chapters';
import { PerlinBorder } from '../../src/components/landing/experience/chrome/PerlinBorder';
import { LoaderView, loaderViewShouldShow } from '../../src/components/landing/experience/chrome/LoaderView';
import { WelcomeGate } from '../../src/components/landing/experience/chrome/WelcomeGate';
import {
  CLICKS_TO_CONFIRM,
  HOLD_MS,
  HoldSelectionButton,
} from '../../src/components/landing/experience/chrome/HoldSelectionButton';
import { EngravedScrollbar, thumbTone } from '../../src/components/landing/experience/chrome/EngravedScrollbar';
import { HeaderMenu } from '../../src/components/landing/experience/chrome/HeaderMenu';

function stubMotion(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduced,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  );
}

describe('the eighteen chapters', () => {
  it('is exactly 18 sequential chapters, each owned by a real act', () => {
    expect(CHAPTER_COUNT).toBe(18);
    expect(CHAPTERS).toHaveLength(18);
    CHAPTERS.forEach((chapter, i) => {
      expect(chapter.index).toBe(i);
      expect(chapter.act).toBeGreaterThanOrEqual(0);
      expect(chapter.act).toBeLessThanOrEqual(5);
      expect(chapter.panel).toBeGreaterThanOrEqual(0);
      expect(chapter.panel).toBeLessThan(5);
    });
    expect(new Set(CHAPTERS.map((c) => c.title)).size).toBe(18);
  });

  it('covers every act and lands each act on its first chapter', () => {
    for (let act = 0 as 0 | 1 | 2 | 3 | 4 | 5; act <= 5; act += 1) {
      const own = chaptersForAct(act);
      expect(own.length).toBeGreaterThan(0);
      expect(firstChapterOfAct(act)).toBe(own[0]);
    }
    expect(chaptersForAct(3)).toHaveLength(5);
    expect(chapterAt(17)).toBe(CHAPTERS[17]);
    expect(() => chapterAt(18)).toThrow(/out of range/);
  });
});

describe('PerlinBorder', () => {
  beforeEach(() => stubMotion(false));

  it('draws the four 3px non-scaling plan paths and re-jitters at 8fps when motion is allowed', () => {
    vi.useFakeTimers();
    const { container } = render(<PerlinBorder seed={2} />);
    const paths = [...container.querySelectorAll('path')];
    expect(paths).toHaveLength(4);
    for (const path of paths) {
      expect(path.getAttribute('stroke-width')).toBe('3');
      expect(path.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    }
    const path = paths[0]!;
    const first = path.getAttribute('d');
    act(() => { vi.advanceTimersByTime(125); });
    expect(container.querySelector('path')!.getAttribute('d')).not.toBe(first);
    vi.useRealTimers();
  });

  it('freezes under prefers-reduced-motion', () => {
    stubMotion(true);
    vi.useFakeTimers();
    const { container } = render(<PerlinBorder seed={2} />);
    const first = container.querySelector('path')!.getAttribute('d');
    act(() => { vi.advanceTimersByTime(500); });
    expect(container.querySelector('path')!.getAttribute('d')).toBe(first);
    vi.useRealTimers();
  });
});

describe('LoaderView', () => {
  it('shows only when neither the skip flag nor reduced motion is set', () => {
    expect(loaderViewShouldShow(false, false)).toBe(true);
    expect(loaderViewShouldShow(true, false)).toBe(false);
    expect(loaderViewShouldShow(false, true)).toBe(false);
  });

  it('announces the Arabic setup line and finishes on its own', () => {
    stubMotion(false);
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<LoaderView minVisibleMs={900} onDone={onDone} />);
    expect(screen.getByRole('status')).toHaveAccessibleName('جارٍ تهيئة أُلارا');
    act(() => { vi.advanceTimersByTime(900 + 320); });
    expect(onDone).toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('WelcomeGate', () => {
  it('runs the audio opt-in, the enter action and the skip', () => {
    const onAudio = vi.fn();
    const onEnter = vi.fn();
    const onSkip = vi.fn();
    const { rerender } = render(
      <WelcomeGate
        title="ابدأ"
        caption="وصف"
        audioPrompt="تشغيل الصوت؟"
        audioYes="نعم"
        audioNo="لا"
        enterHint="ادخل"
        audioPrompted={false}
        onAudio={onAudio}
        onEnter={onEnter}
        onSkip={onSkip}
        skipLabel="تخطّي"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'لا' }));
    expect(onAudio).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'تخطّي' }));
    expect(onSkip).toHaveBeenCalled();

    rerender(
      <WelcomeGate
        title="ابدأ"
        caption="وصف"
        audioPrompt="تشغيل الصوت؟"
        audioYes="نعم"
        audioNo="لا"
        enterHint="ادخل"
        audioPrompted
        onAudio={onAudio}
        onEnter={onEnter}
        onSkip={onSkip}
        skipLabel="تخطّي"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ادخل' }));
    expect(onEnter).toHaveBeenCalled();
  });
});

describe('HoldSelectionButton', () => {
  it('confirms on a full 1400ms hold', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'performance'] });
    const onConfirm = vi.fn();
    render(<HoldSelectionButton label="اضغط مطوّلًا" onConfirm={onConfirm} />);
    const button = screen.getByRole('button');
    fireEvent.pointerDown(button);
    act(() => { vi.advanceTimersByTime(HOLD_MS + 40); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(button);
    vi.useRealTimers();
  });

  it('confirms after three clicks when the caller does not own the click', () => {
    const onConfirm = vi.fn();
    render(<HoldSelectionButton label="حفظ" onConfirm={onConfirm} />);
    const button = screen.getByRole('button');
    for (let i = 0; i < CLICKS_TO_CONFIRM; i += 1) fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('lets the caller own each click without a double confirm', () => {
    const onConfirm = vi.fn();
    const onClickStep = vi.fn();
    render(<HoldSelectionButton label="حفظ" onConfirm={onConfirm} onClickStep={onClickStep} />);
    const button = screen.getByRole('button');
    for (let i = 0; i < CLICKS_TO_CONFIRM; i += 1) fireEvent.click(button);
    expect(onClickStep).toHaveBeenCalledTimes(CLICKS_TO_CONFIRM);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('EngravedScrollbar', () => {
  it('inverts its thumb tone below the 0.35 luma floor and reports progress', () => {
    expect(thumbTone(0.34)).toBe('paper');
    expect(thumbTone(0.35)).toBe('ink');
    const { container } = render(<EngravedScrollbar progress={0.5} sceneLuma={0.1} />);
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('data-tone')).toBe('paper');
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    expect(container.querySelector('.exp-scrollbar-thumb')).not.toBeNull();
  });
});

describe('HeaderMenu', () => {
  beforeEach(() => stubMotion(false));

  it('renders the RTL band with the permanent CTA and the audio equalizer', () => {
    const { container } = render(
      <MemoryRouter>
        <HeaderMenu
          audioOn
          onToggleAudio={() => undefined}
          onSkip={() => undefined}
          skipLabel="تخطّي"
          chapters={CHAPTERS}
          currentChapter={0}
          onChapter={() => undefined}
        />
      </MemoryRouter>,
    );
    const header = container.querySelector('header.exp-header')!;
    expect(header).not.toBeNull();
    expect(header.querySelectorAll('a').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: /ابدأ الآن/ })).toBeInTheDocument();
    expect(container.querySelector('.exp-eq.is-on')).not.toBeNull();
  });

  it('opens all 18 chapters and jumps to the one chosen', () => {
    const onChapter = vi.fn();
    render(
      <MemoryRouter>
        <HeaderMenu
          audioOn={false}
          onToggleAudio={() => undefined}
          onSkip={() => undefined}
          skipLabel="تخطّي"
          chapters={CHAPTERS}
          currentChapter={0}
          onChapter={onChapter}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'فصول الحكاية' }));
    const items = screen.getAllByRole('menuitemradio');
    expect(items).toHaveLength(18);
    fireEvent.click(items[12]!);
    expect(onChapter).toHaveBeenCalledWith(12);
  });
});
