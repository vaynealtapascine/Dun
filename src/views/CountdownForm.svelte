<script lang="ts">
  import { untrack } from "svelte";
  import type { Countdown, CountdownDisplay, CountdownDraft, CountUnit } from "../lib/api/types";
  import { api, errorText } from "../lib/api/commands";
  import { displayUnits, emptyDraft, readCountdown, readingText, splitSpan, UNITS } from "../lib/countdown";
  import { THEME } from "../lib/color";
  import { toCivilTime, toDateInput, toTimeInput } from "../lib/dates";
  import { wheelScrollsX } from "../lib/gestures";
  import { reveal } from "../lib/motion";
  import { app } from "../lib/stores/app.svelte";
  import Cookie from "../lib/components/Cookie.svelte";
  import CountdownCard from "../lib/components/CountdownCard.svelte";
  import CountdownIcon from "../lib/components/CountdownIcon.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import Modal from "../lib/components/Modal.svelte";
  import Row from "../lib/components/Row.svelte";

  let { open = $bindable(false), countdown = null }: { open?: boolean; countdown?: Countdown | null } = $props();

  const COLORS = [null, "#e3a234", "#6f7f35", "#2f7f79", "#8e4a6b", "#5a2617"];
  const ICONS = ["🎂", "🎉", "✈️", "🏖️", "🎄", "💍", "❤️", "🎓", "💼", "🏠", "🐶", "👶", "🏃", "💪", "🚭", "📅", "⏳", "🎮", "📚", "🩺", "💰", "🌱", "⭐", "🔥"];
  const UNIT_NAMES: Record<CountUnit, string> = { years: "Years", months: "Months", weeks: "Weeks", days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" };
  const DETAIL: CountUnit[][] = [["days"], ["weeks", "days"], ["years", "months", "days"], ["days", "hours", "minutes", "seconds"]];

  let draft = $state<CountdownDraft>(emptyDraft(toDateInput(Date.now())));
  let error = $state<string | null>(null);
  let busy = $state(false);
  let styling = $state(false);
  let customUnits = $state(false);

  $effect(() => {
    if (open) untrack(reset);
    else styling = false;
  });

  function reset() {
    error = null;
    customUnits = false;
    if (countdown) {
      const { id: _id, deleted: _deleted, ...rest } = countdown;
      draft = structuredClone($state.snapshot(rest));
    } else {
      draft = emptyDraft(toDateInput(Date.now()));
    }
  }

  function setDisplay(patch: Partial<CountdownDisplay>) {
    draft.display = { ...draft.display, ...patch };
  }

  function setUnits(selected: CountUnit[]) {
    const units = UNITS.filter((unit) => selected.includes(unit));
    if (!units.length) return;
    setDisplay({ units, largest: units[0]!, smallest: units[units.length - 1]! });
  }

  const units = $derived(displayUnits(draft.display));
  const isDetail = (list: CountUnit[]) => units.length === list.length && list.every((unit) => units.includes(unit));
  const validDate = $derived(/^\d{4}-\d{2}-\d{2}$/.test(draft.date));
  const shown = $derived<Countdown | null>(validDate ? { ...draft, title: draft.title.trim() || "Countdown", id: "preview", deleted: false } : null);
  const reading = $derived(shown ? readCountdown(shown, app.now) : null);
  const repeats = $derived(draft.repeat !== "none");
  const customColor = $derived(draft.display.color !== null && !COLORS.includes(draft.display.color));
  const customIcon = $derived(draft.display.icon && !ICONS.includes(draft.display.icon) ? draft.display.icon : "");
  /** Each choice of detail shown as this very countdown would read. */
  function sample(list: CountUnit[]): string {
    if (!reading) return "";
    const now = new Date(app.now);
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const from = list.includes("hours") ? now : midnight;
    const [a, b] = reading.target > from ? [from, reading.target] : [reading.target, from];
    return readingText(splitSpan(a, b, list), false);
  }

  /** The ones that read differently for this date. */
  const details = $derived(DETAIL.filter((list, i) => isDetail(list) || !DETAIL.some((other, j) => (j < i || isDetail(other)) && other !== list && sample(other) === sample(list))));

  async function save() {
    if (busy) return;
    if (!draft.title.trim()) return (error = "Give it a name.");
    if (!validDate) return (error = "Pick a date.");
    busy = true;
    try {
      await api.saveCountdown(countdown?.id ?? null, $state.snapshot(draft));
      open = false;
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }

  async function remove() {
    const { title, id } = countdown!;
    await app.run(() => api.deleteCountdown(id));
    open = false;
    app.notify(`Deleted “${title}”`);
  }
</script>

{#snippet preview()}
  {#if shown && reading}<div class="preview" inert><CountdownCard countdown={shown} {reading} /></div>{/if}
{/snippet}

<Modal bind:open title={countdown ? "Edit countdown" : "New countdown"} bare>
  {@render preview()}

  <input class="name-field title-font" aria-label="Name" placeholder="Name" bind:value={draft.title} oninput={() => (error = null)} onkeydown={(e) => e.key === "Enter" && save()} />

  <div class="pair">
    <label class="icon-field"><Icon name="event" size={22} /><span class="sr-only">{repeats ? "First date" : "Date"}</span><input type="date" bind:value={draft.date} /></label>
    <label class="icon-field"><Icon name="repeatFill" size={22} /><span class="sr-only">Repeats</span>
      <select bind:value={draft.repeat}>
        <option value="none">No repeat</option>
        <option value="weekly">Every week</option>
        <option value="monthly">Every month</option>
        <option value="yearly">Every year</option>
      </select>
    </label>
  </div>

  <div class="segmented" role="group" aria-label="Count">
    <button type="button" aria-pressed={draft.direction === "auto"} onclick={() => (draft.direction = "auto")}>Auto</button>
    <button type="button" aria-pressed={draft.direction === "until"} onclick={() => (draft.direction = "until")}>Down</button>
    <button type="button" aria-pressed={draft.direction === "since"} onclick={() => (draft.direction = "since")}>Up</button>
  </div>

  <div class="rows">
    <Row icon="clock" title="Set time" checked={draft.time !== null} onchange={(on) => (draft.time = on ? "09:00:00" : null)} />
    {#if draft.time !== null}
      <div class="row" transition:reveal>
        <input class="input" type="time" aria-label="Time" value={toTimeInput(draft.time)} onchange={(e) => (draft.time = toCivilTime(e.currentTarget.value))} />
      </div>
    {/if}
    <Row icon="pinFill" title="Pin to top" checked={draft.pinned} onchange={(on) => (draft.pinned = on)} />
    <Row icon="event" title="Count the date as day 1" checked={draft.display.countFirstDay} onchange={(on) => setDisplay({ countFirstDay: on })} />
    {#if repeats}
      <Row icon="historyFill" title="Total since the first date" checked={draft.display.showTotal ?? false} onchange={(on) => setDisplay({ showTotal: on })} />
    {/if}
    <Row icon="tune" title="Style" onclick={() => (styling = true)} />
  </div>

  <textarea class="input" rows="2" aria-label="Notes" placeholder="Notes" bind:value={draft.notes}></textarea>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#snippet footer()}
    {#if countdown}<button class="btn btn-large" aria-label="Delete" title="Delete" onclick={remove}><Icon name="trash" size={22} /></button>{/if}
    <button class="btn btn-primary btn-large grow" onclick={save} disabled={busy}>{countdown ? "Save" : "Add"}</button>
  {/snippet}
</Modal>

<Modal bind:open={styling} title="Style" bare>
  {@render preview()}

  <div class="segmented" role="group" aria-label="Size">
    <button type="button" aria-pressed={draft.display.size === "large"} onclick={() => setDisplay({ size: "large" })}>Large</button>
    <button type="button" aria-pressed={draft.display.size === "medium"} onclick={() => setDisplay({ size: "medium" })}>Card</button>
    <button type="button" aria-pressed={draft.display.size === "compact"} onclick={() => setDisplay({ size: "compact" })}>Compact</button>
  </div>

  <div class="chip-set" role="group" aria-label="Detail">
    {#each details as list (list.join())}
      <button type="button" class="chip" aria-pressed={!customUnits && isDetail(list)} aria-label={list.join(", ")} onclick={() => { customUnits = false; setUnits(list); }}>{sample(list)}</button>
    {/each}
    <button type="button" class="chip" aria-pressed={customUnits || !DETAIL.some(isDetail)} aria-expanded={customUnits} onclick={() => (customUnits = !customUnits)}>Custom</button>
  </div>
  {#if customUnits}
    <div class="chip-set" role="group" aria-label="Units" transition:reveal>
      {#each UNITS as unit (unit)}
        <button type="button" class="chip" aria-pressed={units.includes(unit)} disabled={units.length === 1 && units.includes(unit)}
          onclick={() => setUnits(units.includes(unit) ? units.filter((u) => u !== unit) : [...units, unit])}>{UNIT_NAMES[unit]}</button>
      {/each}
    </div>
  {/if}

  <div class="icons" role="group" aria-label="Icon" use:wheelScrollsX>
    <button type="button" class="chip none" aria-pressed={draft.display.icon === null} aria-label="No icon" onclick={() => setDisplay({ icon: null })}><Icon name="close" size={22} /></button>
    <input class="chip own" class:on={!!customIcon} maxlength="16" aria-label="Any emoji or short text" placeholder="Abc" value={customIcon} oninput={(e) => setDisplay({ icon: e.currentTarget.value.trim() || null })} />
    {#each ICONS as i (i)}
      <button type="button" class="chip" aria-pressed={draft.display.icon === i} aria-label={i} onclick={() => setDisplay({ icon: i })}><CountdownIcon icon={i} /></button>
    {/each}
  </div>

  <div class="colors" role="group" aria-label="Color">
    {#each COLORS as c, i (c)}
      <button type="button" class="swatch" style:color={c ?? "var(--accent)"} aria-pressed={draft.display.color === c} aria-label={c ?? "Dun’s own"} onclick={() => setDisplay({ color: c })}>
        <Cookie points={draft.display.color === c ? 8 : 1} depth={draft.display.color === c ? 0.08 : 0} />
        {#if draft.display.color === c}<span class="tick"><Icon name="check" size={22} /></span>{/if}
      </button>
    {/each}
    <label class="swatch any" class:on={customColor} style:color={customColor ? draft.display.color : undefined} title="Any color">
      <span class="sr-only">Any color</span>
      {#if customColor}<Cookie points={8} depth={0.08} /><span class="tick"><Icon name="check" size={22} /></span>{:else}<span class="wheel"></span>{/if}
      <input type="color" value={draft.display.color ?? THEME} oninput={(e) => setDisplay({ color: e.currentTarget.value })} />
    </label>
  </div>

  <div class="segmented" role="group" aria-label="Fill">
    <button type="button" aria-pressed={draft.display.fill === "solid"} onclick={() => setDisplay({ fill: "solid" })}>Solid</button>
    <button type="button" aria-pressed={draft.display.fill === "soft"} onclick={() => setDisplay({ fill: "soft" })}>Soft</button>
    <button type="button" aria-pressed={draft.display.fill === "outline"} onclick={() => setDisplay({ fill: "outline" })}>Outline</button>
  </div>

  <div class="rows">
    <Row title="Unit names in full" checked={draft.display.longUnits} onchange={(on) => setDisplay({ longUnits: on })} />
    <Row title="Show the date" checked={draft.display.showDate} onchange={(on) => setDisplay({ showDate: on })} />
    {#if repeats}
      <Row title="Number each one" note="66th birthday" checked={draft.display.showOrdinal} onchange={(on) => setDisplay({ showOrdinal: on })} />
      <Row title="Progress to the next one" checked={draft.display.showProgress} onchange={(on) => setDisplay({ showProgress: on })} />
    {/if}
  </div>

  {#snippet footer()}
    <button class="btn btn-primary btn-large grow" onclick={() => (styling = false)}>Done</button>
  {/snippet}
</Modal>

<style>
  /* Stays in view while scrolling, covering the body's top padding too. */
  .preview { position: sticky; top: 0; z-index: 1; padding-bottom: 0.35rem; background: var(--bg); box-shadow: 0 -0.75rem 0 var(--bg); }
  .grow { flex: 1; }
  .icons { display: flex; min-height: 3.25rem; gap: 0.25rem; margin-inline: -1.4rem; padding-inline: 1.4rem; overflow-x: auto; scrollbar-width: none; }
  .icons .chip { flex: none; width: 3.25rem; height: 3.25rem; padding: 0; font-size: 1.45rem; }
  .icons .chip[aria-pressed="true"] { border-radius: 1.625rem; }
  .icons .own { width: 4.25rem; padding: 0 0.5rem; text-align: center; font-size: 1rem; cursor: text; }
  .icons .own.on { background: var(--accent); color: var(--accent-fg); }
  .colors { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem; }
  .swatch { position: relative; display: grid; width: 2.7rem; height: 2.7rem; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; transition: transform var(--dur) var(--spring); }
  .swatch:active { transform: scale(0.92); }
  .swatch:focus-within, .swatch:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .tick { position: absolute; inset: 0; display: grid; place-items: center; color: #fbf3e5; pointer-events: none; }
  .wheel { border-radius: 50%; background: conic-gradient(#cd5d3e, #e3a234, #6f7f35, #2f7f79, #8e4a6b, #cd5d3e); }
  .swatch input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  .error { margin: 0; color: var(--ringing); }
</style>
