/** The lecture stage paints glyphs on a dark ink scrim in both themes. */
import { readFileSync } from "fs";
import { join } from "path";
import { ds } from "../design/tokens.generated";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("lecture player stage chrome", () => {
  const source = readFileSync(join(__dirname, "../../app/student/lectures/[lectureId].tsx"), "utf8");

  it("uses the light-on-ink pair, never the dark primary-button ink", () => {
    expect(source).not.toContain("stage.primaryFg");
    expect(source).toContain('const onStage = themeFor("dark").palette.text;');
  });

  it("keeps glyphs readable on the stage ink", () => {
    expect(contrast(ds.dark.text, ds.light.text)).toBeGreaterThanOrEqual(7);
  });
});
