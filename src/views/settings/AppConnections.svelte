<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { app } from "../../lib/stores/app.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import Row from "../../lib/components/Row.svelte";

  type Connection = { enabled: boolean; running: boolean; url: string; token: string; error: string | null };
  let connection = $state<Connection | null>(null);
  let error = $state("");
  let busy = $state(false);
  let showKey = $state(false);

  $effect(() => { invoke<Connection>("integration_status").then((s) => (connection = s)).catch((e) => (error = String(e))); });

  async function change(command: string, args?: Record<string, unknown>) {
    busy = true;
    error = "";
    try { connection = await invoke<Connection>(command, args); }
    catch (e) { error = String(e); }
    finally { busy = false; }
  }

  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); app.notify(`${label} copied`); }
    catch { error = "Couldn't copy. Select it and copy it yourself."; showKey = true; }
  }
</script>

{#if connection}
  <div class="rows">
    <Row icon="link" title="Let apps use Dun" note={connection.enabled ? (connection.running ? "Ready" : "Unavailable") : "Read items, add reminders, run timers"} checked={connection.enabled} disabled={busy}
      onchange={(enabled) => change("integration_set_enabled", { enabled })} />
    {#if connection.enabled}
      <div class="row">
        <span class="row-text"><span class="row-note">Address</span><input class="value" aria-label="Address" readonly value={connection.url} /></span>
        <button class="btn" aria-label="Copy address" onclick={() => copy(connection!.url, "Address")}><Icon name="copy" size={20} /></button>
      </div>
      <div class="row">
        <span class="row-text"><span class="row-note">Key</span><input class="value" aria-label="Key" readonly type={showKey ? "text" : "password"} value={connection.token} /></span>
        <button class="btn" aria-pressed={showKey} onclick={() => (showKey = !showKey)}>{showKey ? "Hide" : "Show"}</button>
        <button class="btn" aria-label="Copy key" onclick={() => copy(connection!.token, "Key")}><Icon name="copy" size={20} /></button>
      </div>
      <Row icon="reset" title="New key" note="Connected apps will need it" disabled={busy} onclick={() => change("integration_rotate_token")} />
    {/if}
  </div>
  <p class="hint">Works on this PC only, while Dun is running.</p>
  {#if connection.error}<p class="warn" role="alert">{connection.error}</p>{/if}
{/if}
{#if error}<p class="warn" role="alert">{error}</p>{/if}

<style>
  .value { width: 100%; min-width: 0; padding: 0; border: 0; border-radius: 4px; background: none; font-size: 1rem; text-overflow: ellipsis; }
  .btn { flex: none; padding-inline: 0.9rem; }
</style>
