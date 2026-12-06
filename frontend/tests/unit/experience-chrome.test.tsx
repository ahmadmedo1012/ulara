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
import { ScribeCursor } from '../../src/components/landing/experience/ScribeCursor';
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

describe('the twenty-four chapters', () => {
  it('is exactly 24 sequential chapters, each owned by a real act', () => {
    expect(CHAPTER_COUNT).toBe(24);
    expect(CHAPTERS).toHaveLength(24);
    CHAPTERS.forEach((chapter, i) => {
      expect(chapter.index).toBe(i);
      expect(chapter.act).toBeGreaterThanOrEqual(0);
      expect(chapter.act).toBeLessThanOrEqual(5);
      expect(chapter.panel).toBeGreaterThanOrEqual(0);
      expect(chapter.panel).toBeLessThan(5);
    });
    expect(new Set(CHAPTERS.map((c) => c.title)).size).toBe(24);
  });

  it('covers every act and lands each act on its first chapter', () => {
    for (let act = 0 as 0 | 1 | 2 | 3 | 4 | 5; act <= 5; act += 1) {
      const own = chaptersForAct(act);
      expect(own.length).toBeGreaterThan(0);
      expect(firstChapterOfAct(act)).toBe(own[0]);
    }
    expect(chaptersForAct(3)).toHaveLength(5);
    expect(chapterAt(23)).toBe(CHAPTERS[23]);
    expect(() => chapterAt(24)).toThrow(/out of range/);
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
  /* r397 A-3: the hold gesture is driven through the __expHold bridge (the
     same press/step functions the pointer handlers call) — RTL's
     fireEvent.pointerDown does not dispatch real DOM pointer events. The
     contract is unchanged: a full HOLD_MS hold confirms exactly once. */
  it('confirms on a full 1400ms hold', () => {
    const onConfirm = vi.fn();
    render(<HoldSelectionButton label="اضغط مطوّلًا" onConfirm={onConfirm} />);
    const button = screen.getByRole('button');
    const bridge = (button as unknown as { __expHold: { press: () => void; step: (dt: number) => void } }).__expHold;
    act(() => {
      bridge.press();
      bridge.step(HOLD_MS / 2);
    });
    expect(onConfirm).not.toHaveBeenCalled(); // early release must not confirm
    act(() => { bridge.step(HOLD_MS / 2 + 40); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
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

describe('ScribeCursor (the scribe assistant)', () => {
  /* r397 A-3: the assistant nib follows the pointer, LEANS with its motion
     vector and presses into the paper while the pointer is down. It needs a
     fine pointer with motion allowed, so its own matchMedia stub matches the
     hover query while reduced-motion stays off. */
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('hover'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      })),
    );
  });

  it('appears on pointermove and presses into the paper on pointerdown, lifting on pointerup', () => {
    render(<ScribeCursor enabled />);
    expect(document.querySelector('.exp-scribe-cursor')).toBeNull(); // still off-page
    act(() => { window.dispatchEvent(new MouseEvent('pointermove', { clientX: 40, clientY: 60 })); });
    const nib = document.querySelector('.exp-scribe-cursor');
    expect(nib).not.toBeNull();
    expect(nib!.className).not.toContain('is-pressing');
    act(() => { window.dispatchEvent(new MouseEvent('pointerdown')); });
    expect(document.querySelector('.exp-scribe-cursor')!.className).toContain('is-pressing');
    act(() => { window.dispatchEvent(new MouseEvent('pointerup')); });
    expect(document.querySelector('.exp-scribe-cursor')!.className).not.toContain('is-pressing');
  });

  it('hides when the pointer leaves and never renders for disabled tiers', () => {
    const { unmount } = render(<ScribeCursor enabled />);
    act(() => { window.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 10 })); });
    expect(document.querySelector('.exp-scribe-cursor')).not.toBeNull();
    act(() => { document.dispatchEvent(new Event('pointerleave')); });
    expect(document.querySelector('.exp-scribe-cursor')).toBeNull();
    unmount();
    render(<ScribeCursor enabled={false} />);
    act(() => { window.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 10 })); });
    expect(document.querySelector('.exp-scribe-cursor')).toBeNull();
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

  it('opens all 24 chapters and jumps to the one chosen', () => {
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
    expect(items).toHaveLength(24);
    fireEvent.click(items[12]!);
    expect(onChapter).toHaveBeenCalledWith(12);
  });
});
