<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import type { ChimeOption, ChimeRef, LocalSettings } from "../../lib/api/types";
  import { api } from "../../lib/api/commands";
  import { isPhone } from "../../lib/platform";
  import { app } from "../../lib/stores/app.svelte";
  import Cookie from "../../lib/components/Cookie.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import Row from "../../lib/components/Row.svelte";

  // Android ties a sound to a notification channel, so only the bundled ones there.
  const BUNDLED: ChimeOption[] = ["bell", "rise", "pulse", "soft"].map((id) => ({ chime: { kind: "bundled", id }, label: id[0]!.toUpperCase() + id.slice(1) }));

  let chimes = $state<ChimeOption[]>(BUNDLED);
  let phoneChime = $state<ChimeRef | null>(null);
  const current = $derived(isPhone ? phoneChime : (app.local?.chime ?? null));
  const key = (c: ChimeRef | null) => (c === null ? "" : c.kind === "bundled" ? `b:${c.id}` : `c:${c.sha256}`);

  $effect(() => {
    if (isPhone) invoke<{ chime: ChimeRef }>("sync_status").then((s) => (phoneChime = s.chime)).catch(() => {});
    else api.chimes().then((c) => (chimes = c)).catch(() => {});
  });

  async function setLocal(patch: Partial<LocalSettings>) {
    if (!app.local) return;
    const previous = app.local;
    const next = { ...previous, ...patch };
    app.local = next;
    await app.run(() => api.setLocalSettings(next));
    if (app.error) app.local = previous;
  }

  /** Picking one plays it, on the PC; Android only plays them as alerts. */
  function pick(chime: ChimeRef) {
    if (isPhone) {
      phoneChime = chime;
      void app.run(() => invoke("set_chime", { chime }));
      return;
    }
    void setLocal({ chime });
    void app.run(() => api.playChime(chime));
  }

  async function add() {
    const chime = await app.run(() => api.importSound());
    if (!chime) return;
    chimes = await api.chimes();
    pick(chime);
  }
</script>

<div class="tiles" role="group" aria-label="Chime">
  {#each chimes as c (key(c.chime))}
    {@const on = key(c.chime) === key(current)}
    <button aria-pressed={on} onclick={() => pick(c.chime)}>
      <span class="badge"><Cookie points={10} /><span><Icon name={on ? "volume" : isPhone ? "note" : "play"} size="2.25rem" /></span></span>
      <span class="name title-font">{c.label}</span>
    </button>
  {/each}
</div>

{#if !isPhone && app.local}
  <div class="rows">
    <label class="row">
      <span class="row-icon"><Icon name="volume" size="1.375rem" /></span><span class="row-title">Volume</span>
      <input type="range" min="0" max="1" step="0.05" value={app.local.volume} aria-valuetext="{Math.round(app.local.volume * 100)}%"
        onchange={(e) => { const volume = Number(e.currentTarget.value); void setLocal({ volume }).then(() => api.playChime(app.local?.chime ?? null)); }} />
    </label>
    <Row icon="plus" title="Your own sound" note="WAV, MP3 or OGG" onclick={add} />
  </div>
{/if}

<style>
  .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.375rem; }
  .tiles button {
    display: grid; justify-items: center; align-content: center; gap: 0.75rem; min-height: 10.3rem; padding: 1rem; border: 0; border-radius: 12px;
    background: var(--bg-sunken); color: var(--fg); cursor: pointer; transition: border-radius var(--dur-slow) var(--spring), background-color var(--dur) ease-out, color var(--dur) ease-out;
  }
  .tiles button:nth-child(1) { border-start-start-radius: 41px; }
  .tiles button:nth-child(2) { border-start-end-radius: 41px; }
  .tiles button:last-child { border-end-end-radius: 41px; }
  .tiles button:nth-child(odd):nth-last-child(2) { border-end-start-radius: 41px; }
  .tiles button[aria-pressed="true"] { border-radius: 60px; background: var(--accent); color: var(--accent-fg); }
  @media (hover: hover) { .tiles button:hover { filter: brightness(0.96); } }
  .badge { position: relative; width: 4.625rem; height: 4.625rem; color: var(--container); }
  [aria-pressed="true"] .badge { color: var(--soft); }
  .badge > span { position: absolute; inset: 0; display: grid; place-items: center; color: var(--on-container); }
  .name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.0625rem; }
  input[type="range"] { flex: 1; min-width: 0; height: 2.5rem; accent-color: var(--accent); }
</style>
