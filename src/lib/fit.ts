/**
 * Fits a time into a box by changing the width of the letterforms before their
 * size, so the digits always fill the height they are given when they can.
 */
export type WidthAt = { stretch: number; width: number }[];
export type Fit = { size: number; stretch: number };

/** Height of a digit relative to its font size, in Google Sans Flex. */
export const DIGIT_HEIGHT = 0.716;

/**
 * `widths` lists the line's width per pixel of font size at rising stretches.
 * Every digit is equally wide (tabular figures), so they hold for any time
 * with the same number of digits and nothing shifts as it counts.
 */
export function fitLine(widths: WidthAt, maxWidth: number, maxHeight: number): Fit {
  const size = Math.max(1, maxHeight / DIGIT_HEIGHT);
  const want = maxWidth / size;
  const first = widths[0]!;
  const last = widths[widths.length - 1]!;
  if (want <= first.width) return { size: Math.max(1, maxWidth / first.width), stretch: first.stretch };
  if (want >= last.width) return { size, stretch: last.stretch };
  const i = widths.findIndex((w) => w.width >= want);
  const a = widths[i - 1]!;
  const b = widths[i]!;
  return { size, stretch: a.stretch + ((want - a.width) / (b.width - a.width)) * (b.stretch - a.stretch) };
}

/**
 * Shares a column between lines. A line too wide to use its full share (four
 * digits of hours) takes only the height it can fill; the rest split what's
 * left evenly.
 */
export function fitColumn(lines: WidthAt[], maxWidth: number, maxHeight: number, gap: number): Fit[] {
  const room = maxHeight - gap * (lines.length - 1);
  const tallest = lines.map((w) => (maxWidth / w[0]!.width) * DIGIT_HEIGHT);
  const share = new Array<number>(lines.length).fill(0);
  let left = room;
  let open = lines.map((_, i) => i);
  for (;;) {
    const even = left / Math.max(1, open.length);
    const short = open.filter((i) => tallest[i]! < even);
    if (short.length === 0) {
      for (const i of open) share[i] = even;
      break;
    }
    for (const i of short) {
      share[i] = tallest[i]!;
      left -= tallest[i]!;
    }
    open = open.filter((i) => !short.includes(i));
    if (open.length === 0) break;
  }
  return lines.map((w, i) => fitLine(w, maxWidth, share[i]!));
}

const STEPS = [25, 40, 60, 80, 100, 125, 151];
const cache = new Map<string, WidthAt>();

/** Measures a time's shape ("0:00") in the real font, once per shape. */
export function widthsOf(text: string): WidthAt {
  const shape = text.replace(/\d/g, "0");
  const known = cache.get(shape);
  if (known) return known;
  const span = document.createElement("span");
  span.className = "digits";
  span.textContent = shape;
  span.style.cssText = "position:absolute;visibility:hidden;font-size:100px";
  document.body.append(span);
  const widths = STEPS.map((stretch) => {
    span.style.fontStretch = `${stretch}%`;
    return { stretch, width: span.getBoundingClientRect().width / 100 };
  });
  span.remove();
  // Until the font has loaded these are a fallback's widths; don't keep them.
  if (document.fonts.check('800 16px "Google Sans Flex"')) cache.set(shape, widths);
  return widths;
}

const lineCache = new Map<string, number>();

/** A line of ordinary text's width per pixel of font size. */
export function textWidth(text: string, weight: number, stretch: number): number {
  const key = `${weight}/${stretch}/${text}`;
  const known = lineCache.get(key);
  if (known !== undefined) return known;
  const span = document.createElement("span");
  span.textContent = text;
  span.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${weight} 100px "Google Sans Flex",sans-serif;font-stretch:${stretch}%;font-variation-settings:"ROND" 100;font-variant-numeric:lining-nums tabular-nums`;
  document.body.append(span);
  const width = span.getBoundingClientRect().width / 100;
  span.remove();
  if (document.fonts.check(`${weight} 16px "Google Sans Flex"`)) {
    if (lineCache.size > 500) lineCache.clear();
    lineCache.set(key, width);
  }
  return width;
}
