<script lang="ts">
  import Icon from "./Icon.svelte";
  import Modal from "./Modal.svelte";
  let { onsnooze, compact = false }: {
    onsnooze: (minutes: number) => void;
    /** Just the icon, for a row of icon buttons. */
    compact?: boolean;
  } = $props();
  const OPTIONS: [number, string][] = [[1, "1 minute"], [5, "5 minutes"], [15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"]];
  let open = $state(false);
</script>
{#if compact}
  <button aria-label="Snooze" title="Snooze" aria-haspopup="dialog" onclick={() => (open = true)}><Icon name="snooze" size="1.9rem" /></button>
{:else}
  <button class="btn" aria-haspopup="dialog" onclick={() => (open = true)}>Snooze</button>
{/if}
<Modal bind:open title="Snooze for">
  <div class="options">
    {#each OPTIONS as [minutes, label] (minutes)}
      <button class="btn" onclick={() => { open = false; onsnooze(minutes); }}>{label}</button>
    {/each}
  </div>
</Modal>
<style>
  .options { display: grid; grid-template-columns: repeat(2, 1fr); gap: 3px; }
  .options .btn { min-height: 4rem; border-radius: 8px; font-size: 1.0625rem; }
  .options .btn:nth-child(1) { border-start-start-radius: 1.75rem; }
  .options .btn:nth-child(2) { border-start-end-radius: 1.75rem; }
  .options .btn:nth-last-child(2) { border-end-start-radius: 1.75rem; }
  .options .btn:last-child { border-end-end-radius: 1.75rem; }
</style>
