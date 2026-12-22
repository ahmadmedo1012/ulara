import { describe, expect, it } from "@jest/globals";
import { ds } from "@/design/tokens";
import { lectureStagePaint } from "@/features/student/lecture-stage-paint";

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function over(foreground: string, background: string, alpha: number): string {
  const bytes = (hex: string) => hex.slice(1).match(/../g)!.map((c) => parseInt(c, 16));
  const bottom = bytes(background);
  return `#${bytes(foreground).map((c, i) =>
    Math.round(c * alpha + bottom[i] * (1 - alpha)).toString(16).padStart(2, "0")
  ).join("")}`;
}

describe("lecture stage over video", () => {
  it("keeps overlay text, icons and all timeline segments visible on black and white frames", () => {
    const { background, foreground, scrimOpacity, trackOpacity, bufferOpacity, playedOpacity } = lectureStagePaint;
    expect(background).toBe(ds.dark.bg);
    expect(foreground).toBe(ds.dark.text);
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
    for (const frame of ["#000000", "#FFFFFF"]) {
      const scrim = over(background, frame, scrimOpacity);
      const track = over(foreground, scrim, trackOpacity);
      // Buffered and played fills are layered on top of that track.
      const buffer = over(foreground, track, bufferOpacity);
      const played = over(foreground, buffer, playedOpacity);
      expect(contrast(foreground, scrim)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(track, scrim)).toBeGreaterThanOrEqual(3);
      expect(contrast(buffer, scrim)).toBeGreaterThan(contrast(track, scrim));
      expect(contrast(played, scrim)).toBeGreaterThan(contrast(buffer, scrim));
    }
  });
});
