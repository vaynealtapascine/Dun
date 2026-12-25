<script lang="ts">
  import Modal from "../../lib/components/Modal.svelte";
  type Choice = number | "tomorrow" | null;
  let { open = $bindable(false), muted, onpick }: { open?: boolean; muted: boolean; onpick: (choice: Choice) => void } = $props();
  const pick = (choice: Choice) => { open = false; onpick(choice); };
</script>

<Modal bind:open title="Mute">
  <div class="segmented tall" role="group" aria-label="Mute for">
    <button onclick={() => pick(15)}>15 min</button>
    <button onclick={() => pick(60)}>1 hour</button>
    <button onclick={() => pick("tomorrow")}>Tomorrow</button>
  </div>
  <p>Mutes every synced device</p>
  {#if muted}<button class="btn btn-primary btn-large" onclick={() => pick(null)}>Unmute</button>{/if}
</Modal>

<style>
  .tall button { min-height: 4rem; font-size: 1rem; }
  .tall button:first-child { border-start-start-radius: 1.75rem; border-end-start-radius: 1.75rem; }
  .tall button:last-child { border-start-end-radius: 1.75rem; border-end-end-radius: 1.75rem; }
  p { margin: 0; font-size: 0.875rem; color: var(--fg-muted); }
</style>
