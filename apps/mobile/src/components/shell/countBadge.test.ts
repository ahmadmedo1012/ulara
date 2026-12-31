import { countBadgeSeat } from "./countBadge";

/* AFTER run 52872477767: the badge covered most of the bell. */
test("a count badge covers only the icon's trailing top corner", () => {
  for (const size of [20, 22]) {
    const seat = countBadgeSeat(size);
    expect(size - (seat.start as number)).toBe(6);
    expect(size - (seat.bottom as number)).toBe(8);
    expect(seat.top).toBeUndefined();
  }
});
