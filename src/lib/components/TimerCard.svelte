<script lang="ts">
  import type { ItemView } from "../api/types";
  import { api, type TimerAction } from "../api/commands";
  import { formatCountdown, formatReady } from "../duration";
  import { timerReading } from "../timer";
  import { app } from "../stores/app.svelte";
  import { easeOut, ms } from "../motion";
  import Cookie from "./Cookie.svelte";
  import Dial from "./Dial.svelte";
  import Icon from "./Icon.svelte";
  import ItemActions from "./ItemActions.svelte";
  import SnoozeMenu from "./SnoozeMenu.svelte";
  import SourceLink from "./SourceLink.svelte";
  import TagDot from "./TagDot.svelte";

  let { item, onedit, onfill }: {
    item: ItemView;
    onedit: (item: ItemView) => void;
    /** Fill the screen with this timer. */
    onfill: (item: ItemView) => void;
  } = $props();
  let menu: ItemActions | undefined = $state();

  const r = $derived(timerReading(item, app.now));
  const idle = $derived(r.phase === "ready");
  const occurrence = $derived(item.status.kind === "due" ? item.status.occurrence : null);
  const tag = $derived(app.tag(item.tag));
  const time = $derived(formatCountdown(r.ms));
  const ready = $derived(formatReady(r.duration));
  const spoken = $derived(
    r.phase === "snoozed" ? `${time} until it rings again` : r.phase === "ringing" || r.phase === "held" ? `Finished ${time.replace("-", "")} ago` : `${time} remaining`,
  );
  /** The ringing face settles in, so the change of state reads as one event. */
  function faceIn(_node: Element) {
    return { duration: ms(360), easing: easeOut, css: (t: number, u: number) => `opacity: ${t}; transform: scale(${1 - 0.06 * u});` };
  }

  const act = (action: TimerAction) => app.run(() => api.timer(item.id, action));
  const snooze = (m: number) => app.run(() => api.snooze(item.id, m, occurrence));
</script>

{#snippet name()}
  <div class="name">
    {#if tag}<TagDot color={tag.color} />{/if}
    <button class="edit" aria-label="Edit {item.title}" title="Edit" onclick={() => onedit(item)}>
      {#if !item.transient}<span>{item.title}</span>{/if}
      {#if !idle}<Icon name="edit" size="1rem" />{/if}
    </button>
  </div>
{/snippet}

<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{item.title}: {r.label}</div>
<ItemActions bind:this={menu} {item} {onedit} trigger={false} />

{#if r.phase === "ringing"}
  <article class="card ringing" aria-label={item.title} oncontextmenu={(e) => menu?.openAt(e)}>
    <button class="open" aria-label="Fill the screen with {item.title}" onclick={() => onfill(item)}></button>
    <div class="face" in:faceIn>
      <div class="shape"><Cookie points={10} /></div>
      <div class="dial"><Dial fraction={1} /></div>
      {@render name()}
      <SourceLink notes={item.notes} />
      <div class="time digits" class:long={time.length > 6} class:longer={time.length > 8} role="timer" aria-live="off" aria-label={spoken}>{time.replace("-", "−")}</div>
    </div>
    <div class="actions">
      <SnoozeMenu onsnooze={snooze} />
      <button class="btn done" onclick={() => app.doneTimer(item)}>Done</button>
      <button class="btn" disabled={!r.canStart} onclick={() => act("start")}>Restart</button>
    </div>
  </article>
{:else if !idle}
  <article class="card live {r.phase}" aria-label={item.title} oncontextmenu={(e) => menu?.openAt(e)}>
    <button class="open" aria-label="Fill the screen with {item.title}" onclick={() => onfill(item)}></button>
    <div class="dial"><Dial fraction={r.fraction} ticking={r.phase === "running"} /></div>
    <div class="content">
      {@render name()}
      <SourceLink notes={item.notes} />
      <div class="time digits" class:long={time.length > 5} class:longer={time.length > 7} class:longest={time.length > 9} role="timer" aria-live="off" aria-label={spoken}>{time.replace("-", "−")}</div>
      {#if r.note}<div class="note">{r.note}</div>{/if}
      <div class="actions">
        {#if r.phase === "snoozed" || r.phase === "held"}
          <button aria-label="Restart" title="Restart" disabled={!r.canStart} onclick={() => act("start")}><Icon name="reset" size="1.9rem" /></button>
          <SnoozeMenu onsnooze={snooze} compact />
          <button class="main" aria-label="Done" title="Done" onclick={() => app.doneTimer(item)}><Icon name="check" size="2.2rem" /></button>
        {:else}
          {#if item.transient}
            <button aria-label="Cancel" title="Cancel" onclick={() => app.archive(item)}><Icon name="close" size="2rem" /></button>
          {:else}
            <button aria-label="Reset" title="Reset" onclick={() => act("reset")}><Icon name="reset" size="1.9rem" /></button>
          {/if}
          <button aria-label="Add a minute" title="Add a minute" onclick={() => act("addMinute")}><Icon name="addTime" size="2.25rem" /></button>
          {#if r.phase === "running"}
            <button class="main" aria-label="Pause" title="Pause" onclick={() => act("pause")}><Icon name="pause" size="2rem" /></button>
          {:else}
            <button class="main" aria-label="Resume" title="Resume" onclick={() => act("resume")}><Icon name="play" size="2.1rem" /></button>
          {/if}
        {/if}
      </div>
    </div>
  </article>
{:else}
  <article class="card idle" aria-label={item.title} oncontextmenu={(e) => menu?.openAt(e)}>
    <button class="open" tabindex="-1" aria-hidden="true" onclick={() => onedit(item)}></button>
    <div class="dial"><Dial fraction={1} /></div>
    <div class="content">
      {@render name()}
      <SourceLink notes={item.notes} />
      <div class="time digits" class:longer={ready.empty.length + ready.set.length > 8} aria-label={formatCountdown(r.duration)}><span class="empty">{ready.empty}</span>{ready.set}</div>
    </div>
    <button class="start" aria-label="Start {item.title}" title="Start" disabled={!r.canStart} onclick={() => act("start")}><Icon name="play" size="1.45rem" /></button>
  </article>
{/if}

<style>
  .card {
    position: relative; min-width: 0; user-select: none; -webkit-user-select: none;
    transition: background-color var(--dur-slow) ease-out, color var(--dur-slow) ease-out;
  }
  /* The whole card opens the timer; its own controls sit above that. */
  .open { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; background: none; cursor: pointer; }
  .open:focus-visible { outline-offset: -5px; }
  .dial { pointer-events: none; }
  .content, .face { pointer-events: none; }
  .content :global(button), .face :global(button) { pointer-events: auto; position: relative; }

  .name { display: flex; align-items: center; justify-content: flex-end; gap: 0.45rem; min-width: 0; }
  .edit {
    display: flex; align-items: center; gap: 0.5rem; min-width: 1.5rem; padding: 0; border: 0; border-radius: 6px;
    background: none; color: inherit; font-weight: 500; line-height: 1.2; text-align: right; cursor: pointer;
  }
  /* A finger-sized target around a small line of text. */
  .edit::before { content: ""; position: absolute; inset: -0.7rem -0.6rem; }
  .edit span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .edit :global(svg) { flex: none; opacity: 0.75; }
  .time { min-width: 0; }

  /* Running, paused, snoozed */
  .live {
    --d-outer: var(--fg); --d-mid: var(--accent); --d-core: var(--soft); --d-hand: var(--fg); --d-pin: var(--container);
    display: grid; grid-template-columns: 7.625rem minmax(0, 1fr); align-items: center; gap: 0.75rem;
    min-height: 10rem; padding: 0.65rem 0.55rem 0.65rem 1.5rem;
    border-radius: var(--radius-card); background: var(--bg-sunken); box-shadow: var(--shadow);
  }
  .live .content { display: flex; flex-direction: column; min-width: 0; container-type: inline-size; }
  .live .name { padding-right: 0.5rem; color: var(--accent); font-size: 1.125rem; }
  .live .time { padding-right: 0.35rem; margin: 0.55rem 0 0.65rem; font-size: min(3.625rem, 30cqw); line-height: 0.72; text-align: right; }
  .live .time.long { font-stretch: 62%; }
  .live .time.longer { font-size: min(3.1rem, 23.5cqw); font-stretch: 40%; line-height: 0.85; }
  .live .time.longest { font-size: min(2.7rem, 19.5cqw); font-stretch: 32%; line-height: 0.98; }
  .live .note { margin: -0.2rem 0.5rem 0.4rem 0; color: var(--fg); font-size: 0.875rem; line-height: 1; text-align: right; }
  .live .actions { --off: var(--accent); --off-fg: var(--accent-fg); display: flex; gap: 0.1875rem; }
  .live .actions > :global(button) {
    flex: 1; display: grid; place-items: center; min-width: 0; height: 3.375rem; padding: 0; border: 0; border-radius: 8px;
    background: var(--off); color: var(--off-fg); cursor: pointer;
    transition: background-color var(--dur) ease-out, border-radius var(--dur) var(--ease-out), flex-grow var(--dur-slow) var(--spring);
  }
  .live .actions > :global(button:first-child) { border-start-start-radius: 1.6875rem; border-end-start-radius: 1.6875rem; }
  .live .actions > :global(button:last-child) { border-start-end-radius: 1.6875rem; border-end-end-radius: 1.6875rem; }
  .live .actions > :global(button.main) { background: var(--accent); color: var(--accent-fg); }
  @media (hover: hover) { .live .actions > :global(button:hover) { filter: brightness(0.95); } }
  /* The pressed button swells and its neighbours give way. */
  .live .actions > :global(button:active:not(:disabled)) { flex-grow: 1.18; border-radius: 1.25rem; }

  .paused {
    --d-outer: var(--soft); --d-mid: var(--container); --d-core: var(--bg-raised); --d-hand: var(--accent); --d-pin: var(--bg);
    background: var(--bg-raised);
  }
  .paused .time { color: var(--accent); }
  .paused .actions { --off: var(--soft); --off-fg: var(--on-container); }
  .snoozed, .held {
    --d-outer: var(--accent); --d-mid: var(--soft); --d-core: var(--bg-raised);
    background: var(--ringing-bg);
  }
  .snoozed .name, .held .name { color: inherit; }
  .snoozed .edit :global(svg), .held .edit :global(svg) { color: var(--accent); opacity: 1; }
  .snoozed .actions, .held .actions { --off: var(--bg); --off-fg: var(--fg); }

  /* Ringing */
  .ringing {
    --d-outer: #fbf3e5; --d-mid: var(--dial); --d-core: var(--shape); --d-hand: var(--shape-ink); --d-pin: #fbf3e5;
    display: grid; gap: 1rem; padding: 1.35rem 1.25rem 1.25rem; border-radius: 3rem; overflow: hidden;
    background: var(--alarm); color: var(--alarm-fg); box-shadow: var(--shadow-float);
    container-type: inline-size;
  }
  .ringing .face { position: relative; display: grid; justify-items: center; min-height: 19rem; align-content: start; }
  .ringing .shape { position: absolute; top: -0.1rem; left: 50%; width: min(20.6rem, 100cqw); aspect-ratio: 1; transform: translateX(-50%); color: var(--alarm-shape); }
  .ringing .dial { position: relative; width: 7.375rem; height: 7.375rem; }
  .ringing .name { position: relative; max-width: 100%; margin-top: 3rem; font-size: 1.3rem; justify-content: center; }
  .ringing .edit { font-weight: 750; font-stretch: 103%; font-variation-settings: "ROND" 100; }
  .ringing .edit :global(svg) { display: none; }
  .ringing :global(.source-link) { color: inherit; }
  .ringing .time { position: relative; margin-top: 0.85rem; font-size: min(5.75rem, 28cqw); line-height: 0.72; }
  .ringing .time.long { font-stretch: 62%; }
  .ringing .time.longer { font-size: min(4.5rem, 21cqw); font-stretch: 45%; }
  .ringing .actions { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.27fr) minmax(0, 1fr); gap: 0.25rem; }
  .ringing .actions :global(.btn) { min-height: 4.25rem; padding-inline: 0.25rem; border-radius: 10px; background: var(--shape); color: var(--shape-ink); font-size: 1.125rem; }
  .ringing .actions :global(.btn:first-child) { border-start-start-radius: 2.125rem; border-end-start-radius: 2.125rem; }
  .ringing .actions :global(.btn:last-child) { border-start-end-radius: 2.125rem; border-end-end-radius: 2.125rem; }
  .ringing .actions :global(.btn.done) { border-radius: 2.125rem; background: #fbf3e5; color: #b93a22; }
  @media (hover: hover) { .ringing .actions :global(.btn:hover) { filter: brightness(0.95); } }
  .ringing :global(button:focus-visible) { outline-color: var(--alarm-fg); }
  /* Short windows and sideways phones: Done stays in view. */
  @media (max-height: 640px) {
    .ringing { gap: 0.9rem; padding: 0.9rem 0.9rem 0.9rem; border-radius: 2.4rem; }
    .ringing .dial { display: none; }
    .ringing .face { min-height: 0; }
    .ringing .shape { top: 50%; transform: translate(-50%, -50%); }
    .ringing .name { margin-top: 0; }
    .ringing .time { font-size: min(4.5rem, 24cqw); }
    .ringing .actions :global(.btn) { min-height: 3.375rem; }
  }

  /* Ready */
  .idle {
    --d-outer: var(--container); --d-mid: var(--bg-raised); --d-core: var(--bg-sunken); --d-hand: var(--accent); --d-pin: var(--bg);
    display: grid; grid-template-columns: 3.625rem minmax(0, 1fr) auto; align-items: center; gap: 0.5rem;
    min-height: 5.5rem; padding: 0.6rem 0.75rem 0.6rem 1.125rem;
    border-radius: var(--radius-row); background: var(--bg-raised); color: var(--accent); box-shadow: var(--shadow-row);
  }
  .idle .content { min-width: 0; }
  .idle .name { font-size: 0.9375rem; }
  .idle .edit { max-width: 100%; }
  .idle .time { margin-top: 0.5rem; font-size: 3.4375rem; font-weight: 620; font-stretch: 40%; line-height: 0.72; text-align: right; }
  .idle .time.longer { font-stretch: 30%; }
  .idle .empty { color: var(--soft); }
  .start {
    position: relative; display: grid; place-items: center; width: 2.25rem; height: 3.9375rem; padding: 0; border: 0;
    border-radius: 6px; background: var(--accent); color: var(--accent-fg); cursor: pointer;
    transition: border-radius var(--dur) var(--ease-out), background-color var(--dur-fast) ease-out;
  }
  .start::before { content: ""; position: absolute; inset: -0.6rem -0.75rem -0.6rem -0.4rem; }
  @media (hover: hover) { .start:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 90%, var(--fg)); } }
  .start:active:not(:disabled) { border-radius: 1.125rem; }

  @media (max-width: 379px) {
    .live { grid-template-columns: 6.25rem minmax(0, 1fr); gap: 0.5rem; padding-left: 1.1rem; }
    .live .time { font-size: 3.2rem; }
    .live .time.longer { font-size: 2.6rem; }
    .idle .time.longer { font-size: 3rem; }
  }
</style>
