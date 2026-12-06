/** @vitest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { T0TwinStrip } from '../../src/components/landing/experience/twin/T0Twin';
import { STORY_BEATS } from '../../src/components/landing/experience/story';

describe('T0 twin — server-safe static render (no browser APIs)', () => {
  it('renders the full 24-figure strip to static markup', () => {
    const html = renderToStaticMarkup(<T0TwinStrip />);
    // one figure per story beat
    expect(html.match(/<figure/g)?.length).toBe(STORY_BEATS.length);
    // every beat title is present
    for (const beat of STORY_BEATS) expect(html).toContain(beat.title);
    // the station picker carries 20 buttons
    expect(html.match(/exp-twin-station/g)?.length).toBe(20);
  });
});
