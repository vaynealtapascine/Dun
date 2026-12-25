<script lang="ts">
  import { listen } from "@tauri-apps/api/event";
  import type { SyncStatus } from "../../lib/api/types";
  import { api } from "../../lib/api/commands";
  import { relative } from "../../lib/format";
  import { app } from "../../lib/stores/app.svelte";
  import Row from "../../lib/components/Row.svelte";
  import JoinPc from "../JoinPc.svelte";
  import Pairing from "../Pairing.svelte";
  import WhoRings from "./WhoRings.svelte";

  let sync = $state<SyncStatus | null>(null);
  let error = $state<string | null>(null);
  let pairing = $state(false);
  let joining = $state(false);

  $effect(() => {
    api.syncStatus().then((s) => (sync = s)).catch(() => {});
    const changed = listen<SyncStatus>("sync-changed", (e) => (sync = e.payload));
    return () => void changed.then((f) => f());
  });

  async function setEnabled(enabled: boolean, skipFirewall = false) {
    error = null;
    try {
      await api.syncSetEnabled(enabled, skipFirewall);
      sync = await api.syncStatus();
    } catch (e) {
      error = String(e);
    }
  }

  async function forget(deviceId: string, name: string) {
    if (!confirm(`Forget ${name}? It will stop syncing until you pair it again.`)) return;
    await app.run(() => api.forgetPeer(deviceId));
    sync = await api.syncStatus();
  }

  const address = $derived.by(() => {
    if (!sync?.enabled) return null;
    if (!sync.listening) return "Not listening yet";
    return sync.addrs.length ? `${sync.addrs.join(" · ")}, port ${sync.port}` : `Port ${sync.port}`;
  });
</script>

<div class="rows">
  <Row icon="sync" title="Sync over your network" note={address} checked={sync?.enabled ?? false} onchange={(on) => setEnabled(on)} />
</div>
{#if error}
  <p class="warn" role="alert">{error}</p>
  <button class="btn btn-large" onclick={() => setEnabled(true, true)}>Turn on anyway</button>
{/if}

{#if sync?.enabled}
  {#if sync.publicNetworks.length > 0}
    <p class="warn">
      Windows has {sync.publicNetworks.join(" and ")} set to Public, which blocks your other devices. Change {sync.publicNetworks.length > 1 ? "them" : "it"} to Private in Windows' network settings.
    </p>
  {/if}
  {#if sync.peers.length > 0}
    <div class="rows">
      {#each sync.peers as peer (peer.deviceId)}
        <Row icon={peer.isPc ? "computer" : "phone"} title={peer.name} note={peer.lastSeenAt ? `Synced ${relative(peer.lastSeenAt, app.now)}` : "Not synced yet"}>
          {#snippet trail()}<button class="btn" aria-label="Forget {peer.name}" onclick={() => forget(peer.deviceId, peer.name)}>Forget</button>{/snippet}
        </Row>
      {/each}
    </div>
  {/if}
  <div class="buttons">
    <button class="btn btn-primary btn-large" onclick={() => (pairing = true)}>Pair a device</button>
    <button class="btn btn-large" onclick={() => (joining = true)}>Join another PC</button>
  </div>
  {#if sync.peers.length > 0}<WhoRings />{/if}
{/if}

<Pairing bind:open={pairing} status={sync} />
<JoinPc bind:open={joining} />

<style>
  .buttons { display: flex; flex-wrap: wrap; gap: 0.375rem; }
  .buttons .btn { flex: 1 1 10rem; }
</style>
