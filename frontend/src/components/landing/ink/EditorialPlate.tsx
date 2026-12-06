import type { ReactNode } from 'react';
import '../../illustrations/ink/ink-plate.css';

export function EditorialPlate({ seed, paths, gold = [], title, children }: { seed: number; paths: readonly string[]; gold?: readonly number[]; title?: string; children?: ReactNode }): JSX.Element {
  const jitter = (index: number) => {
    const x = Math.sin(index * 127.1 + seed * 0.001) * 43758.5453;
    return Math.round((x - Math.floor(x) - 0.5) * 4);
  };
  const decorative = title === undefined;
  const frame = `M${8 + jitter(1)} ${10 + jitter(2)}L${392 + jitter(3)} ${8 + jitter(4)}L${390 + jitter(5)} ${250 + jitter(6)}L${10 + jitter(7)} ${252 + jitter(8)}Z`;
  return (
    <span className="ink-plate" role={decorative ? undefined : 'img'} aria-label={title} aria-hidden={decorative ? true : undefined}>
      <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        {[frame, ...paths].map((d, i) => <path key={i} d={d} className={gold.includes(i - 1) ? 'ink-seal' : undefined} fill="none" strokeWidth={i === 0 ? 2 : 1} />)}
        {Array.from({ length: 8 }, (_, i) => <path key={`h${i}`} d={`M${44 + i * 44 + jitter(i + 9)} 238l${12 + jitter(i + 17)}-8`} fill="none" strokeWidth={1} opacity="0.55" />)}
        {children}
      </svg>
    </span>
  );
}
