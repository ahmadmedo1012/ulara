/**
 * WordBlurText — the reference's word reveal (plan §2.3-2), Arabic-safe:
 * the sentence is split ONLY at spaces (never inside a word — Arabic
 * shaping must stay whole), each word a connected inline-block that
 * fades from `blur(8px) / translateY(6px)` to nothing with a 30ms
 * stagger, once the parent's `.is-in` lands (the shared reveal engine).
 *
 * The full sentence rides `.sr-only` for screen readers; the word spans
 * are aria-hidden. Words carry `padding-inline/margin-inline` offsets so
 * the blur never clips the outer glyphs.
 */
import { Fragment } from 'react';

type Props = {
  text: string;
  as?: 'h2' | 'p' | 'span';
  className?: string;
  id?: string;
  /** base delay (ms) before the first word begins */
  from?: number;
};

export default function WordBlurText({ text, as = 'span', className = '', id, from = 60 }: Props) {
  const Tag = as;
  return (
    <Tag id={id} className={`andrew-wbt andrew-reveal ${className}`.trim()}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <Fragment key={`${word}-${i}`}>
            <span className="andrew-wbt-w" style={{ transitionDelay: `${from + i * 30}ms` }}>
              {word}
            </span>{' '}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
