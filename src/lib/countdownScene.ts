/**
 * The four full-screen looks of a countdown, as plain lists of shapes and
 * text. The screen and the shared picture are drawn from the same list, so
 * what you share is what you saw.
 */
import type { CountPart } from "./countdown";
import { unitLabel } from "./countdown";
import { CREAM, DARK, inkOn, mix, readable } from "./color";
import { DIGIT_HEIGHT, fitColumn, fitLine, type WidthAt } from "./fit";
import { cookiePath } from "./shapes";

export const LOOKS = ["bloom", "poster", "days", "horizon"] as const;
export type Look = (typeof LOOKS)[number];

export type SceneNode =
  | { kind: "path"; d: string; fill: string; opacity?: number; x: number; y: number; scale: number }
  | { kind: "text"; text: string; x: number; y: number; size: number; fill: string; opacity?: number; weight: number; stretch: number; anchor: "start" | "middle"; emoji?: boolean };
export type Scene = { width: number; height: number; background: string; nodes: SceneNode[] };

export type SceneInput = {
  width: number;
  height: number;
  /** Room to keep clear at the top (a camera cutout). */
  top?: number;
  title: string;
  caption: string;
  icon: string | null;
  color: string;
  parts: CountPart[];
  /** The day has come. */
  today: boolean;
  /** Counting up rather than down. */
  since: boolean;
  /** How many of what the days look shows. */
  tally: number;
};

export type Measure = {
  /** A time's width per pixel of size at rising stretches; see fit.ts. */
  digits: (text: string) => WidthAt;
  /** A line of text's width per pixel of size. */
  text: (text: string, weight: number, stretch: number) => number;
};

const TITLE = { weight: 750, stretch: 103 };
const BODY = { weight: 500, stretch: 100 };
const PALETTE = ["#fbf3e5", "#f6c1b2", "#ffe8bd", "#fbf3e5", "#e3a234", "#f6c1b2", "#fbf3e5", "#e59781"];
/** Points and depth of each row's shape. */
const FORMS: [number, number][] = [[10, 0.055], [4, 0.13], [6, 0.09], [1, 0], [5, 0.12], [8, 0.08], [3, 0.12], [12, 0.05]];

export function isEmoji(icon: string): boolean {
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(icon);
}

/** Emoji without the request for a color picture, so the one-color font draws them. */
export const plainEmoji = (icon: string) => icon.replace(/\ufe0f/g, "");

/** Breaks a name over at most `lines` lines, shortening the last if it must. */
export function wrap(text: string, width: number, lines: number, measure: (t: string) => number): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const [i, word] of words.entries()) {
    const next = line ? `${line} ${word}` : word;
    if (!line || measure(next) <= width) { line = next; continue; }
    if (out.length === lines - 1) { line = `${line} ${words.slice(i).join(" ")}`; break; }
    out.push(line);
    line = word;
  }
  if (measure(line) > width) {
    while (line && measure(`${line}…`) > width) line = line.slice(0, -1);
    line = `${line.trimEnd()}…`;
  }
  out.push(line);
  return out;
}

export function composeScene(look: Look, input: SceneInput, measure: Measure): Scene {
  const { width: w, height: h, color, today } = input;
  const wide = w > h;
  const u = wide ? Math.min(w / 1280, h / 800) : Math.min(w / 390, h / 844);
  const nodes: SceneNode[] = [];

  const cookie = (x: number, y: number, size: number, points: number, fill: string, opacity = 1, depth = 0.055) =>
    nodes.push({ kind: "path", d: cookiePath(points, depth), x, y, scale: size / 100, fill, opacity });
  const text = (value: string, x: number, y: number, size: number, fill: string, style: { weight: number; stretch: number } = BODY, anchor: "start" | "middle" = "start") => {
    if (value) nodes.push({ kind: "text", text: value, x, y, size, fill, anchor, ...style });
  };
  /** Draws the icon with its top at `y`; returns whether there was one. */
  const icon = (x: number, y: number, size: number, fill: string, anchor: "start" | "middle" = "start") => {
    if (!input.icon) return false;
    if (isEmoji(input.icon)) nodes.push({ kind: "text", text: plainEmoji(input.icon), x, y: y + size * 0.93, size, fill, anchor, weight: 700, stretch: 100, emoji: true });
    else text(input.icon, x, y + size * 0.8, size * 0.8, fill, TITLE, anchor);
    return true;
  };
  const name = (size: number, width: number, lines: number) =>
    wrap(input.title, width / size, lines, (t) => measure.text(t, TITLE.weight, TITLE.stretch));

  /** Each unit as "7w", at most `rows` lines; the smallest units double up. */
  const short = (rows: number): string[] => {
    if (today) return ["Today"];
    const units = input.parts.map((p) => `${p.value}${unitLabel(p.unit, p.value, false)}`);
    const per = Math.ceil(units.length / rows);
    const out: string[] = [];
    for (let end = units.length; end > 0; end -= per) out.unshift(units.slice(Math.max(0, end - per), end).join(" "));
    return out;
  };
  /** Lines as large as the box allows, centered in it. */
  const digits = (lines: string[], box: { x: number; y: number; width: number; height: number }, gap: number, fill: string) => {
    const widths = lines.map(measure.digits);
    // A "y" hangs a fifth of its size below the line; leave it somewhere to hang.
    const hang = (size: number, i: number) => (lines[i]!.includes("y") ? size * 0.21 : 0);
    let fits = fitColumn(widths, box.width, box.height, gap);
    for (let pass = 0; pass < 3; pass++) {
      const room = fits.reduce((sum, f, i) => sum + hang(f.size, i), 0);
      fits = fitColumn(widths, box.width, box.height - room, gap);
    }
    const tall = fits.reduce((sum, f, i) => sum + f.size * DIGIT_HEIGHT + hang(f.size, i), gap * (lines.length - 1));
    let y = box.y + Math.max(0, box.height - tall) / 2;
    lines.forEach((line, i) => {
      const fit = fits[i]!;
      y += fit.size * DIGIT_HEIGHT;
      text(line, box.x + box.width / 2, y, fit.size, fill, { weight: 800, stretch: fit.stretch }, "middle");
      y += gap + hang(fit.size, i);
    });
  };
  /** One line, no bigger than asked. */
  const reading = (line: string, x: number, baseline: number, size: number, width: number, fill: string, anchor: "start" | "middle") => {
    const fit = fitLine(measure.digits(line), width, size * DIGIT_HEIGHT);
    text(line, x, baseline, fit.size, fill, { weight: 800, stretch: Math.min(103, fit.stretch) }, anchor);
  };
  const confetti = (skip: { x: number; y: number; r: number }, colors: string[]) => {
    // Evenly strewn, never the same twice in a row, and always in the same places.
    for (let i = 0; i < 40; i++) {
      const x = ((i * 0.618034) % 1) * w;
      const y = (((i + 0.5) / 40 + (i % 3) * 0.05) % 1) * h;
      const size = (14 + ((i * 7) % 5) * 6) * u * (wide ? 1.7 : 1);
      if (Math.hypot(x - skip.x, y - skip.y) < skip.r + size * 0.8) continue;
      const [points, depth] = FORMS[i % FORMS.length]!;
      cookie(x - size / 2, y - size / 2, size, points, colors[i % colors.length]!, 1, depth);
    }
  };

  if (look === "bloom") {
    const ink = inkOn(color);
    const petal = readable(color, CREAM, 3.2);
    const size = wide ? 640 * u : 372 * u;
    const cx = wide ? w / 2 - 250 * u : w / 2;
    const cy = wide ? h / 2 : h / 2 - 50 * u;
    const k = size / 372;
    const party = today ? ["#f6c1b2", "#ffe8bd", "#e3a234", mix(color, CREAM, 0.35)] : null;
    if (wide) {
      cookie(w - 420 * u, -180 * u, 620 * u, 10, CREAM, 0.14);
      cookie(-240 * u, h - 330 * u, 620 * u, 8, CREAM, 0.14);
    } else {
      cookie(w - 159 * u, -41 * u, 250 * u, 10, CREAM, 0.14);
      cookie(-126 * u, h - 194 * u, 300 * u, 8, CREAM, 0.14);
    }
    if (party) confetti({ x: cx, y: cy, r: size / 2 }, party);
    cookie(cx - size / 2, cy - size / 2, size, 10, CREAM);
    const has = icon(cx, cy - 140 * k, 54 * k, petal, "middle");
    const long = !today && input.parts.length <= 3;
    const lines = today ? ["Today"] : long ? input.parts.map((p) => `${p.value} ${unitLabel(p.unit, p.value, true)}`) : short(3);
    const room = (has ? 190 : 230) * k;
    const each = Math.min((today ? 92 : 58) * k, room / lines.length / 1.13,
      ...lines.map((l) => ((lines.length > 2 ? 268 : 292) * k) / measure.text(l, 800, 103)));
    const block = each * 1.13 * (lines.length - 1) + each * DIGIT_HEIGHT;
    let y = cy + (has ? 26 * k : 0) - block / 2 + each * DIGIT_HEIGHT;
    for (const line of lines) { text(line, cx, y, each, petal, { weight: 800, stretch: 103 }, "middle"); y += each * 1.13; }
    if (wide) {
      const x = cx + size / 2 + 64 * u;
      const rows = name(56 * u, w - x - 56 * u, 3);
      let base = h / 2 - ((rows.length - 1) * 66 * u) / 2 + 6 * u;
      for (const row of rows) { text(row, x, base, 56 * u, ink, TITLE); base += 66 * u; }
      text(input.caption, x, base - 16 * u, 24 * u, ink);
    } else {
      const rows = name(34 * u, w - 44 * u, 2);
      let base = cy + size / 2 + 62 * u;
      for (const row of rows) { text(row, w / 2, base, 34 * u, ink, TITLE, "middle"); base += 40 * u; }
      text(input.caption, w / 2, base - 6 * u, 17 * u, ink, BODY, "middle");
    }
    return { width: w, height: h, background: color, nodes };
  }

  if (look === "poster") {
    const background = input.since ? mix(CREAM, color, 0.24) : CREAM;
    const ink = readable(color, background, 4.5);
    const m = (wide ? 48 : 20) * u;
    const lines = short(wide ? (input.parts.length > 3 ? 2 : 1) : 4);
    const gap = 14 * u;
    if (wide) {
      const foot = h - 48 * u;
      const has = icon(m, foot - 62 * u, 62 * u, ink);
      const x = has ? m + 84 * u : m;
      text(name(44 * u, w - x - m, 1)[0]!, x, foot - 32 * u, 44 * u, ink, TITLE);
      text(input.caption, x, foot, 22 * u, ink);
      digits(lines, { x: m, y: m, width: w - 2 * m, height: foot - 110 * u - m }, gap, ink);
    } else {
      const top = 40 * u + (input.top ?? 0);
      const has = icon(m, top + 4 * u, 36 * u, ink);
      const x = has ? m + 50 * u : m;
      text(name(26 * u, w - x - 84 * u, 1)[0]!, x, top + 22 * u, 26 * u, ink, TITLE);
      text(input.caption, x, top + 46 * u, 15 * u, ink);
      digits(lines, { x: m, y: top + 88 * u, width: w - 2 * m, height: h - top - 122 * u }, gap, ink);
    }
    return { width: w, height: h, background, nodes };
  }

  if (look === "days") {
    const background = mix(color, DARK, 0.5);
    const box = wide
      ? { x: w * 0.44, y: 90 * u, width: w * 0.56 - 72 * u, height: h - 180 * u }
      : { x: 22 * u, y: 152 * u + (input.top ?? 0), width: w - 44 * u, height: h - 316 * u - (input.top ?? 0) };
    const count = Math.max(1, today ? 49 : input.tally);
    // A week across, or as many more as it takes for every day to fit.
    let columns = 7;
    while (columns < 200 && Math.ceil(count / columns) * (box.width / columns) > box.height) columns += 1;
    const step = Math.min(box.width / columns, (wide ? 96 : 50.5) * u);
    const left = wide ? box.x + (box.width - step * columns) / 2 : box.x;
    const top = wide ? box.y + (box.height - step * Math.ceil(count / columns)) / 2 : box.y;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / columns);
      const [points, depth] = FORMS[row % FORMS.length]!;
      const size = step * 0.86;
      cookie(left + (i % columns) * step + (step - size) / 2, top + row * step + (step - size) / 2, size, points, PALETTE[row % PALETTE.length]!, 1, depth);
    }
    const lines = short(input.parts.length > 3 ? 2 : 1);
    if (wide) {
      const m = 56 * u;
      const col = box.x - m - 48 * u;
      const rows = name(48 * u, col, 3);
      const start = h - 300 * u - (rows.length - 1) * 56 * u;
      icon(m, start - 118 * u, 64 * u, "#ffe8bd");
      rows.forEach((row, i) => text(row, m, start + i * 56 * u, 48 * u, CREAM, TITLE));
      text(input.caption, m, h - 262 * u, 22 * u, "#ffe8bd");
      lines.forEach((line, i) => reading(line, m, h - 76 * u - (lines.length - 1 - i) * 100 * u, (lines.length > 1 ? 86 : 190) * u, col, CREAM, "start"));
    } else {
      const top = 34 * u + (input.top ?? 0);
      const has = icon(22 * u, top + 4 * u, 42 * u, "#ffe8bd");
      const x = has ? 78 * u : 22 * u;
      const title = name(30 * u, w - x - 80 * u, 1)[0]!;
      text(title, x, top + 24 * u, 30 * u, CREAM, TITLE);
      text(input.caption, x, top + 50 * u, 17 * u, "#ffe8bd");
      lines.forEach((line, i) => reading(line, 22 * u, h - 46 * u - (lines.length - 1 - i) * 66 * u, (lines.length > 1 ? 58 : 118) * u, w - 44 * u, CREAM, "start"));
    }
    return { width: w, height: h, background, nodes };
  }

  // Horizon: a sun setting behind waves of the countdown's color.
  const near = mix(color, DARK, 0.4);
  const ink = inkOn(near);
  const wave = (y: number, swell: number, crests: number, phase: number, fill: string, opacity = 1) => {
    const points = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60;
      return `${(t * w).toFixed(1)} ${(y + Math.sin(t * crests * 2 * Math.PI + phase) * swell).toFixed(1)}`;
    });
    nodes.push({ kind: "path", d: `M${points.join("L")}L${w} ${h}L0 ${h}Z`, fill, opacity, x: 0, y: 0, scale: 1 });
  };
  const line = short(1)[0]!;
  if (wide) {
    const x = (v: number) => w / 2 + (v - 640) * u;
    const y = (v: number) => h - (800 - v) * u;
    cookie(x(210), y(-60), 860 * u, 10, "#ffe8bd", 0.55);
    cookie(x(370), y(100), 540 * u, 10, "#e3a234");
    icon(x(960), y(110), 104 * u, readable("#cd5d3e", "#f6c1b2", 2.4));
    const lines = short(line.length > 12 ? 2 : 1);
    lines.forEach((l, i) => reading(l, w / 2, y(380) + (i - (lines.length - 1) / 2) * 104 * u, (lines.length > 1 ? 92 : 120) * u, 470 * u, "#49301d", "middle"));
    wave(y(462), 16 * u, 1.5, 0.4, color, 0.55);
    wave(y(520), 18 * u, 1.3, 2.4, color);
    wave(y(606), 18 * u, 1.6, 4.2, near);
    text(name(52 * u, w - 160 * u, 1)[0]!, w / 2, y(706), 52 * u, ink, TITLE, "middle");
    text(input.caption, w / 2, y(748), 20 * u, ink, BODY, "middle");
  } else {
    const y = (v: number) => h - (844 - v) * u;
    cookie(w / 2 - 280 * u, y(100), 560 * u, 10, "#ffe8bd", 0.55);
    cookie(w / 2 - 175 * u, y(205), 350 * u, 10, "#e3a234");
    icon(w / 2 + 75 * u, y(96), 64 * u, readable("#cd5d3e", "#f6c1b2", 2.4));
    const lines = short(line.length > 9 ? 2 : 1);
    lines.forEach((l, i) => reading(l, w / 2, y(388) + (i - (lines.length - 1) / 2) * 70 * u, 76 * u, 300 * u, "#49301d", "middle"));
    wave(y(462), 9 * u, 1.2, 0.4, color, 0.55);
    wave(y(520), 10 * u, 1.1, 2.4, color);
    wave(y(622), 10 * u, 1.25, 4.2, near);
    const rows = name(40 * u, w - 44 * u, 2);
    rows.forEach((row, i) => text(row, w / 2, y(728) - (rows.length - 1 - i) * 44 * u, 40 * u, ink, TITLE, "middle"));
    text(input.caption, w / 2, y(764), 17 * u, ink, BODY, "middle");
  }
  return { width: w, height: h, background: "#f6c1b2", nodes };
}
