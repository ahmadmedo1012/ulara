/** Today's session is on top, and it opens while the list is on screen. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { TrainerSessions } from '../../src/components/institutional/TrainerSessions';

const session = (id: string, startsAt: string) => ({
  id, startsAt, endsAt: startsAt, room: null, link: null, topic: id, cancelledAt: null, facility: null,
});

describe('trainer sessions', () => {
  afterEach(() => vi.useRealTimers());

  it('lists today first and offers the roll call once it opens', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-09T08:29:30Z'));
    render(<TrainerSessions sessions={[
      session('أقدم', '2026-03-01T09:00:00Z'),
      session('أمس', '2026-03-08T09:00:00Z'),
      session('اليوم', '2026-03-09T09:00:00Z'),
      session('غدا', '2026-03-10T09:00:00Z'),
    ] as never} />);
    const order = screen.getAllByRole('listitem').map((li) => li.textContent!.match(/اليوم|غدا|أمس|أقدم/)![0]);
    expect(order).toEqual(['اليوم', 'غدا', 'أمس', 'أقدم']);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
