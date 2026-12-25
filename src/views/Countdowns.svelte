<script lang="ts">
  import type { Countdown } from "../lib/api/types";
  import { sortCountdowns } from "../lib/countdown";
  import { app } from "../lib/stores/app.svelte";
  import { ms, reorder, rowIn, rowOut } from "../lib/motion";
  import { fade } from "svelte/transition";
  import CountdownCard from "../lib/components/CountdownCard.svelte";
  import Empty from "../lib/components/Empty.svelte";

  let { query = "", onedit, onshow }: { query?: string; onedit: (c: Countdown) => void; onshow: (c: Countdown) => void } = $props();

  const entries = $derived(
    sortCountdowns(
      (app.snapshot?.countdowns ?? []).filter((c) => `${c.title} ${c.notes}`.toLowerCase().includes(query.toLowerCase())),
      app.now,
    ),
  );
</script>

{#if entries.length === 0}
  {#if query}
    <p class="none muted" in:fade={{ duration: ms(200) }}>No matching countdowns</p>
  {:else}
    <Empty icon="calendarFill" text="Birthdays, trips, days since you quit" />
  {/if}
{:else}
  <div class="list" role="list">
    {#each entries as { countdown, reading } (countdown.id)}
      <div role="listitem" animate:reorder in:rowIn out:rowOut>
        <CountdownCard {countdown} {reading} {onedit} {onshow} />
      </div>
    {/each}
  </div>
{/if}

<style>
  .list { display: grid; gap: var(--list-gap, 0.375rem); }
  .none { padding: 4rem 1rem; text-align: center; }
</style>
