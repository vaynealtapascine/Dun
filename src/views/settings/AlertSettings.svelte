<script lang="ts">
  import type { Nag, QuietHours } from "../../lib/api/types";
  import { api } from "../../lib/api/commands";
  import { toCivilTime, toTimeInput } from "../../lib/dates";
  import { reveal } from "../../lib/motion";
  import { isPhone } from "../../lib/platform";
  import { app } from "../../lib/stores/app.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import NagSwitch from "../../lib/components/NagSwitch.svelte";
  import Row from "../../lib/components/Row.svelte";
  import type { SettingsPage } from "../Settings.svelte";

  let { onopen }: { onopen: (page: SettingsPage) => void } = $props();

  const settings = $derived(app.snapshot?.settings);
  const GROUPS = [1, 2, 3, 5, 10, 20, 50];
  const groups = $derived([...new Set([...GROUPS, settings?.missedSummaryThreshold ?? 3])].sort((a, b) => a - b));

  function setQuiet(patch: Partial<QuietHours>) {
    if (settings) void app.run(() => api.setSetting("quietHours", { ...settings.quietHours, ...patch }));
  }
</script>

{#if settings}
  <div class="rows">
    <NagSwitch bind:value={() => settings.nagDefault, (nag: Nag) => void app.run(() => api.setSetting("nagDefault", nag))} />
    <label class="row">
      <span class="row-icon"><Icon name="alarm" size="1.375rem" /></span>
      <span class="row-text"><span class="row-title">Group when over</span></span>
      <select class="input" value={settings.missedSummaryThreshold} onchange={(e) => app.run(() => api.setSetting("missedSummaryThreshold", Number(e.currentTarget.value)))}>
        {#each groups as n (n)}<option value={n}>{n} missed</option>{/each}
      </select>
    </label>
  </div>

  <div class="rows">
    <Row icon="moonFill" title="Quiet hours" note="Timers still ring" checked={settings.quietHours.enabled} onchange={(enabled) => setQuiet({ enabled })} />
    {#if settings.quietHours.enabled}
      <div class="row" transition:reveal>
        <div class="pair times">
          <label class="icon-field"><Icon name="clock" size={22} /><span class="sr-only">From</span><input type="time" value={toTimeInput(settings.quietHours.start)} onchange={(e) => e.currentTarget.value && setQuiet({ start: toCivilTime(e.currentTarget.value) })} /></label>
          <label class="icon-field"><Icon name="clock" size={22} /><span class="sr-only">Until</span><input type="time" value={toTimeInput(settings.quietHours.end)} onchange={(e) => e.currentTarget.value && setQuiet({ end: toCivilTime(e.currentTarget.value) })} /></label>
        </div>
      </div>
    {/if}
  </div>

  {#if isPhone}<div class="rows"><Row icon="phone" title="Ringing" note="What Android lets Dun do" onclick={() => onopen("ringing")} /></div>{/if}
{/if}

<style>
  .times { flex: 1; }
</style>
