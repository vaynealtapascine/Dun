import { describe, expect, it } from "vitest";
import { composeScene, isEmoji, LOOKS, type SceneInput, wrap } from "./countdownScene";
import { contrast, CREAM, inkOn, readable } from "./color";
import { DIGIT_HEIGHT } from "./fit";

// Every character half as wide as it is tall, and stretchable either way.
const measure = {
  digits: (text: string) => [{ stretch: 25, width: text.length * 0.3 }, { stretch: 151, width: text.length * 0.9 }],
  text: (text: string) => text.length * 0.55,
};
const parts = [{ unit: "weeks" as const, value: 7 }, { unit: "days" as const, value: 3 }];
const input = (patch: Partial<SceneInput> = {}): SceneInput => ({
  width: 390, height: 844, title: "Japan trip", caption: "Sat, Feb 13", icon: "✈️", color: "#2f7f79", parts, today: false, since: false, tally: 52, ...patch,
});
const texts = (scene: ReturnType<typeof composeScene>) => scene.nodes.filter((n) => n.kind === "text");

describe("countdown looks", () => {
  const sizes = [[390, 844], [360, 640], [844, 390], [1280, 800], [480, 720]] as const;
  const many = (["years", "months", "weeks", "days", "hours", "minutes", "seconds"] as const).map((unit) => ({ unit, value: 23 }));
  for (const look of LOOKS) {
    it(`keeps ${look}'s text on the screen at every size`, () => {
      for (const [width, height] of sizes) for (const p of [parts, many]) {
        const scene = composeScene(look, input({ width, height, parts: p, title: "A rather long name for a countdown, all told" }), measure);
        for (const t of texts(scene)) {
          expect(t.y, `${look} ${width}×${height} ${t.text}`).toBeLessThanOrEqual(height);
          expect(t.y - t.size * DIGIT_HEIGHT).toBeGreaterThanOrEqual(0);
          expect(t.size).toBeGreaterThan(5);
        }
      }
    });
  }

  it("says Today when the day has come", () => {
    for (const look of LOOKS) expect(texts(composeScene(look, input({ today: true }), measure)).some((t) => t.text === "Today")).toBe(true);
  });

  it("draws one shape for every day, however many", () => {
    for (const tally of [1, 52, 413, 1100]) {
      const scene = composeScene("days", input({ tally }), measure);
      expect(scene.nodes.filter((n) => n.kind === "path")).toHaveLength(tally);
      for (const n of scene.nodes) if (n.kind === "path") expect(n.y + n.scale * 100).toBeLessThan(844 - 100);
    }
  });

  it("leaves out an icon or caption that isn't there", () => {
    const scene = composeScene("poster", input({ icon: null, caption: "" }), measure);
    expect(texts(scene).map((t) => t.text)).toEqual(["Japan trip", "7w", "3d"]);
  });
});

describe("text", () => {
  const w = (t: string) => t.length;
  it("wraps by word and shortens what won't fit", () => {
    expect(wrap("Mum's 66th birthday", 12, 2, w)).toEqual(["Mum's 66th", "birthday"]);
    expect(wrap("one two three four", 9, 2, w)).toEqual(["one two", "three fo…"]);
    expect(wrap("Unbreakable", 6, 2, w)).toEqual(["Unbre…"]);
  });
  it("tells emoji from short text", () => {
    expect(["✈️", "🎂", "🇯🇵", "1️⃣"].every(isEmoji)).toBe(true);
    expect(["A1", "42", "★x".replace("★", "")].some(isEmoji)).toBe(false);
  });
});

describe("color", () => {
  it("keeps any color readable", () => {
    for (const c of ["#ffff00", "#ffffff", "#e3a234", "#2f7f79", "#000000", "#fff"]) {
      expect(contrast(readable(c, CREAM, 3.2), CREAM)).toBeGreaterThanOrEqual(3.2);
      expect(contrast(inkOn(c), c)).toBeGreaterThanOrEqual(3);
    }
  });
});
