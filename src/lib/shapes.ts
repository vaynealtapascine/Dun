/**
 * Material's soft-pointed shapes ("sunny", "cookie") as an SVG path in a
 * 0 0 100 100 box: a circle whose radius rises and falls `points` times.
 */
export function cookiePath(points: number, depth: number): string {
  const steps = Math.max(48, points * 12);
  const mid = 50 / (1 + depth);
  const at = (i: number) => {
    const a = (i / steps) * 2 * Math.PI - Math.PI / 2;
    const r = mid * (1 + depth * Math.cos((i / steps) * points * 2 * Math.PI));
    return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M${Array.from({ length: steps }, (_, i) => at(i)).join("L")}Z`;
}
