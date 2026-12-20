/**
 * AuthSidePanel — the illustrated side panel for the guest auth surfaces
 * (desktop only; hidden below 1024 px).
 *
 * The world shape grammar (arc, blob, dots, ribbon) with honest copy:
 * what the account opens, what it never does. Original ULARA art.
 * Decorative composition; the copy is real (no fake numbers).
 */
import type { ReactNode } from 'react';
import { HeroArt } from './worldArt';
import { useLifeGate } from './life/hooks';

/* r405 · W3 (ember-public) — the honest copy, de-AI'd: «في مكان واحد»
 * retired (banned filler), the em-dash in the privacy line became a
 * comma. Same three truths, same tone, nothing invented. */
const POINTS = [
  { title: 'حساب واحد لكل شيء', body: 'المقررات والجداول والاختبارات والنتائج في حساب واحد.' },
  { title: 'عربية أولًا', body: 'كل شاشة مصمّمة من اليمين إلى اليسار أصلًا.' },
  { title: 'خصوصيتك أمانة', body: 'بياناتك داخل مؤسستك، بلا إعلانات ولا تتبّع.' },
] as const;

export default function AuthSidePanel({ art }: { art?: ReactNode } = {}) {
  /* ONE ambient group for the auth surface: the panel art drifts in
     depth layers while visible (IO + tab + RM gated) */
  const artGate = useLifeGate<HTMLDivElement>(0.4);
  return (
    /* r415: aria-hidden used to wrap the WHOLE aside, hiding the three
     * real selling points («حساب واحد لكل شيء»، «عربية أولًا»، «خصوصيتك
     * أمانة») from screen readers on /auth and /auth/register — the
     * docblock itself says "the copy is real". Only the art and the
     * duplicated brand wordmark (the header already names the product)
     * are decoration; the list is content and is exposed again. */
    <aside className="w2-auth-panel">
      <div className="w2-auth-panel-art" ref={art ? undefined : artGate} aria-hidden="true">
        {art ?? <HeroArt className="w2-auth-panel-svg" />}
      </div>
      <p className="w2-auth-panel-brand" aria-hidden="true">
        أُلارا<i>.</i>
      </p>
      <ul className="w2-auth-panel-list">
        {POINTS.map((p) => (
          <li key={p.title}>
            <b>{p.title}</b>
            <span>{p.body}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
