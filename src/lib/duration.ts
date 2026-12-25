import type { Schedule } from "./api/types";

/** Timers run up to 9999:59:59. */
export const MAX_HOURS = 9999;

/**
 * Formats a remaining or elapsed duration for timers.
 *
 * Under an hour: `m:ss` (e.g. `4:05`). An hour or more: `h:mm:ss`, with the
 * hours running on past a day (`1234:05:36`). Negative values (overdue) get a
 * leading `-`. Remaining time rounds up so a countdown never shows `0:00`
 * while time is still left; elapsed time rounds down so an overdue clock
 * reaches `-0:01` only after a whole second has passed.
 */
export function formatCountdown(ms: number): string {
  const totalSeconds = ms < 0 ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000);
  const sign = ms < 0 && totalSeconds > 0 ? "-" : "";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const ss = String(totalSeconds % 60).padStart(2, "0");
  return hours > 0 ? `${sign}${hours}:${String(minutes).padStart(2, "0")}:${ss}` : `${sign}${minutes}:${ss}`;
}

/**
 * A ready timer's full duration as `HH:MM:SS`, split where the empty leading
 * units end, so those can be set back: `00:` + `03:00`.
 */
export function formatReady(ms: number): { empty: string; set: string } {
  const total = Math.max(0, Math.round(ms / 1000));
  const units = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const text = units.map((n) => String(n).padStart(2, "0"));
  const first = units.findIndex((n) => n > 0);
  const at = first < 0 ? 2 : first;
  return { empty: text.slice(0, at).map((t) => `${t}:`).join(""), set: text.slice(at).join(":") };
}

/** Compact human form for labels: `45m`, `1h 30m`, `2d 4h`. */
export function formatShort(ms: number): string {
  if (Math.abs(ms) > 0 && Math.abs(ms) < 60_000) return `${Math.ceil(Math.abs(ms) / 1000)}s`;
  const totalMinutes = Math.round(Math.abs(ms) / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes && !days) parts.push(`${minutes}m`);
  return parts.length ? parts.join(" ") : "0m";
}

/** Exact, readable default so even a short unnamed timer is distinguishable. */
export function timerName(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "Timer";
  const seconds = Math.max(1, Math.round(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${[h && `${h}h`, m && `${m}m`, s && `${s}s`].filter(Boolean).join(" ")} timer`;
}

/** What to call a timer in a message: its name, or a one-off's length. */
export function timerLabel(item: { title: string; transient: boolean; schedule: Schedule | null }): string {
  return item.transient && item.schedule?.kind === "timer" ? formatCountdown(item.schedule.durationMs) : item.title;
}
