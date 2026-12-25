<script lang="ts">
  import type { ItemView } from "../lib/api/types";
  import { formatShort } from "../lib/duration";
  import { groupTimers } from "../lib/grouping";
  import { app } from "../lib/stores/app.svelte";
  import { enterFrom, reorder, rowIn, rowOut } from "../lib/motion";
  import { timerReading } from "../lib/timer";
  import Cookie from "../lib/components/Cookie.svelte";
  import Dial from "../lib/components/Dial.svelte";
  import SwipeToArchive from "../lib/components/SwipeToArchive.svelte";
  import TimerCard from "../lib/components/TimerCard.svelte";

  let { items, onedit, onfill }: {
    items: ItemView[];
    onedit: (item: ItemView) => void;
    onfill: (item: ItemView) => void;
  } = $props();

  const buckets = $derived(groupTimers(items));
  const timers = $derived([...buckets.active, ...buckets.idle]);

  /** Matches each card's own corners, for the archive surface behind it. */
  const RADIUS = { ringing: "3rem", ready: "var(--radius-row)" } as const;
  const radius = (item: ItemView) => {
    const phase = timerReading(item, app.now).phase;
    return phase === "ringing" || phase === "ready" ? RADIUS[phase] : "var(--radius-card)";
  };
</script>

<!-- Always present, so the last timer can leave with the same motion as the rest. -->
<div class="timers" role="list" aria-label="Timers">
  {#each timers as item (item.id)}
    <div role="listitem" style:--swipe-radius={radius(item)} animate:reorder in:rowIn out:rowOut>
      <SwipeToArchive label={item.title} onarchive={() => app.archive(item)}>
        <TimerCard {item} {onedit} {onfill} />
      </SwipeToArchive>
    </div>
  {/each}
</div>

{#if timers.length === 0}
  <div class="empty" in:enterFrom={{ y: 12 }}>
    <div class="art">
      <Cookie points={12} depth={0.035} />
      <div class="dial"><Dial fraction={1} /></div>
    </div>
    <div class="chips" role="group" aria-label="Start a preset">
      {#each app.presets.slice(0, 4) as preset (preset.id)}
        <button class="chip" onclick={() => app.startPreset(preset)} aria-label="Start {preset.name}, {formatShort(preset.durationMs)}">{preset.name} · {formatShort(preset.durationMs)}</button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .timers { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--list-gap, 0.375rem); }
  .empty { display: grid; justify-items: center; gap: 1.9rem; padding: min(8.5rem, 14vh) 1rem 0; }
  .art {
    --d-outer: var(--container); --d-mid: var(--bg-raised); --d-core: var(--bg-sunken); --d-hand: var(--accent); --d-pin: var(--bg);
    position: relative; width: 15.6rem; aspect-ratio: 1; color: var(--bg-sunken);
  }
  .art .dial { position: absolute; inset: 24%; }
  .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
  .chip { height: 2.75rem; padding: 0 1.1rem; border: 0; border-radius: 12px; background: var(--bg-sunken); color: var(--fg); cursor: pointer; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; transition: background-color var(--dur-fast) ease-out; }
  .chip:active { background: var(--container); }
</style>
