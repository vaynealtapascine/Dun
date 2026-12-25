import { expect, it } from "vitest";
import { fractionOf, MARKS, minutesAt } from "./slider";

it("puts each step where its own mark is", () => {
  for (const m of [0, 1, 2, 9, 10, 15, 45, ...MARKS]) expect(minutesAt(fractionOf(m))).toBe(m);
});

it("cancels at the far left and stops at an hour", () => {
  expect(minutesAt(-0.5)).toBe(0);
  expect(minutesAt(0.05)).toBe(0);
  expect(minutesAt(1.4)).toBe(60);
});

it("moves by single minutes to ten, then by fives, never backwards", () => {
  const seen = new Set<number>();
  let last = 0;
  for (let f = 0; f <= 1; f += 0.001) {
    const m = minutesAt(f);
    expect(m).toBeGreaterThanOrEqual(last);
    seen.add((last = m));
  }
  expect([...seen]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
});
