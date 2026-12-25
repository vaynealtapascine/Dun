<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import type { Nag, Preset } from "../api/types";
  import { api, errorText } from "../api/commands";
  import { onBack } from "../back";
  import { formatCountdown, formatShort, MAX_HOURS, timerName } from "../duration";
  import { wheelScrollsX } from "../gestures";
  import { easeOut, haptic, ms } from "../motion";
  import { phoneLayout } from "../platform";
  import { fractionOf, MARKS, minutesAt } from "../slider";
  import { app } from "../stores/app.svelte";
  import DurationInput from "./DurationInput.svelte";
  import Icon from "./Icon.svelte";
  import Modal from "./Modal.svelte";
  import NagSwitch from "./NagSwitch.svelte";
  import PresetForm from "../../views/PresetForm.svelte";

  const presets = $derived(app.presets);

  // ---- the sheet: a timer with a name ----
  let open = $state(false);
  let duration = $state<number | null>(5 * 60_000);
  let name = $state("");
  let nag = $state<Nag>({ mode: "repeat", intervalMin: 1 });
  let busy = $state(false);
  let error = $state<string | null>(null);
  let form: HTMLFormElement | undefined = $state();

  export function openSheet() {
    duration = 5 * 60_000;
    name = "";
    nag = app.snapshot?.settings.nagDefault ?? { mode: "repeat", intervalMin: 1 };
    error = null;
    open = true;
    // With a keyboard at hand, typing can start right away.
    if (!phoneLayout) setTimeout(() => form?.querySelector<HTMLInputElement>('[aria-label="Minutes"]')?.focus());
  }

  async function start() {
    if (busy) return;
    if (duration === null) return void (error = `Up to ${MAX_HOURS} hours, 59 minutes and 59 seconds.`);
    if (duration < 1000) return void (error = "Set at least 1 second.");
    busy = true;
    try {
      await create(duration, name.trim(), nag, false);
      open = false;
    } catch (e) {
      error = errorText(e);
    } finally {
      busy = false;
    }
  }

  const create = (durationMs: number, title: string, nag: Nag | null, transient: boolean) =>
    api.createItem({
      title: title || timerName(durationMs), notes: "", tag: null, schedule: { kind: "timer", durationMs },
      nag, chime: null, quietExempt: null, startTimer: true, transient,
    });

  // ---- the slider: drag the button out for a one-off ----
  let track: HTMLElement | undefined = $state();
  let sliding = $state(false);
  let at = $state(0);
  const minutes = $derived(minutesAt(at));
  let pressed: { id: number; x: number } | null = null;
  let swallowClick = false;

  function onpointerdown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    pressed = { id: e.pointerId, x: e.clientX };
    swallowClick = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onpointermove(e: PointerEvent) {
    if (!pressed || e.pointerId !== pressed.id || !track) return;
    if (!sliding) {
      if (Math.abs(e.clientX - pressed.x) < 8) return;
      sliding = true;
      swallowClick = true;
      menu = false;
      haptic(10);
    }
    const box = track.getBoundingClientRect();
    const before = minutes;
    at = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    if (minutesAt(at) !== before) haptic(4);
  }

  async function onpointerup() {
    pressed = null;
    if (!sliding) return;
    sliding = false;
    const chosen = minutes;
    if (chosen === 0) return;
    haptic(12);
    await app.run(() => create(chosen * 60_000, "", null, true));
  }

  function cancelSlide() {
    pressed = null;
    sliding = false;
  }

  // ---- the menu: one tap for a preset ----
  let menu = $state(false);
  /** Picking a preset to change rather than to start. */
  let choosing = $state(false);
  let presetOpen = $state(false);
  let editing = $state<Preset | null>(null);

  $effect(() => {
    if (menu) return onBack(() => (menu = false));
  });

  function toggleMenu() {
    menu = !menu;
    choosing = presets.length === 0;
  }

  function pick(preset: Preset | null) {
    menu = false;
    if (preset && !choosing) void app.startPreset(preset);
    else {
      editing = preset;
      presetOpen = true;
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== "Escape" || (!menu && !sliding)) return;
    e.stopPropagation();
    if (sliding) swallowClick = true;
    cancelSlide();
    menu = false;
  }
</script>

<svelte:window onkeydowncapture={onkeydown} />

{#if sliding || menu}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" transition:fade={{ duration: ms(160) }} onclick={() => (menu = false)}></div>
{/if}

<div class="dock" class:sliding>
  {#if menu}
    <div class="menu" role="group" aria-label="Presets">
      {#each presets as preset, i (preset.id)}
        <button class="pill" onclick={() => pick(preset)} aria-label="{choosing ? 'Edit' : 'Start'} {preset.name}, {formatShort(preset.durationMs)}"
          in:fly={{ y: 16, duration: ms(220), delay: ms((presets.length - i) * 24), easing: easeOut }}>
          <Icon name={choosing ? "edit" : "play"} size="1.375rem" /><span>{preset.name} · {formatShort(preset.durationMs)}</span>
        </button>
      {/each}
      {#if choosing}
        <button class="pill quiet" onclick={() => pick(null)} in:fly={{ y: 16, duration: ms(220), easing: easeOut }}><Icon name="plus" size="1.375rem" />New preset</button>
      {:else}
        <button class="pill quiet" onclick={() => (choosing = true)} in:fly={{ y: 16, duration: ms(220), easing: easeOut }}><Icon name="tune" size="1.375rem" />Edit</button>
      {/if}
    </div>
  {/if}

  <div class="slider" aria-hidden="true" bind:this={track} style:--at={minutes === 0 ? Math.max(0.02, at) : fractionOf(minutes)}>
    {#if sliding}
      <div class="track" in:fade={{ duration: ms(100) }}>
        <span class="rest"></span><span class="filled"></span>
        <span class="mark" class:over={minutes > 0} style:left="8.6%"><Icon name="close" size="1.25rem" /></span>
        {#each MARKS as m (m)}<span class="mark" class:over={minutes > m} style:left="{fractionOf(m) * 100}%">{m}</span>{/each}
        <span class="handle"></span>
      </div>
      <div class="bubble digits" in:fly={{ y: 12, duration: ms(180), easing: easeOut }}>
        {#if minutes === 0}<Icon name="close" size="2.6rem" />{:else}{formatCountdown(minutes * 60_000)}{/if}
      </div>
    {/if}
  </div>

  <div class="split" class:open={menu}>
    <button class="new" {onpointerdown} {onpointermove} {onpointerup} onpointercancel={cancelSlide}
      onclick={() => { if (swallowClick) swallowClick = false; else { menu = false; openSheet(); } }}>
      <Icon name="newTimer" size="1.375rem" />New timer
    </button>
    <button class="more" aria-label="Presets" title="Presets" aria-expanded={menu} onclick={toggleMenu}><Icon name="down" size="1.5rem" /></button>
  </div>
</div>
<div class="sr-only" role="status">{sliding ? (minutes === 0 ? "Cancel" : `${minutes} minutes`) : ""}</div>

<Modal bind:open title="New timer" bare>
  <form bind:this={form} onsubmit={(e) => { e.preventDefault(); void start(); }} novalidate>
    <DurationInput bind:value={duration} disabled={busy} onenter={start} />
    {#if presets.length > 0}
      <div class="chips" role="group" aria-label="Fill in from a preset" use:wheelScrollsX>
        {#each presets as preset (preset.id)}
          <button type="button" class="chip" onclick={() => { duration = preset.durationMs; name = preset.name; nag = preset.nag; }}>{preset.name} · {formatShort(preset.durationMs)}</button>
        {/each}
      </div>
    {/if}
    <input class="input name" bind:value={name} aria-label="Name" placeholder={duration ? timerName(duration) : "Name"} autocomplete="off" disabled={busy} />
    <div class="rows"><NagSwitch bind:value={nag} /></div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="btn btn-primary start" type="submit" disabled={busy}>Start</button>
  </form>
</Modal>
<PresetForm bind:open={presetOpen} preset={editing} />

<style>
  .scrim { position: fixed; inset: 0; z-index: 14; background: var(--scrim); }
  .dock { position: fixed; z-index: 15; left: 0; right: 0; bottom: var(--dock-bottom, 1.375rem); width: min(100vw, var(--app-width)); margin-inline: auto; padding-inline: 1.375rem; pointer-events: none; transition: bottom var(--dur) var(--ease-out); }
  .split { display: flex; gap: 2px; width: max-content; margin-left: auto; filter: drop-shadow(0 6px 9px rgba(70, 49, 28, 0.26)); pointer-events: auto; transition: opacity var(--dur-fast) ease-out; }
  .sliding .split { opacity: 0; }
  .split button {
    display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; height: 3.25rem; padding: 0; border: 0; border-radius: 4px;
    background: var(--accent); color: var(--accent-fg); cursor: pointer; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500;
    transition: background-color var(--dur-fast) ease-out, border-radius var(--dur) var(--ease-out);
  }
  .split .new { padding-inline: 1.125rem 1.25rem; border-start-start-radius: 1.625rem !important; border-end-start-radius: 1.625rem !important; touch-action: none; user-select: none; }
  .split .more { width: 3.25rem; border-start-end-radius: 1.625rem !important; border-end-end-radius: 1.625rem !important; }
  .more :global(svg) { transition: transform var(--dur-slow) var(--spring); }
  .open .more { border-radius: 1.625rem; }
  .open .more :global(svg) { transform: rotate(180deg); }
  @media (hover: hover) { .split button:hover { background: color-mix(in srgb, var(--accent) 90%, var(--fg)); } }

  .menu { display: flex; flex-direction: column; align-items: flex-end; gap: 0.25rem; max-height: calc(100dvh - var(--dock-bottom, 1.375rem) - 6rem); margin-bottom: 0.625rem; overflow-y: auto; pointer-events: auto; scrollbar-width: none; }
  .pill { flex: none; display: inline-flex; align-items: center; gap: 0.5rem; max-width: 100%; height: 3.25rem; padding: 0 1.5rem; border: 0; border-radius: 1.625rem; background: var(--container); color: var(--on-container); cursor: pointer; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; transition: border-radius var(--dur) var(--ease-out), background-color var(--dur-fast) ease-out; }
  .pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pill.quiet { background: var(--bg-raised); color: var(--fg); }
  .pill:active { border-radius: 1rem; }
  .pill:focus-visible { outline-offset: -4px; }
  @media (hover: hover) { .pill:hover { background: color-mix(in srgb, var(--container) 90%, var(--fg)); } .pill.quiet:hover { background: var(--bg-sunken); } }

  /* The button unfolds, in place, into a track as wide as the list. */
  .slider { position: absolute; left: 1.375rem; right: 1.375rem; bottom: 0; height: 3.25rem; }
  .track { position: absolute; inset: 0; }
  .filled, .rest { position: absolute; inset-block: 0; border-radius: 1.625rem; }
  .filled { left: 0; width: max(0px, calc(var(--at) * 100% - 9px)); border-start-end-radius: 6px; border-end-end-radius: 6px; background: var(--accent); }
  .rest { right: 0; width: max(0px, calc((1 - var(--at)) * 100% - 9px)); border-start-start-radius: 6px; border-end-start-radius: 6px; background: var(--container); }
  .handle { position: absolute; left: calc(var(--at) * 100% - 3px); top: -0.75rem; bottom: -0.75rem; width: 6px; border-radius: 3px; background: #fbf3e5; }
  .mark { position: absolute; top: 0; height: 100%; display: grid; place-items: center; transform: translateX(-50%); color: var(--on-container); font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; }
  .mark.over { color: var(--accent-fg); }
  .bubble {
    --half: 6.8rem;
    position: absolute; bottom: calc(100% + 1.5rem); left: clamp(var(--half), calc(var(--at) * 100%), calc(100% - var(--half))); width: calc(var(--half) * 2); margin-left: calc(var(--half) * -1);
    display: grid; place-items: center; height: 5.25rem; border-radius: 2.625rem; background: var(--ink); color: var(--on-ink); font-size: 3.625rem;
  }
  .filled, .rest, .handle, .bubble { transition: width 90ms ease-out, left 90ms ease-out; }

  form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.875rem; }
  .chips { display: flex; gap: 0.5rem; overflow-x: auto; margin-inline: -1.4rem; padding-inline: 1.4rem; scrollbar-width: none; }
  .chip { flex: none; height: 2.5rem; padding: 0 1rem; border: 0; border-radius: 10px; background: var(--bg-sunken); color: var(--fg); cursor: pointer; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; }
  .chip:active { background: var(--container); }
  .name { min-height: 3.875rem; font-size: 1.125rem; }
  .start { min-height: 3.25rem; }
  .error { margin: 0; color: var(--ringing); font-size: 0.9rem; }
</style>
