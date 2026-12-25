import { expect, it } from "vitest";
import type { ItemView } from "./api/types";
import { timerReading } from "./timer";

const now = 1_000_000;
const timer = (extra: Partial<ItemView>) =>
  ({ schedule: { kind: "timer", durationMs: 60_000 }, timer: { state: "idle" }, status: { kind: "idle" }, ring: null, ...extra }) as ItemView;
const due = (ringsAt: number, snoozed: boolean) =>
  ({ kind: "due", occurrence: now - 20_000, firstMissed: null, missedCount: 1, ringsAt, snoozed }) as const;

it("reads each state of a timer", () => {
  expect(timerReading(timer({}), now)).toMatchObject({ phase: "ready", ms: 60_000, fraction: 1, canStart: true });
  expect(timerReading(timer({ timer: { state: "running", endAt: now + 15_000 } }), now)).toMatchObject({ phase: "running", ms: 15_000, fraction: 0.25 });
  expect(timerReading(timer({ timer: { state: "paused", remainingMs: 30_000 } }), now)).toMatchObject({ phase: "paused", ms: 30_000, fraction: 0.5 });
  expect(timerReading(timer({ status: due(now - 20_000, false) }), now)).toMatchObject({ phase: "ringing", ms: -20_000, note: null });
  expect(timerReading(timer({ status: due(now + 20_000, true) }), now)).toMatchObject({ phase: "snoozed", ms: 20_000, fraction: 0.5, note: "Snoozed" });
});

it("doesn't call a held alert ringing", () => {
  const held = timer({ status: due(now - 20_000, false), ring: { alerts: 0, nextAlertAt: null, held: "quiet" } });
  expect(timerReading(held, now)).toMatchObject({ phase: "held", note: "Quiet hours" });
});

it("keeps the dial full after time is added past the original length", () => {
  expect(timerReading(timer({ timer: { state: "running", endAt: now + 120_000 } }), now).fraction).toBe(1);
});
