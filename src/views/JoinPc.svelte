<script lang="ts">
  import { api, errorText } from "../lib/api/commands";
  import { app } from "../lib/stores/app.svelte";
  import Modal from "../lib/components/Modal.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let invite = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  $effect(() => {
    if (!open) {
      invite = "";
      error = null;
    }
  });

  async function join() {
    if (!invite.trim()) return;
    busy = true;
    error = null;
    try {
      const name = await api.pairingJoin(invite.trim());
      app.notify(`Paired with ${name}`);
      open = false;
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal bind:open title="Join another PC">
  <p class="how">On the other PC: Settings › Sync › Pair a device › Copy link</p>
  <input class="name-field" aria-label="Pairing link" placeholder="Paste link" spellcheck="false" bind:value={invite} onkeydown={(e) => e.key === "Enter" && join()} />
  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#snippet footer()}
    <button class="btn btn-primary btn-large grow" disabled={busy || !invite.trim()} onclick={join}>{busy ? "Pairing…" : "Pair"}</button>
  {/snippet}
</Modal>

<style>
  .how, .error { margin: 0; }
  .how { color: var(--fg-muted); }
  .grow { flex: 1; }
  .error { color: var(--ringing); }
</style>
