<script lang="ts">
  import type { LocalSettings } from "../../lib/api/types";
  import { api } from "../../lib/api/commands";
  import { app } from "../../lib/stores/app.svelte";
  import HotkeyInput from "../../lib/components/HotkeyInput.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import Row from "../../lib/components/Row.svelte";

  const DEFAULT_HOTKEY = "CommandOrControl+Alt+N";
  const local = $derived(app.local);
  let hotkeyError = $state<string | null>(null);
  $effect(() => { api.hotkeyStatus().then((s) => (hotkeyError = s)).catch(() => {}); });

  async function set(patch: Partial<LocalSettings>) {
    if (!local) return;
    const previous = local;
    const next = { ...local, ...patch };
    app.local = next;
    await app.run(() => api.setLocalSettings(next));
    // Refused (e.g. a shortcut another app owns): show what's really saved.
    if (app.error) app.local = previous;
    else if (patch.hotkey !== undefined) hotkeyError = null;
  }
</script>

{#if local}
  <div class="segmented" role="group" aria-label="Appearance">
    {#each [["system", "System"], ["light", "Light"], ["dark", "Dark"]] as [value, label] (value)}
      <button type="button" aria-pressed={local.theme === value} onclick={() => set({ theme: value as LocalSettings["theme"] })}>{label}</button>
    {/each}
  </div>
  <div class="rows">
    <Row icon="computer" title="Start when I sign in" checked={local.autostart} onchange={(autostart) => set({ autostart })} />
    <label class="row">
      <span class="row-icon"><Icon name="phone" size="1.375rem" /></span>
      <span class="row-text"><span class="row-title">Away after</span><span class="row-note">Then your phone rings</span></span>
      <select class="input" value={local.idleThresholdS} onchange={(e) => set({ idleThresholdS: Number(e.currentTarget.value) })}>
        {#each [60, 120, 300, 600, 900, 1800] as s (s)}<option value={s}>{s / 60} min</option>{/each}
      </select>
    </label>
    <div class="row hotkey">
      <span class="row-icon"><Icon name="plus" size="1.375rem" /></span>
      <div class="row-text"><span class="row-title">Quick add from any app</span>
        <HotkeyInput value={local.hotkey} defaultValue={DEFAULT_HOTKEY} onchange={(hotkey) => set({ hotkey })} />
      </div>
    </div>
  </div>
  {#if hotkeyError}<p class="warn">{hotkeyError}</p>{/if}
{/if}

<style>
  .hotkey { align-items: flex-start; }
  .hotkey .row-text { gap: 0.5rem; }
  .hotkey .row-title { min-height: 2.5625rem; display: flex; align-items: center; }
</style>
