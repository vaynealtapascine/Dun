<script lang="ts">
  import type { Nag } from "../api/types";
  import { nagSummary } from "../format";
  import { app } from "../stores/app.svelte";
  import Icon from "./Icon.svelte";

  let { value = $bindable() }: { value: Nag } = $props();
  const INTERVALS = [1, 2, 3, 5, 10, 15, 30, 60];
  /** What switching it on means here: this one's own rhythm, or the usual one. */
  const repeat = $derived.by((): Nag & { mode: "repeat" } => {
    if (value.mode === "repeat") return value;
    const usual = app.snapshot?.settings.nagDefault;
    return usual?.mode === "repeat" ? usual : { mode: "repeat", intervalMin: 1 };
  });
  const choices = $derived([...new Set([...INTERVALS, repeat.intervalMin])].sort((a, b) => a - b));
</script>

<!-- One row of a `.rows` group: the words are the choice of how often. -->
<div class="row switch">
  <span class="row-icon"><Icon name="bellFill" size="1.375rem" /></span>
  <label class="often">
    <span class="sr-only">How often</span>
    <select value={repeat.intervalMin} onchange={(e) => (value = { mode: "repeat", intervalMin: Number(e.currentTarget.value) })}>
      {#each choices as intervalMin (intervalMin)}<option value={intervalMin}>{nagSummary({ mode: "repeat", intervalMin }).replace("Nags", "Nag")}</option>{/each}
    </select>
  </label>
  <input type="checkbox" role="switch" aria-label="Nag until done" checked={value.mode === "repeat"} onchange={(e) => (value = e.currentTarget.checked ? repeat : { mode: "once" })} />
</div>

<style>
  .often { flex: 1; min-width: 0; }
  select { max-width: 100%; min-height: 2.75rem; padding: 0; border: 0; border-radius: 8px; background: transparent; font-size: 1.0625rem; cursor: pointer; }
</style>
