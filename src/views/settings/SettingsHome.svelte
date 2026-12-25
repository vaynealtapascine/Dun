<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { api } from "../../lib/api/commands";
  import { when } from "../../lib/format";
  import { isPhone } from "../../lib/platform";
  import { app } from "../../lib/stores/app.svelte";
  import { setup } from "../../lib/stores/setup.svelte";
  import Hero from "../../lib/components/Hero.svelte";
  import Row from "../../lib/components/Row.svelte";
  import MuteSheet from "./MuteSheet.svelte";
  import type { SettingsPage } from "../Settings.svelte";

  let { onopen }: { onopen: (page: SettingsPage) => void } = $props();

  let version = $state("");
  let muting = $state(false);
  const mutedUntil = $derived(app.snapshot?.settings.muteUntil ?? 0);
  $effect(() => { invoke<string>("app_version").then((v) => (version = v)).catch(() => {}); });
  $effect(() => (isPhone ? setup.watch() : undefined));
</script>

{#if setup.missing.length > 0}
  <Hero icon="alert" title="Dun may not ring on time" tone="alert">
    <button class="btn btn-primary" onclick={() => onopen("ringing")}>Fix</button>
  </Hero>
{/if}

<div class="rows">
  <Row icon="bellFill" title="Alerts" onclick={() => onopen("alerts")} />
  <Row icon="note" title="Chime" onclick={() => onopen("chime")} />
  <Row icon="bellOffFill" title="Mute" value={mutedUntil > app.now ? `Until ${when(mutedUntil, app.now)}` : null} onclick={() => (muting = true)} />
</div>
<div class="rows">
  <Row icon="sync" title="Sync" onclick={() => onopen("sync")} />
  <Row icon="historyFill" title="History" onclick={() => onopen("history")} />
  <Row icon="tag" title="Tags" onclick={() => onopen("tags")} />
</div>
{#if !isPhone}
  <div class="rows">
    <Row icon="computer" title="This PC" onclick={() => onopen("pc")} />
    <Row icon="link" title="App connections" onclick={() => onopen("apps")} />
    <Row icon="download" title="Backup" onclick={() => onopen("backup")} />
  </div>
{/if}
{#if version}<p class="hint">Dun {version}</p>{/if}

<MuteSheet bind:open={muting} muted={mutedUntil > app.now} onpick={(minutes) => app.run(() => (minutes === null ? api.unmute() : minutes === "tomorrow" ? api.muteUntilTomorrow() : api.muteFor(minutes)))} />
