<script lang="ts">
  import { untrack } from "svelte";
  import type { PairingView, SyncStatus } from "../lib/api/types";
  import { api } from "../lib/api/commands";
  import { app } from "../lib/stores/app.svelte";
  import Hero from "../lib/components/Hero.svelte";
  import Modal from "../lib/components/Modal.svelte";
  import Row from "../lib/components/Row.svelte";

  let { open = $bindable(false), status }: { open?: boolean; status: SyncStatus | null } = $props();

  let pairing = $state<PairingView | null>(null);
  let error = $state<string | null>(null);
  let copied = $state(false);

  // Whoever pairs shows up in `status.peers`; one more than when this dialog
  // opened means the device got through. Must be state, or the count it's
  // compared against never updates.
  const pairedCount = $derived(status?.peers.length ?? 0);
  let countAtOpen = $state<number | null>(null);
  const justPaired = $derived(countAtOpen !== null && pairedCount > countAtOpen);

  const secondsLeft = $derived(pairing ? Math.max(0, Math.round((pairing.expiresAt - app.now) / 1000)) : 0);
  const expired = $derived(!!pairing && secondsLeft === 0);

  $effect(() => {
    if (open) {
      untrack(start);
    } else {
      pairing = null;
      countAtOpen = null;
    }
  });

  async function start() {
    error = null;
    copied = false;
    countAtOpen = status?.peers.length ?? 0;
    pairing = (await app.run(() => api.pairingOpen())) ?? null;
    if (!pairing) error = app.error;
  }

  function close() {
    api.pairingClose().catch(() => {});
    open = false;
  }

  async function copyLink() {
    if (!pairing) return;
    await navigator.clipboard.writeText(pairing.uri);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
</script>

<Modal bind:open title="Pair a device">
  {#if justPaired}
    <Hero icon="check" title={status?.peers.at(-1)?.name ?? "Paired"} note="Paired" tone="ok" />
  {:else if pairing}
    <div class="qr" class:expired>
      <!-- Generated locally by Dun, not user content. -->
      {@html pairing.qrSvg}
    </div>
    <div class="code digits" class:expired>{pairing.code.slice(0, 3)} {pairing.code.slice(3)}</div>
    <p class="timing">
      {#if expired}Expired{:else}{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}{pairing.triesLeft < 5 ? ` · ${pairing.triesLeft} tries left` : ""}{/if}
    </p>
    <div class="rows">
      <Row icon={copied ? "check" : "link"} title={copied ? "Copied" : "Copy link"} note="Paste it in Dun on the other device: Settings › Sync" onclick={copyLink} disabled={expired} />
    </div>
  {:else if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  {#snippet footer()}
    {#if expired}<button class="btn btn-primary btn-large grow" onclick={start}>New code</button>
    {:else}<button class="btn btn-large grow" class:btn-primary={justPaired} onclick={close}>{justPaired ? "Done" : "Cancel"}</button>{/if}
  {/snippet}
</Modal>

<style>
  .qr { display: grid; place-items: center; padding: 1.5rem; border-radius: var(--radius-card); background: #fff3dd; }
  .qr :global(svg) { display: block; width: min(12.5rem, 34vh); height: auto; border-radius: 6px; }
  .expired { opacity: 0.35; }
  .code { text-align: center; font-size: 2.5rem; }
  .timing { margin: -0.6rem 0 0; text-align: center; font-size: 0.875rem; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
  .grow { flex: 1; }
  .error { margin: 0; color: var(--ringing); }
</style>
