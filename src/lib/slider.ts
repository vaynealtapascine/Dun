/**
 * The New timer button drags out into a slider. Minutes up to ten get half the
 * track, one at a time; five-minute steps to an hour share the rest. The far
 * left is a way out that starts nothing.
 */
const ZERO = 0.086;
const TEN = 0.5;
const HOUR = 0.913;

/** Labels along the track. */
export const MARKS = [5, 10, 30, 60] as const;

/** Minutes for a point along the track (0 to 1); 0 means cancel. */
export function minutesAt(fraction: number): number {
  if (fraction <= TEN) return Math.max(0, Math.round(((fraction - ZERO) / (TEN - ZERO)) * 10));
  return Math.min(60, 10 + 5 * Math.round(((fraction - TEN) / (HOUR - TEN)) * 10));
}

/** Where a number of minutes sits along the track. */
export function fractionOf(minutes: number): number {
  return minutes <= 10 ? ZERO + (minutes / 10) * (TEN - ZERO) : TEN + ((minutes - 10) / 50) * (HOUR - TEN);
}
