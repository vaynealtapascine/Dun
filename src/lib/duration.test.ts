import { describe, expect, it } from "vitest";
import { formatCountdown, formatReady, formatShort, timerName } from "./duration";

describe("formatCountdown", () => {
  it.each([
    [0, "0:00"],
    [1, "0:01"],
    [999, "0:01"],
    [1000, "0:01"],
    [59_001, "1:00"],
    [245_000, "4:05"],
    [3_600_000, "1:00:00"],
    [3_723_000, "1:02:03"],
    // Hours run on past a day, up to four digits.
    [86_400_000, "24:00:00"],
    [90_061_000, "25:01:01"],
    [1234 * 3_600_000 + 336_000, "1234:05:36"],
    [9999 * 3_600_000 + 3_599_000, "9999:59:59"],
    [-65_000, "-1:05"],
    // Elapsed time rounds down: no sign until a whole second has passed.
    [-999, "0:00"],
    [-1_000, "-0:01"],
    [-65_999, "-1:05"],
    [-90_061_000, "-25:01:01"],
  ])("%d ms -> %s", (ms, expected) => {
    expect(formatCountdown(ms)).toBe(expected);
  });
});

describe("formatShort", () => {
  it.each([
    [0, "0m"],
    [15_000, "15s"],
    [45 * 60_000, "45m"],
    [90 * 60_000, "1h 30m"],
    [2 * 3_600_000, "2h"],
    [(2 * 24 + 4) * 3_600_000 + 15 * 60_000, "2d 4h"],
  ])("%d ms -> %s", (ms, expected) => {
    expect(formatShort(ms)).toBe(expected);
  });
});

it("names unnamed timers with their exact duration, including seconds", () => {
  expect(timerName(15_000)).toBe("15s timer");
  expect(timerName(65_000)).toBe("1m 5s timer");
  expect(timerName(3_661_000)).toBe("1h 1m 1s timer");
});

describe("formatReady", () => {
  it.each([
    [30_000, "00:00:", "30"],
    [180_000, "00:", "03:00"],
    [5 * 3_600_000, "", "05:00:00"],
    [9999 * 3_600_000, "", "9999:00:00"],
    [0, "00:00:", "00"],
  ])("%d ms -> %s|%s", (ms, empty, set) => {
    expect(formatReady(ms)).toEqual({ empty, set });
  });
});
