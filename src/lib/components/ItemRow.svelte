<script lang="ts">
  import type { ItemView } from "../api/types";
  import { api } from "../api/commands";
  import { clock, dayDiff, repeatLabel, when } from "../format";
  import { haptic } from "../motion";
  import { overdueReadout, selectReminderCountdown, splitReminderCountdown, splitReminderReadout } from "../reminderCountdown";
  import { app } from "../stores/app.svelte";
  import Cookie from "./Cookie.svelte";
  import Icon from "./Icon.svelte";
  import ItemActions from "./ItemActions.svelte";
  import SnoozeMenu from "./SnoozeMenu.svelte";
  import TagDot from "./TagDot.svelte";

  let { item, onedit }: { item: ItemView; onedit: (item: ItemView) => void } = $props();
  let menu: ItemActions;

  const HELD = { quiet: "Held for quiet hours", mute: "Muted", handoff: "Waiting on your phone" } as const;

  const now = $derived(app.now);
  const tag = $derived(app.tag(item.tag));
  const due = $derived(item.status.kind === "due" ? item.status : null);
  const occurrence = $derived(due?.occurrence ?? null);
  const ringing = $derived(!!due && !due.snoozed && item.ring?.held == null);

  const subtitle = $derived.by(() => {
    const s = item.status;
    switch (s.kind) {
      case "due":
        if (s.snoozed) return "Snoozed";
        if (item.ring?.held) return HELD[item.ring.held];
        if (s.firstMissed != null && s.missedCount > 1) return `Missed ${s.missedCount}× since ${when(s.firstMissed, now)}`;
        return when(s.occurrence, now);
      case "upcoming":
        // The heading above already says today or tomorrow.
        return dayDiff(s.at, now) <= 1 ? clock(s.at) : when(s.at, now);
      case "idle":
        return "Done";
      case "unscheduled":
        return "Made by a newer Dun";
    }
  });
  const repeats = $derived(!due && item.schedule?.kind === "recurring" ? repeatLabel(item.schedule.recurrence.rule) : null);

  const target = $derived(selectReminderCountdown(item.status, now));
  const value = $derived(target ? splitReminderCountdown(now, target.at) : null);
  const readout = $derived.by(() => {
    if (!value) return null;
    return ringing ? { leading: "", rest: overdueReadout(value) } : splitReminderReadout(value);
  });
  const length = $derived(readout ? readout.leading.length + readout.rest.length : 0);

  /**
   * Shows the check from the tap until the row has left. A recurring reminder
   * (or a failed Done) stays in the list, so the check clears again after.
   */
  let completing = $state(false);
  async function done() {
    if (completing) return;
    completing = true;
    haptic(10);
    await app.run(() => api.done(item.id, occurrence));
    setTimeout(() => (completing = false), 500);
  }
</script>

<div class="reminder" role="group" aria-label={item.title} class:ringing class:waiting={!!due && !ringing} class:completing oncontextmenu={(e) => menu.openAt(e)}>
  <button class="open" aria-label="Edit {item.title}" onclick={() => onedit(item)}></button>
  <span class="badge" aria-hidden="true">
    <Cookie points={ringing ? 10 : 8} /><span><Icon name={completing ? "check" : due?.snoozed ? "snooze" : due && !ringing ? "bellOffFill" : "bellFill"} size={ringing ? "3.375rem" : "1.625rem"} /></span>
  </span>
  <div class="text">
    <div class="title">{item.title}</div>
    <div class="sub">
      <span class="when">{subtitle}{repeats ? ` · ${repeats}` : ""}</span>
      {#if tag}<span class="tag"><TagDot color={tag.color} />{tag.name}</span>{/if}
    </div>
    {#if readout && target && value}
      <div class="time digits" class:long={length > 8} class:longer={length > 11} role="timer" aria-live="off" aria-label="{item.title}: {target.label} {value.spoken}">
        <span aria-hidden="true"><span class="zeros">{readout.leading}</span>{readout.rest}</span>
      </div>
    {/if}
  </div>
  <div class="actions">
    {#if ringing}<SnoozeMenu compact onsnooze={(m) => app.run(() => api.snooze(item.id, m, occurrence))} />{/if}
    <button class="done" aria-label="Mark “{item.title}” done" title="Done" onclick={done}><Icon name="check" size="1.75rem" /></button>
  </div>
  <ItemActions bind:this={menu} {item} {onedit} trigger={false} />
</div>

<style>
  .reminder {
    position: relative; display: grid; grid-template-columns: 3.375rem minmax(0, 1fr) auto; align-items: center; gap: 0 0.875rem;
    min-height: 6.5rem; padding: 0.75rem 0.875rem 0.75rem 1rem; border-radius: var(--radius-row); background: var(--bg-raised); color: var(--fg);
    transition: background-color var(--dur-slow) ease-out, color var(--dur-slow) ease-out;
  }
  /* The whole card opens it; the buttons sit on top. */
  .open { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; background: none; cursor: pointer; }
  .open:focus-visible { outline-offset: -3px; }
  @media (hover: hover) { .open:hover { background: color-mix(in srgb, var(--fg) 5%, transparent); } }
  .badge { position: relative; aspect-ratio: 1; color: var(--container); pointer-events: none; }
  .badge > span { position: absolute; inset: 0; display: grid; place-items: center; color: var(--accent); }
  .text { min-width: 0; text-align: right; pointer-events: none; }
  .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--accent); font-size: 1.125rem; line-height: 1.3; }
  .sub { display: flex; justify-content: flex-end; gap: 0.5rem; min-width: 0; font-size: 0.8125rem; line-height: 1.35; }
  .when { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { display: inline-flex; align-items: center; gap: 0.3rem; flex: none; max-width: 45%; overflow: hidden; white-space: nowrap; }
  .time { color: var(--accent); font-size: 1.8125rem; font-weight: 700; font-stretch: 60%; line-height: 1.15; }
  .zeros { color: var(--soft); }
  .actions { position: relative; display: flex; gap: 3px; }
  .actions > :global(button) {
    display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; cursor: pointer; background: var(--accent); color: var(--accent-fg);
    transition: border-radius var(--dur) var(--ease-out), background-color var(--dur-fast) ease-out;
  }
  .done { width: 2.75rem; height: 4.75rem; }
  .actions > :global(button:active) { border-radius: 1.25rem; }
  @media (hover: hover) { .actions > :global(button:hover) { filter: brightness(0.94); } }

  .waiting { background: var(--container); color: var(--on-container); }
  .waiting .badge { color: var(--bg-raised); }
  .waiting .title, .waiting .time { color: var(--on-container); }
  .waiting .open + .badge > span { color: var(--on-container); }

  .ringing {
    grid-template-columns: 7rem minmax(0, 1fr); grid-template-rows: 1fr auto; gap: 0.625rem 1rem; min-height: 11.125rem; padding: 1.125rem 1.25rem 1.125rem 1.375rem;
    border-radius: var(--radius-card); background: var(--alarm); color: var(--alarm-fg);
  }
  .ringing .badge { grid-row: 1 / -1; color: var(--alarm-shape); }
  .ringing .badge > span { color: #fbf3e5; animation: shake 0.7s var(--ease-in-out) 2; }
  @keyframes shake { 20%, 60% { transform: rotate(12deg); } 40%, 80% { transform: rotate(-12deg); } }
  .ringing .text { display: grid; grid-template-columns: minmax(0, 1fr); }
  .ringing .title { color: inherit; }
  .ringing .sub { order: 1; }
  .ringing .time { color: inherit; font-size: 3.125rem; font-weight: 800; font-stretch: 100%; line-height: 1; }
  .ringing .time.long { font-size: 2.25rem; font-stretch: 70%; line-height: 1.35; }
  .time.longer { font-stretch: 45%; }
  .ringing .actions { justify-content: flex-end; }
  .ringing .actions > :global(button) { width: 6.25rem; height: 3.125rem; background: var(--shape); color: var(--shape-ink); }
  .ringing .actions > :global(button:first-child) { border-start-start-radius: 1.5625rem; border-end-start-radius: 1.5625rem; }
  .ringing .actions > :global(button:last-child) { border-start-end-radius: 1.5625rem; border-end-end-radius: 1.5625rem; }
  .ringing .actions > .done { background: #fbf3e5; color: #b93a22; }
  .ringing :global(button:focus-visible) { outline-color: var(--alarm-fg); }

  .completing .done { animation: check-in var(--dur-slow) var(--spring); background: var(--ok); color: var(--bg); }
  @keyframes check-in { from { transform: scale(0.8); } }

  @media (max-width: 350px) {
    .ringing { grid-template-columns: 5rem minmax(0, 1fr); }
    .ringing .time.long { font-size: 1.75rem; }
    .ringing .actions > :global(button) { width: 5rem; }
  }
</style>
