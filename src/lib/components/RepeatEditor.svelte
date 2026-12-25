<script lang="ts">
  import { untrack } from "svelte";
  import type { Rule } from "../api/types";
  import { toCivilTime, toTimeInput } from "../dates";
  import Icon from "./Icon.svelte";

  let { rule = $bindable() }: { rule: Rule } = $props();

  type Kind = "daily" | "weekly" | "monthly" | "yearly" | "days" | "weeks" | "months" | "hours" | "minutes";
  const KINDS: [Kind, string][] = [
    ["daily", "Every day"], ["weekly", "Every week"], ["monthly", "Every month"], ["yearly", "Every year"],
    ["minutes", "Every few minutes"], ["hours", "Every few hours"], ["days", "Every few days"], ["weeks", "Every few weeks"], ["months", "Every few months"],
  ];
  const FEW = { daily: "days", weekly: "weeks", monthly: "months" } as const;
  const ONE: Partial<Record<Kind, "daily" | "weekly" | "monthly">> = { days: "daily", weeks: "weekly", months: "monthly" };
  const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  /** Choosing "every few" keeps its number box even while the number is 1. */
  let few = $state(untrack(() => "every" in rule && rule.every > 1));
  const kind = $derived<Kind>(rule.kind === "interval" ? rule.unit : rule.kind !== "yearly" && (few || rule.every > 1) ? FEW[rule.kind] : rule.kind);
  const every = $derived(rule.kind === "interval" || (rule.kind !== "yearly" && kind !== rule.kind) ? rule.every : null);

  function setKind(k: Kind) {
    const times = rule.kind === "interval" ? ["09:00:00"] : rule.times;
    const today = new Date();
    if (k === "minutes" || k === "hours") {
      rule = { kind: "interval", every: k === "minutes" ? 30 : 2, unit: k };
      return;
    }
    few = k in ONE;
    const base = ONE[k] ?? (k as "daily" | "weekly" | "monthly" | "yearly");
    const n = few ? 2 : 1;
    rule = base === "daily" ? { kind: "daily", every: n, times }
      : base === "weekly" ? { kind: "weekly", every: n, weekdays: rule.kind === "weekly" ? rule.weekdays : [((today.getDay() + 6) % 7) + 1], times }
      : base === "monthly" ? { kind: "monthly", every: n, day: rule.kind === "monthly" || rule.kind === "yearly" ? rule.day : today.getDate(), times }
      : { kind: "yearly", month: today.getMonth() + 1, day: rule.kind === "monthly" ? rule.day : today.getDate(), times };
  }

  function setEvery(n: number) {
    if (rule.kind === "yearly") return;
    rule = { ...rule, every: Math.max(1, Math.round(n) || 1) };
  }

  function setTimes(next: string[]) {
    if (rule.kind !== "interval") rule = { ...rule, times: next };
  }

  function toggleDay(day: number) {
    if (rule.kind !== "weekly") return;
    const on = rule.weekdays.includes(day);
    if (on && rule.weekdays.length === 1) return;
    rule = { ...rule, weekdays: on ? rule.weekdays.filter((d) => d !== day) : [...rule.weekdays, day].sort((a, b) => a - b) };
  }

  function setDay(day: number) {
    if (rule.kind === "monthly" || rule.kind === "yearly") rule = { ...rule, day: Math.min(31, Math.max(1, Math.round(day) || 1)) };
  }
</script>

<div class:pair={every !== null}>
  <label class="icon-field"><Icon name="repeatFill" size={22} /><span class="sr-only">Repeats</span>
    <select value={kind} onchange={(e) => setKind(e.currentTarget.value as Kind)}>
      {#each KINDS as [k, label] (k)}<option value={k}>{label}</option>{/each}
    </select>
  </label>
  {#if every !== null}
    <label class="icon-field number"><span class="sr-only">How many {kind}</span>
      <input type="number" inputmode="numeric" min="1" max={rule.kind === "interval" ? (rule.unit === "minutes" ? 10000 : 1000) : undefined} value={every} oninput={(e) => setEvery(Number(e.currentTarget.value))} /><span class="unit">{kind}</span>
    </label>
  {/if}
</div>

{#if rule.kind === "weekly"}
  <div class="days" role="group" aria-label="Days">
    {#each WEEKDAYS as label, i (label)}
      <button type="button" aria-pressed={rule.weekdays.includes(i + 1)} aria-label={label} onclick={() => toggleDay(i + 1)}>{label[0]}</button>
    {/each}
  </div>
{:else if rule.kind === "monthly"}
  <label class="icon-field number"><Icon name="event" size={22} /><span class="unit">Day</span>
    <input type="number" inputmode="numeric" min="1" max="31" value={rule.day} onchange={(e) => setDay(Number(e.currentTarget.value))} />
  </label>
{:else if rule.kind === "yearly"}
  <div class="pair">
    <label class="icon-field"><Icon name="event" size={22} /><span class="sr-only">Month</span>
      <select value={rule.month} onchange={(e) => rule.kind === "yearly" && (rule = { ...rule, month: Number(e.currentTarget.value) })}>
        {#each MONTHS as m, i (m)}<option value={i + 1}>{m}</option>{/each}
      </select>
    </label>
    <label class="icon-field number"><span class="sr-only">Day</span>
      <input type="number" inputmode="numeric" min="1" max="31" value={rule.day} onchange={(e) => setDay(Number(e.currentTarget.value))} />
    </label>
  </div>
{/if}

{#if rule.kind !== "interval"}
  {@const times = rule.times}
  <div class="chip-set" role="group" aria-label="Times">
    {#each times as t, i (i)}
      <span class="time">
        {#if times.length > 1}<button type="button" aria-label="Remove this time" onclick={() => setTimes(times.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>{/if}
        <input type="time" aria-label="Time" value={toTimeInput(t)} onchange={(e) => e.currentTarget.value && setTimes(times.map((x, j) => (j === i ? toCivilTime(e.currentTarget.value) : x)))} />
      </span>
    {/each}
    {#if times.length < 24}<button type="button" class="chip" onclick={() => setTimes([...times, times.at(-1) ?? "09:00:00"])}><Icon name="plus" size={18} /> Add time</button>{/if}
  </div>
{/if}

<style>
  .number { padding-left: 1.25rem; }
  .unit { flex: none; padding-right: 1.1rem; color: var(--fg); }
  .number .unit:not(:last-child) { padding-right: 0; }
  .number input { font-variant-numeric: tabular-nums; }
  .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
  .days button {
    height: 3rem; padding: 0; border: 0; border-radius: 10px; background: var(--container); color: var(--on-container); cursor: pointer;
    font-family: var(--font-label); font-size: 1rem; font-weight: 500; transition: border-radius var(--dur) var(--spring), background-color var(--dur) ease-out, color var(--dur) ease-out;
  }
  .days button[aria-pressed="true"] { border-radius: 1.5rem; background: var(--accent); color: var(--accent-fg); }
  .time { display: inline-flex; align-items: center; min-height: 2.5rem; padding: 0 0.5rem 0 0.9rem; border-radius: 1.25rem; background: var(--accent); color: var(--accent-fg); }
  .time button { display: grid; place-items: center; width: 2rem; height: 2.5rem; margin-left: -0.6rem; padding: 0; border: 0; background: none; cursor: pointer; }
  .time input { min-height: 2.5rem; padding: 0; border: 0; border-radius: 6px; background: none; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; }
  .time input::-webkit-calendar-picker-indicator { margin-left: 0.2rem; filter: invert(1) brightness(1.6); opacity: 0.8; }
</style>
