/**
 * index.ts — the brand system's single public surface.
 *
 * Exports EXACTLY the frozen contract (the parallel work packages code
 * against this module):
 *
 *   export type LogoVariant = 'lockup' | 'mark' | 'wordmark' | 'stacked';
 *   export type LogoTone = 'auto' | 'ink' | 'paper' | 'mono' | 'royal' | 'sienna';
 *   export function Logo(props: {
 *     variant?: LogoVariant;   // default 'lockup' (RTL: mark right, wordmark left)
 *     size?: number;           // mark height in px; lockup scales from it
 *     tone?: LogoTone;         // auto = currentColor + var(--gold) star
 *     className?: string;
 *     animated?: boolean;      // the U draws, the star pops in (+ live: breathing)
 *   }): React.JSX.Element;
 *
 * Implementation lives in ./Logo (JSX needs .tsx); everything else —
 * the U-vessel + star geometry, lockup composition, wordmark outlines
 * — is internal to frontend/src/brand.
 */
export type { LogoVariant, LogoTone } from './Logo';
export { Logo } from './Logo';
