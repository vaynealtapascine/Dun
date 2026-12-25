import { LOOKS, type Look } from "./countdownScene";

/** Each countdown keeps the full-screen look last given to it, on this device. */
const KEY = "dun-countdown-looks";

function read(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function lookFor(id: string): Look {
  const saved = read()[id];
  return LOOKS.find((l) => l === saved) ?? LOOKS[0];
}

export function rememberLook(id: string, look: Look) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: look }));
  } catch {
    // Private or full storage: the look simply isn't remembered.
  }
}
