<script lang="ts">
  import { untrack } from "svelte";
  import type { ChimeOption, ChimeRef, ItemDraft, ItemView, Nag, RepeatMode, Rule, Schedule } from "../lib/api/types";
  import { api } from "../lib/api/commands";
  import { fromLocalInput, roundUpMinutes, toDateInput, toLocalInput } from "../lib/dates";
    import { timerName } from "../lib/duration";
  import { reveal } from "../lib/motion";
  import { isPhone, phoneLayout } from "../lib/platform";
  import { app } from "../lib/stores/app.svelte";
  import DurationInput from "../lib/components/DurationInput.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import Modal from "../lib/components/Modal.svelte";
  import NagSwitch from "../lib/components/NagSwitch.svelte";
  import RepeatEditor from "../lib/components/RepeatEditor.svelte";
  import Row from "../lib/components/Row.svelte";
  import SourceLink from "../lib/components/SourceLink.svelte";
  import TagDot from "../lib/components/TagDot.svelte";

  type Kind = "once" | "repeat" | "timer";

  let {
    open = $bindable(false),
    item = null,
    initialKind = "once",
    prefill = null,
  }: {
    open?: boolean;
    item?: ItemView | null;
    initialKind?: Kind;
    /** Values for a new item, e.g. what quick-add understood. Ignored when editing. */
    prefill?: Partial<ItemDraft> | null;
  } = $props();

  const PHONE_CHIMES: ChimeOption[] = ["bell", "rise", "pulse", "soft"].map((id) => ({
    chime: { kind: "bundled", id },
    label: id[0]!.toUpperCase() + id.slice(1),
  }));

  let kind = $state<Kind>("once");
  let title = $state("");
  let notes = $state("");
  let tag = $state<string | null>(null);
  let due = $state("");
  let rule = $state<Rule>({ kind: "daily", every: 1, times: ["09:00:00"] });
  let startDate = $state("");
  let startAt = $state("");
  let mode = $state<RepeatMode>("fromSchedule");
  let durationMs = $state<number | null>(10 * 60_000);
  let startTimer = $state(true);
  let nag = $state<Nag>({ mode: "repeat", intervalMin: 1 });
  let chime = $state<ChimeRef | null>(null);
  let quietExempt = $state<boolean | null>(null);
  let chimes = $state<ChimeOption[]>([]);
  let more = $state(false);
  let writing = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  // Reset the form whenever it opens (only `open` is tracked).
  $effect(() => {
    if (open) untrack(reset);
  });

  function reset() {
    error = null;
    // The phone's sounds are notification channels, so the list is fixed there.
    if (isPhone) chimes = PHONE_CHIMES;
    else api.chimes().then((c) => (chimes = c)).catch(() => {});
    const now = app.now;
    const pre = item ? null : prefill;
    nag = item?.nag ?? pre?.nag ?? app.snapshot?.settings.nagDefault ?? { mode: "repeat", intervalMin: 1 };
    title = item?.title ?? pre?.title ?? "";
    notes = item?.notes ?? pre?.notes ?? "";
    tag = item?.tag ?? pre?.tag ?? null;
    chime = item?.chime ?? pre?.chime ?? null;
    quietExempt = item?.quietExemptOverride ?? pre?.quietExempt ?? null;
    due = toLocalInput(roundUpMinutes(now, 15));
    startDate = toDateInput(now);
    startAt = toLocalInput(roundUpMinutes(now, 15));
    mode = "fromSchedule";
    rule = { kind: "daily", every: 1, times: ["09:00:00"] };
    startTimer = pre?.startTimer ?? true;
    durationMs = 10 * 60_000;

    const s = item?.schedule ?? pre?.schedule;
    kind = s ? (s.kind === "oneOff" ? "once" : s.kind === "recurring" ? "repeat" : "timer") : initialKind;
    if (s?.kind === "oneOff") due = toLocalInput(s.due);
    if (s?.kind === "recurring") {
      rule = s.recurrence.rule;
      mode = s.mode;
      startDate = s.recurrence.start.slice(0, 10);
      startAt = s.recurrence.start.slice(0, 16);
    }
    if (s?.kind === "timer") durationMs = s.durationMs;
    offerTimer = !item && kind === "timer";
    // A repeat has enough to say already; the rest waits behind one row.
    more = !!item || kind !== "repeat";
    writing = !!notes;
  }
  /** Timers have their own button; they're offered here only when one was asked for. */
  let offerTimer = $state(false);

  const exemptDefault = $derived(kind === "timer");
  const dueMs = $derived(fromLocalInput(due));
  const [dueDate, dueTime] = $derived(due.split("T") as [string, string]);

  function buildSchedule(): Schedule | string {
    if (kind === "once") {
      if (dueMs == null) return "Pick a date and time.";
      return { kind: "oneOff", due: dueMs };
    }
    if (kind === "timer") {
      if (durationMs === null || durationMs < 1000) return "Set a valid timer duration.";
      return { kind: "timer", durationMs };
    }
    const start = rule.kind === "interval" ? `${startAt.slice(0, 16)}:00` : `${startDate}T00:00:00`;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(start)) return "Pick when the repeat starts.";
    return { kind: "recurring", recurrence: { rule, start, tz: null }, mode, effectiveFrom: 0 };
  }

  async function save() {
    if (busy) return;
    const schedule = buildSchedule();
    if (typeof schedule === "string") {
      error = schedule;
      return;
    }
    if (!title.trim() && kind !== "timer") {
      error = "Give it a name.";
      return;
    }
    const draft: ItemDraft = {
      title: title.trim() || timerName(durationMs ?? 0),
      notes,
      tag,
      schedule,
      nag: $state.snapshot(nag),
      chime,
      quietExempt,
      startTimer: kind === "timer" && !item && startTimer,
    };
    busy = true;
    try {
      if (item) await api.updateItem(item.id, draft);
      else await api.createItem(draft);
      open = false;
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  async function remove() {
    if (!item) return;
    if (await app.archive(item)) open = false;
  }

  const chimeKey = (c: ChimeRef | null) => (c == null ? "" : c.kind === "bundled" ? `b:${c.id}` : `c:${c.sha256}`);
</script>

<Modal bind:open title={item ? "Edit" : kind === "timer" ? "New timer" : "New reminder"} bare>
  {#if !item}
    <div class="segmented" role="group" aria-label="Kind">
      {#if offerTimer}<button type="button" aria-pressed={kind === "timer"} onclick={() => (kind = "timer")}>Timer</button>{/if}
      <button type="button" aria-pressed={kind === "once"} onclick={() => (kind = "once")}>Once</button>
      <button type="button" aria-pressed={kind === "repeat"} onclick={() => (kind = "repeat")}>Repeating</button>
    </div>
  {/if}

  {#if kind === "timer"}<DurationInput bind:value={durationMs} onenter={save} />{/if}

  <!-- svelte-ignore a11y_autofocus -->
  <input class="name-field" aria-label="Name" placeholder={kind === "timer" ? timerName(durationMs ?? 0) : "Name"} bind:value={title}
    autofocus={!phoneLayout} oninput={() => (error = null)} onkeydown={(e) => e.key === "Enter" && save()} />

  {#if kind === "once"}
    <div class="pair">
      <label class="icon-field"><Icon name="event" size={22} /><span class="sr-only">Date</span><input type="date" value={dueDate} onchange={(e) => (due = `${e.currentTarget.value}T${dueTime ?? "09:00"}`)} /></label>
      <label class="icon-field"><Icon name="clock" size={22} /><span class="sr-only">Time</span><input type="time" value={dueTime} onchange={(e) => (due = `${dueDate}T${e.currentTarget.value}`)} /></label>
    </div>
  {:else if kind === "repeat"}
    <RepeatEditor bind:rule />
    <div class="segmented" role="group" aria-label="Count the next one">
      <button type="button" aria-pressed={mode === "fromSchedule"} onclick={() => (mode = "fromSchedule")}>On schedule</button>
      <button type="button" aria-pressed={mode === "afterCompletion"} onclick={() => (mode = "afterCompletion")}>After I finish</button>
    </div>
  {/if}

  {#if !more}
    <div class="rows"><Row icon="tune" title="More" onclick={() => (more = true)} /></div>
  {:else}
    {#if (app.snapshot?.tags.length ?? 0) > 0}
      <div class="chip-set" role="group" aria-label="Tag">
        {#each app.snapshot?.tags ?? [] as t (t.id)}
          <button type="button" class="chip" aria-pressed={tag === t.id} onclick={() => (tag = tag === t.id ? null : t.id)}>
            {#if tag === t.id}<Icon name="check" size={18} />{:else}<TagDot color={t.color} />{/if}{t.name}
          </button>
        {/each}
      </div>
    {/if}

    <div class="rows">
      {#if kind === "timer" && !item}<Row icon="play" title="Start now" checked={startTimer} onchange={(on) => (startTimer = on)} />{/if}
      {#if kind === "repeat"}
        <label class="row">
          <span class="row-icon"><Icon name="event" size="1.375rem" /></span><span class="row-title">Starting</span>
          {#if rule.kind === "interval"}<input class="input side" type="datetime-local" bind:value={startAt} />
          {:else}<input class="input side" type="date" bind:value={startDate} />{/if}
        </label>
      {/if}
      <NagSwitch bind:value={nag} />
      <Row icon="moonFill" title="Ring in quiet hours" checked={quietExempt ?? exemptDefault} onchange={(on) => (quietExempt = on === exemptDefault ? null : on)} />
      <div class="row">
        <span class="row-icon"><Icon name="note" size="1.375rem" /></span>
        <label class="row-title bell">Chime
          <select class="input" value={chimeKey(chime)} onchange={(e) => (chime = chimes.find((c) => chimeKey(c.chime) === e.currentTarget.value)?.chime ?? null)}>
            <option value="">Usual</option>
            {#each chimes as c (chimeKey(c.chime))}<option value={chimeKey(c.chime)}>{c.label}</option>{/each}
          </select>
        </label>
        {#if !isPhone}<button type="button" class="icon-btn" aria-label="Play" title="Play" onclick={() => api.playChime(chime)}><Icon name="play" size={20} /></button>{/if}
      </div>
      {#if writing}
        <div class="row" transition:reveal><textarea class="input" aria-label="Notes" placeholder="Notes" bind:value={notes} rows="3"></textarea></div>
      {:else}
        <Row icon="edit" title="Notes" onclick={() => (writing = true)} />
      {/if}
    </div>
    <SourceLink {notes} />
  {/if}

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#snippet footer()}
    {#if item}<button class="btn btn-large" aria-label="Archive" title="Archive" onclick={remove} disabled={busy}><Icon name="archive" size={22} /></button>{/if}
    <button class="btn btn-primary btn-large grow" onclick={save} disabled={busy}>{item ? "Save" : kind === "timer" && startTimer ? "Start" : "Add"}</button>
  {/snippet}
</Modal>

<style>
  .grow { flex: 1; }
  .side { flex: 1; width: auto; min-width: 0; margin-left: auto; padding-inline: 0.9rem; max-width: 13rem; }
  .row .row-title { flex: none; }
  .row .bell { flex: 1; display: flex; align-items: center; gap: 1rem; min-width: 0; }
  .bell select { flex: 1; min-width: 0; padding-inline: 0.9rem; }
  textarea { min-height: 5rem; }
  .error { margin: 0; color: var(--ringing); }
</style>
