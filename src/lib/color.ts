/** Small color arithmetic for countdowns, whose color can be anything. */
export const CREAM = "#fbf3e5";
export const DARK = "#231809";
/** What a countdown without its own color uses. */
export const THEME = "#a05c0b";

function channels(hex: string): [number, number, number] {
  const full = hex.length === 4 ? hex.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3") : hex;
  return [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) || 0) as [number, number, number];
}

/** `amount` of `b` stirred into `a`. */
export function mix(a: string, b: string, amount: number): string {
  const x = channels(a);
  const y = channels(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * amount).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1–21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Cream on anything it reads on, dark brown on the rest. */
export function inkOn(hex: string): string {
  return contrast(CREAM, hex) >= 3 ? CREAM : DARK;
}

/** The color itself, darkened only as far as it takes to read on `ground`. */
export function readable(color: string, ground: string, ratio: number): string {
  for (let step = 0; step < 20; step++) {
    const next = mix(color, DARK, step / 20);
    if (contrast(next, ground) >= ratio) return next;
  }
  return DARK;
}
