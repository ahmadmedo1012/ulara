import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';

/** The r397 radius scale (tokens --r-xs … --r-full). The r319 sheet-era
 *  square grammar (radius 0) is retired; every surface radius must sit on
 *  this scale, never an off-scale literal. Keep in step with
 *  src/styles/tokens/tokens.generated.css.
 *  r397 sync (design-tokens.json `radius`): the r369-era rungs 18/22 are
 *  gone — the shipped canon is 8/10/14/16/20/24/28/9999 ("crisp cards
 *  14/20, pills 9999" per the radius $doc). The 20px card failures the
 *  r319 shell-chrome journey reported were this stale fixture, not
 *  markup drift: the calendar cards ride --r-xl = 20px, on the scale. */
export const R369_RADII = ['8px', '10px', '14px', '16px', '20px', '24px', '28px', '9999px', '999px'] as const;
// '999px' — the WORLD contract's pill rung (--w-r-pill, world-contract.css
// is byte-pinned across the four lanes). The world sheet retargets the
// shared chip/seat surfaces onto it, so a pill on a world surface
// measures 999px while a legacy --r-full circle still measures 9999px.
// Both are contract values; neither is an off-scale literal.

/** Pin a surface to its declared rung, not to a list from a retired palette.
 * A missing token, off-scale literal, or wrong live rung fails the test. */
export async function expectRadiusToken(locator: Locator, token: `--${string}`) {
  const radius = await locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name).trim(), token);
  expect(radius, `${token} must resolve to a declared radius`).toMatch(/^\d+(?:\.\d+)?px$/);
  await expect(locator).toHaveCSS('border-radius', radius);
}
