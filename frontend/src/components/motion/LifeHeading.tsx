/**
 * LifeHeading — word-level kinetic heading (P3 typographic life, lane 1).
 *
 * THE ARABIC RULE (non-negotiable, brief §5): text is split by WORD only —
 * never by letter. Word spans keep the joining/shaping INSIDE the word
 * intact (a word is atomic; inline-block around a whole word is safe).
 * Separators (spaces, punctuation, Arabic ٪، ؟ …) stay as plain text
 * nodes so wrapping and shaping behave exactly like un-split text.
 *
 * Physics: words rise with the contract's `gentle` spring and the capped
 * stagger (`--life-stagger` / `--life-stagger-max`) via staggerIn().
 * Reduced motion: plain text — no wrappers are ever added, so screen
 * readers and selection always see the original string (an aria-label
 * guards the split form too).
 *
 * Consumed by lanes 2/3 for display headings; the lab exhibits it.
 */
import { useEffect, useRef, type Ref } from 'react';
import { reducedMotion, revealOnce, staggerIn } from '../../lib/life/life';

export type LifeHeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';

type LifeHeadingProps = {
  as?: LifeHeadingTag;
  children: string;
  className?: string;
  /** 'mount' (default) animates immediately; 'view' waits for the viewport. */
  when?: 'mount' | 'view';
  /** Override the spring used for the word rise. */
  spring?: 'gentle' | 'snappy' | 'lively';
};

type Segment = { text: string; wordLike: boolean };

function segmentWords(text: string): Segment[] {
  const Ctor = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (typeof Ctor === 'function') {
    try {
      const seg = new Ctor('ar', { granularity: 'word' });
      return Array.from(seg.segment(text), (s) => ({
        text: s.segment,
        wordLike: Boolean(s.isWordLike),
      }));
    } catch {
      // fall through to the whitespace fallback
    }
  }
  // Fallback: split on whitespace, keep separators visible.
  return text
    .split(/(\s+)/)
    .filter((s) => s.length > 0)
    .map((s) => ({ text: s, wordLike: /\S/.test(s) }));
}

export function LifeHeading({
  as = 'h2',
  children,
  className,
  when = 'mount',
  spring = 'gentle',
}: LifeHeadingProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;

    const words = segmentWords(children);
    const frag = document.createDocumentFragment();
    const spans: HTMLElement[] = [];
    for (const seg of words) {
      if (seg.wordLike) {
        const span = document.createElement('span');
        span.textContent = seg.text;
        span.setAttribute('aria-hidden', 'true');
        span.className = 'life-word';
        span.style.opacity = '0';
        frag.append(span);
        spans.push(span);
      } else {
        frag.append(document.createTextNode(seg.text));
      }
    }
    if (!spans.length) return;

    el.setAttribute('aria-label', children);
    el.replaceChildren(frag);
    const run = () => void staggerIn(spans, spring);
    if (when === 'view') {
      return revealOnce([el], run);
    }
    run();
    return undefined;
  }, [children, when, spring]);

  const Tag = as as 'h2';
  return (
    <Tag ref={ref as unknown as Ref<HTMLHeadingElement>} className={className}>
      {children}
    </Tag>
  );
}
