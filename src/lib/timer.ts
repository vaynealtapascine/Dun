import type { ItemView, Ms } from "./api/types";

export type Phase = "ready" | "running" | "paused" | "ringing" | "snoozed" | "held";

export type TimerReading = {
  phase: Phase;
  /** What the clock shows; negative once it has gone off. */
  ms: number;
  /** Share of the time left (or of the snooze's wait), for the dial. */
  fraction: number;
  duration: number;
  canStart: boolean;
  /** For screen readers. */
  label: string;
  /** Shown on the card when the state can't be read from its face. */
  note: string | null;
};

const HELD = { quiet: "Quiet hours", mute: "Alerts muted", handoff: "Waiting on phone" } as const;

/** Everything a timer's card and its full screen need to know at `now`. */
export function timerReading(item: ItemView, now: Ms): TimerReading {
  const duration = item.schedule?.kind === "timer" ? item.schedule.durationMs : 0;
  const base = { duration, canStart: Number.isFinite(duration) && duration >= 1000, note: null };
  const share = (left: number, of: number) => (of > 0 ? Math.min(1, Math.max(0, left / of)) : 0);

  if (item.status.kind === "due") {
    const { occurrence, ringsAt, snoozed } = item.status;
    if (snoozed) {
      const ms = Math.max(0, ringsAt - now);
      return { ...base, phase: "snoozed", ms, fraction: share(ms, ringsAt - occurrence), label: "Snoozed", note: "Snoozed" };
    }
    const ms = -Math.max(0, now - occurrence);
    const held = item.ring?.held ? HELD[item.ring.held] : null;
    return held
      ? { ...base, phase: "held", ms, fraction: 1, label: held, note: held }
      : { ...base, phase: "ringing", ms, fraction: 1, label: "Time’s up" };
  }
  if (item.timer.state === "running") {
    const ms = Math.max(0, item.timer.endAt - now);
    return { ...base, phase: "running", ms, fraction: share(ms, duration), label: "Running" };
  }
  if (item.timer.state === "paused") {
    const ms = Math.max(0, item.timer.remainingMs);
    return { ...base, phase: "paused", ms, fraction: share(ms, duration), label: "Paused" };
  }
  return { ...base, phase: "ready", ms: duration, fraction: 1, label: base.canStart ? "Ready" : "Set a duration" };
}
