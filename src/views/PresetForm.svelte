<script lang="ts">
  import { untrack } from "svelte";
  import type { Nag, Preset } from "../lib/api/types";
  import { api } from "../lib/api/commands";
  import { timerName } from "../lib/duration";
  import { app } from "../lib/stores/app.svelte";
  import DurationInput from "../lib/components/DurationInput.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import Modal from "../lib/components/Modal.svelte";
  import NagSwitch from "../lib/components/NagSwitch.svelte";

  let { open = $bindable(false), preset = null }: { open?: boolean; preset?: Preset | null } = $props();

  let name = $state("");
  let duration = $state<number | null>(5 * 60_000);
  let nag = $state<Nag>({ mode: "repeat", intervalMin: 1 });
  let error = $state<string | null>(null);
  let busy = $state(false);

  $effect(() => {
    if (open) untrack(reset);
  });

  function reset() {
    error = null;
    name = preset?.name ?? "";
    duration = preset?.durationMs ?? 5 * 60_000;
    nag = preset?.nag ?? app.snapshot?.settings.nagDefault ?? { mode: "repeat", intervalMin: 1 };
  }

  async function save() {
    if (busy) return;
    if (duration === null || duration < 1000) return void (error = "Set a valid duration.");
    busy = true;
    try {
      await api.savePreset(preset?.id ?? null, {
        name: name.trim() || timerName(duration),
        durationMs: duration,
        nag,
        chime: preset?.chime ?? null,
        tag: preset?.tag ?? null,
        order: preset?.order ?? app.snapshot?.presets.length ?? 0,
      });
      open = false;
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<Modal bind:open title={preset ? "Edit preset" : "New preset"} bare>
  <form onsubmit={(e) => { e.preventDefault(); void save(); }} novalidate>
    <input class="input name" bind:value={name} aria-label="Name" placeholder={duration ? timerName(duration) : "Name"} autocomplete="off" />
    <DurationInput bind:value={duration} onenter={save} />
    <div class="rows"><NagSwitch bind:value={nag} /></div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="buttons">
      {#if preset}
        <button type="button" class="btn" onclick={async () => {
          await app.run(() => api.deletePreset(preset!.id));
          open = false;
        }}><Icon name="trash" size="1.2rem" />Delete</button>
      {/if}
      <button type="submit" class="btn btn-primary save" disabled={busy}>Save</button>
    </div>
  </form>
</Modal>

<style>
  form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; }
  .name { min-height: 3.875rem; font-size: 1.125rem; }
  .buttons { display: flex; gap: 0.25rem; }
  .buttons .btn { min-height: 3.25rem; padding-inline: 1.5rem; }
  .save { flex: 1; }
  .error { margin: 0; color: var(--ringing); }
</style>
