<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import type { ChimeRef, Ms } from "../../lib/api/types";
  import { relative } from "../../lib/format";
  import { app } from "../../lib/stores/app.svelte";
  import Hero from "../../lib/components/Hero.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import Row from "../../lib/components/Row.svelte";
  import WhoRings from "./WhoRings.svelte";

  type PhoneSync = {
    paired: boolean;
    pcName: string | null;
    lastSeenAt: Ms | null;
    addrs: string[];
    chime: ChimeRef;
    /** Set when this phone's clock and the PC's disagree enough to matter. */
    skewMs: number | null;
    /** A newer build waiting on the PC. */
    update: { version: string; size: number; sha256: string } | null;
  };

  let sync = $state<PhoneSync | null>(null);
  let invite = $state("");
  let busy = $state(false);
  let installing = $state(false);
  let error = $state<string | null>(null);
  const pc = $derived(sync?.pcName ?? "Your PC");
  const synced = $derived(sync?.lastSeenAt ? `Synced ${relative(sync.lastSeenAt, app.now)}` : "Not synced yet");

  $effect(() => { void attempt(refresh); });

  async function refresh() {
    sync = await invoke<PhoneSync>("sync_status");
  }

  async function attempt(work: () => Promise<void>) {
    busy = true;
    error = null;
    try {
      await work();
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  const pair = () => attempt(async () => {
    const name = await invoke<string>("pair_with_pc", { invite: invite.trim(), name: deviceName() });
    invite = "";
    app.notify(`Paired with ${name}`);
    await refresh();
  });

  const syncNow = () => attempt(async () => {
    sync = await invoke<PhoneSync>("sync_now");
    app.notify("Synced");
  });

  /** Downloads, then hands it to Android's installer, which asks before replacing anything. */
  async function install() {
    installing = true;
    await attempt(async () => { await invoke("install_update"); });
    installing = false;
  }

  async function forget() {
    if (!confirm(`Forget ${pc}? Your reminders stay on this phone.`)) return;
    await app.run(() => invoke("forget_pc"));
    await attempt(refresh);
  }

  /** Something recognisable in the PC's device list. */
  function deviceName(): string {
    const match = navigator.userAgent.match(/Android[^;]*;\s*([^)]+)\)/);
    return match?.[1]?.split(" Build")[0]?.trim() || "Phone";
  }
</script>

{#snippet actions()}
  <button class="btn" onclick={forget}>Forget</button>
  <button class="btn btn-primary" disabled={busy} onclick={syncNow}><Icon name="sync" size={22} /> Sync</button>
{/snippet}

{#if sync?.paired}
  {#if sync.update}
    <Hero icon="download" title="Dun {sync.update.version}" note="{(sync.update.size / 1e6).toFixed(1)} MB">
      <button class="btn btn-primary" disabled={installing} onclick={install}>{installing ? "Downloading…" : "Install"}</button>
    </Hero>
    <div class="rows"><Row icon="computer" title={pc} note={synced} /></div>
    <div class="actions">{@render actions()}</div>
  {:else}
    <Hero icon="check" title={pc} note={synced} tone="ok">{@render actions()}</Hero>
  {/if}
  {#if sync.skewMs != null}
    <p class="warn">This phone's clock is {Math.abs(Math.round(sync.skewMs / 1000))} s {sync.skewMs > 0 ? "ahead of" : "behind"} {pc}. Set both to update the time automatically.</p>
  {/if}
  <WhoRings />
{:else if sync}
  <Hero icon="sync" title="On your PC" note="Settings › Sync › Pair a device › Copy link" />
  <label class="icon-field link"><span class="sr-only">Pairing link</span>
    <input placeholder="Paste link" autocapitalize="off" autocorrect="off" spellcheck="false" bind:value={invite} onkeydown={(e) => e.key === "Enter" && invite.trim() && pair()} /><Icon name="link" size={24} />
  </label>
  <button class="btn btn-large" class:btn-primary={!!invite.trim()} disabled={busy || !invite.trim()} onclick={pair}>{busy ? "Pairing…" : "Pair"}</button>
{/if}
{#if error}<p class="warn" role="alert">{error}</p>{/if}

<style>
  .actions { display: flex; gap: 0.375rem; }
  .actions .btn { min-height: 3.25rem; border-radius: 1.625rem; }
  .actions .btn:last-child { flex: 1; }
  .link { padding: 0 1.25rem; border-radius: 1.375rem; }
  .link input { min-height: 3.875rem; font-size: 1.0625rem; }
</style>
