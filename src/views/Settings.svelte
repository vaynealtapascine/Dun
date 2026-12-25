<script lang="ts" module>
  export const PAGES = {
    home: "Settings", alerts: "Alerts", ringing: "Ringing", chime: "Chime", sync: "Sync", history: "History", tags: "Tags",
    pc: "This PC", apps: "App connections", backup: "Backup",
  } as const;
  export type SettingsPage = keyof typeof PAGES;
</script>

<script lang="ts">
  import { isPhone } from "../lib/platform";
  import AlertSettings from "./settings/AlertSettings.svelte";
  import AppConnections from "./settings/AppConnections.svelte";
  import BackupSettings from "./settings/BackupSettings.svelte";
  import ChimeSettings from "./settings/ChimeSettings.svelte";
  import History from "./History.svelte";
  import PcSettings from "./settings/PcSettings.svelte";
  import PcSync from "./settings/PcSync.svelte";
  import PhoneSync from "./settings/PhoneSync.svelte";
  import Ringing from "./settings/Ringing.svelte";
  import SettingsHome from "./settings/SettingsHome.svelte";
  import TagSettings from "./settings/TagSettings.svelte";

  let { page, onopen }: { page: SettingsPage; onopen: (page: SettingsPage) => void } = $props();
</script>

<div class="page">
  {#if page === "home"}<SettingsHome {onopen} />
  {:else if page === "alerts"}<AlertSettings {onopen} />
  {:else if page === "ringing"}<Ringing />
  {:else if page === "chime"}<ChimeSettings />
  {:else if page === "sync"}{#if isPhone}<PhoneSync />{:else}<PcSync />{/if}
  {:else if page === "history"}<History />
  {:else if page === "tags"}<TagSettings />
  {:else if page === "pc"}<PcSettings />
  {:else if page === "apps"}<AppConnections />
  {:else}<BackupSettings />{/if}
</div>

<style>
  .page { display: grid; gap: 0.75rem; }
  .page :global(.hint) { margin: 0; padding: 0 0.6875rem; font-size: 0.875rem; color: var(--fg-muted); }
  .page :global(.warn) { margin: 0; padding: 0.9rem 1.1rem; border-radius: var(--radius); background: var(--container); color: var(--on-container); font-size: 0.9375rem; overflow-wrap: anywhere; }
  .page :global(.section) { padding: 0 0.6875rem; }
</style>
