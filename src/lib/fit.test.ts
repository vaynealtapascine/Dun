import { describe, expect, it } from "vitest";
import { DIGIT_HEIGHT, fitColumn, fitLine, type WidthAt } from "./fit";

const line = (digits: number): WidthAt => [25, 100, 151].map((stretch) => ({ stretch, width: (digits * (20 + stretch * 0.5)) / 100 }));
const widthOf = (w: WidthAt, f: { size: number; stretch: number }) => {
  const i = Math.max(1, w.findIndex((x) => x.stretch >= f.stretch));
  const [a, b] = [w[i - 1]!, w[i]!];
  return f.size * (a.width + ((f.stretch - a.stretch) / (b.stretch - a.stretch)) * (b.width - a.width));
};

describe("fitLine", () => {
  it("fills the height and widens the digits to the edges", () => {
    const f = fitLine(line(2), 300, 292);
    expect(f.size * DIGIT_HEIGHT).toBeCloseTo(292);
    expect(widthOf(line(2), f)).toBeCloseTo(300);
  });

  it("gets smaller only once the digits are as narrow as they go", () => {
    const f = fitLine(line(10), 300, 292);
    expect(f.stretch).toBe(25);
    expect(widthOf(line(10), f)).toBeCloseTo(300);
  });

  it("stops at the widest letterforms", () => {
    expect(fitLine(line(1), 5000, 100).stretch).toBe(151);
  });
});

describe("fitColumn", () => {
  it("gives equal lines equal height", () => {
    const [a, b] = fitColumn([line(2), line(2)], 340, 620, 24);
    expect(a!.size).toBeCloseTo(b!.size);
    expect((a!.size + b!.size) * DIGIT_HEIGHT + 24).toBeCloseTo(620);
  });

  it("hands the height four-digit hours can't use to the other lines", () => {
    const fits = fitColumn([line(4), line(2), line(2)], 340, 900, 24);
    expect(fits[0]!.size).toBeLessThan(fits[1]!.size);
    expect(fits.reduce((h, f) => h + f.size * DIGIT_HEIGHT, 48)).toBeCloseTo(900);
  });
});
