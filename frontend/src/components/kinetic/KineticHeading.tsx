/**
 * KineticHeading — r420 P5 (impeccable): big Arabic display headings
 * whose words rise in sequence when scrolled into view, in the
 * paper/ink/amber public language.
 *
 * Two contracts live here:
 *  1. No orphan punctuation. A trailing «. ، ؛ ؟ !» (or a punctuation
 *     TOKEN standing alone, the shape a segmenter produces) is bound
 *     to the last word inside ONE nowrap span, so final punctuation
 *     can never wrap onto its own line. The split is a plain
 *     whitespace split — Intl.Segmenter word segments are never
 *     trusted alone (they hand punctuation back as its own segment).
 *  2. Motion honesty. Words start hidden and rise when the heading
 *     enters the viewport (IntersectionObserver, once); under
 *     `prefers-reduced-motion` the CSS retires the animation and
 *     every word is simply present. Without IntersectionObserver
 *     support the heading is visible immediately.
 *
 * The words stay real text nodes (no aria-hidden fanfare), so the
 * heading's accessible name is the sentence itself, unchanged.
 */
import { Fragment, cloneElement, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import '../../styles/public/kinetic.css';

/** Trailing sentence punctuation bound to the last word. */
const TRAILING_PUNCT = /[.!؟?،؛:…]+$/;
/** A token made of punctuation only — merges into its predecessor. */
const PUNCT_ONLY_TOKEN = /^[.!؟?،؛:…»"«'()[\]{}]+$/;

/**
 * Split a heading into display words with orphan punctuation bound.
 * «هذه الصفحة تغيّبت عن الحضور.» → last word «الحضور.»; a lone «.»
 * token («الحضور .») merges back onto «الحضور».
 */
export function splitKineticWords(text: string): string[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const words: string[] = [];
  for (const token of tokens) {
    if (PUNCT_ONLY_TOKEN.test(token) && words.length > 0) {
      words[words.length - 1] += token;
    } else {
      words.push(token);
    }
  }
  // The bind is structural (punctuation already inside the word span),
  // but keep the invariant explicit for any future token shape: a
  // trailing run can never become its own entry.
  if (words.length > 1) {
    const last = words[words.length - 1]!;
    if (TRAILING_PUNCT.test(last) && PUNCT_ONLY_TOKEN.test(last)) {
      words[words.length - 2] += last;
      words.pop();
    }
  }
  return words;
}

interface KineticHeadingProps {
  /** Plain-string contract (every existing caller). */
  text?: string;
  /** r424-a · A9 — rich contract: authored nodes (an <Em> seat, a
   * pinned break) keep their shape; only their TEXT nodes are
   * word-split, in document order, so Em titles on the public
   * sheets rise word-by-word like the string heads do. Element
   * wrappers are cloned, never flattened — the Em underline svg
   * and its inline-block box survive untouched. */
  children?: ReactNode;
  /** Extra class on the wrapper (e.g. the cinematic auth seat). */
  className?: string;
}

/** Word-split a rich heading tree in place: text leaves become
 *  .kh-word tiles (stagger index carried across element borders),
 *  leading/trailing spaces at element seams survive as real text
 *  nodes, whitespace-only leaves pass through verbatim. */
function kineticize(node: ReactNode, counter: { n: number }): ReactNode {
  if (typeof node === 'string') {
    if (!node.trim()) return node;
    const words = splitKineticWords(node);
    const tiles = words.map((word) => {
      const i = counter.n++;
      return (
        <span key={`${i}-${word}`} className="kh-word" style={{ '--kh-i': i } as React.CSSProperties}>
          {word}
        </span>
      );
    });
    return (
      <>
        {/^\s/.test(node) ? ' ' : null}
        {tiles.flatMap((tile, i) => (i > 0 ? [' ', tile] : [tile]))}
        {/\s$/.test(node) ? ' ' : null}
      </>
    );
  }
  if (Array.isArray(node)) {
    return node.map((child, i) => (
      <Fragment key={i}>{kineticize(child, counter)}</Fragment>
    ));
  }
  if (isValidElement(node)) {
    const inner = (node.props as { children?: ReactNode }).children;
    return cloneElement(node, undefined, kineticize(inner, counter));
  }
  return node;
}

export function KineticHeading({ text, children, className }: KineticHeadingProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        /* r437 — the rise must play in the FINAL face, never swap
           mid-rise: the reveal waits for the pending font loads
           (raced with a cap, so a stalled face can never freeze the
           heading hidden). On the fast paths (fonts settled before
           hydration, reduced motion, no Fonts API) this resolves on
           the spot and the IO timing is unchanged. */
        const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
        if (!fonts || fonts.status === 'loaded') {
          setInView(true);
          return;
        }
        let settled = false;
        const go = () => {
          if (settled) return;
          settled = true;
          setInView(true);
        };
        fonts.ready.then(go, go);
        window.setTimeout(go, 1500);
      },
      /* r424-a · A3 — pre-trigger: the rise begins as the heading's
         foot crosses the viewport's lower fifth, so the word-rise
         is underway when the eye arrives instead of starting cold
         at 20% visibility. */
      { threshold: 0.15, rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView]);

  const words = text !== undefined ? splitKineticWords(text) : null;
  return (
    <span ref={ref} className={`kh${inView ? ' is-in' : ''}${className ? ` ${className}` : ''}`}>
      {words === null
        ? kineticize(children, { n: 0 })
        : words.map((word, i) => (
        <Fragment key={`${i}-${word}`}>
          {i > 0 ? ' ' : null}
          <span className="kh-word" style={{ '--kh-i': i } as React.CSSProperties}>
            {word}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
