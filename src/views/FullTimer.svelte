<script lang="ts">
  import type { ItemView } from "../lib/api/types";
  import { api, type TimerAction } from "../lib/api/commands";
  import { formatCountdown } from "../lib/duration";
  import { DIGIT_HEIGHT, fitColumn, widthsOf } from "../lib/fit";
  import { onBack } from "../lib/back";
  import { fillScreen } from "../lib/keepAwake";
  import { ms } from "../lib/motion";
  import { app } from "../lib/stores/app.svelte";
  import { timerReading } from "../lib/timer";
  import Cookie from "../lib/components/Cookie.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import SnoozeMenu from "../lib/components/SnoozeMenu.svelte";

  let { item, onclose }: { item: ItemView; onclose: () => void } = $props();

  const r = $derived(timerReading(item, app.now));
  const occurrence = $derived(item.status.kind === "due" ? item.status.occurrence : null);
  const finished = $derived(r.phase === "ringing" || r.phase === "snoozed" || r.phase === "held");
  const running = $derived(r.phase === "running");

  let dialog: HTMLDialogElement;
  let width = $state(innerWidth);
  let height = $state(innerHeight);
  const portrait = $derived(height >= width);

  // ---- controls step aside while the timer simply runs ----
  let awake = $state(true);
  let sleep: ReturnType<typeof setTimeout> | undefined;
  const controls = $derived(awake || !running);
  function wake() {
    awake = true;
    clearTimeout(sleep);
    sleep = setTimeout(() => (awake = false), 3000);
  }

  $effect(() => {
    dialog.showModal();
    wake();
    const restore = fillScreen();
    const closed = onBack(() => onclose());
    return () => {
      closed();
      clearTimeout(sleep);
      restore();
    };
  });

  // ---- the digits ----
  let fontReady = $state(0);
  $effect(() => {
    void document.fonts.load('800 16px "Google Sans Flex"').then(() => (fontReady += 1));
  });

  const text = $derived(formatCountdown(r.ms).replace("-", "−"));
  /** Upright, each unit gets its own line; sideways, the time stays on one. */
  const lines = $derived.by(() => {
    if (!portrait) return [text];
    const minus = text.startsWith("−");
    const units = text.replace("−", "").split(":");
    // "6:58" is a lonely 6: pad it, unless a minus already keeps it company.
    if (units[0]!.length < 2 && !minus) units[0] = `0${units[0]}`;
    if (minus) units[0] = `−${units[0]}`;
    return units;
  });

  const area = $derived.by(() => {
    const edge = Math.max(16, Math.min(width, height) * 0.06);
    const head = item.transient && !controls ? edge : 88;
    if (portrait) {
      const bottom = controls ? 80 + 24 + 20 : edge + 8;
      return { left: edge, top: head + 8, right: edge, bottom };
    }
    // Sideways the digits may rise beside the name; they're wide, not tall.
    return { left: edge, top: head, right: controls ? 96 + 24 + 24 : edge, bottom: edge };
  });
  const gap = $derived(portrait ? Math.max(14, height * 0.028) : 0);
  const fits = $derived.by(() => {
    void fontReady;
    return fitColumn(lines.map(widthsOf), Math.max(40, width - area.left - area.right), Math.max(40, height - area.top - area.bottom), gap);
  });

  // ---- the water ----
  const level = $derived(1 - r.fraction);
  /** A shallow swell across the top of the level, still while paused. */
  const surface = $derived.by(() => {
    const swell = r.phase === "paused" || level <= 0 || level >= 1 ? 0 : Math.min(16, height * 0.02);
    const crests = portrait ? 1.25 : 2.25;
    const points = Array.from({ length: 41 }, (_, i) => {
      const x = i / 40;
      return `${(x * 100).toFixed(1)}% calc(${(level * 100).toFixed(3)}% + ${(Math.sin(x * crests * 2 * Math.PI + 2.6) * swell).toFixed(2)}px)`;
    });
    return `polygon(${points.join(",")},100% 100%,0% 100%)`;
  });

  const act = (action: TimerAction) => app.run(() => api.timer(item.id, action));
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

{#snippet face()}
  {#if !item.transient}<div class="name title-font">{item.title}</div>{/if}
  <div class="lines" style:left="{area.left}px" style:top="{area.top}px" style:right="{area.right}px" style:bottom="{area.bottom}px" style:gap="{gap}px">
    {#each lines as line, i (lines.length - i)}
      {@const fit = fits[i]!}
      <div class="digits line" style:font-size="{fit.size}px" style:font-stretch="{fit.stretch}%" style:height="{fit.size * DIGIT_HEIGHT}px"><span>{line}</span></div>
    {/each}
  </div>
{/snippet}

<dialog bind:this={dialog} class="full {r.phase}" class:portrait class:quiet={!controls} aria-label={item.title}
  onpointermove={(e) => { if (e.pointerType === "mouse") wake(); }} onpointerdown={wake} onkeydown={(e) => {
    wake();
    if (e.target !== dialog && (e.target as HTMLElement).closest("dialog") !== dialog) return;
    if (e.key === "Escape") { e.preventDefault(); onclose(); }
    if (e.key === " " && !finished && e.target === dialog) { e.preventDefault(); void act(running ? "pause" : "resume"); }
  }}
  oncancel={(e) => { if (e.target === dialog) { e.preventDefault(); onclose(); } }}>
  <div class="sr-only" role="timer" aria-live="off">{text}</div>
  <div class="face" aria-hidden="true">
    {#if finished}
      <div class="shape"><Cookie points={10} /></div>
      {@render face()}
    {:else}
      {#if running}{@render face()}{/if}
      <!-- The same face in opposite colors, seen only through the water. -->
      <div class="water" style:clip-path={surface}>{#if running}{@render face()}{/if}</div>
      <!-- Paused, both faces are one color; drawn whole, no seam shows at the surface. -->
      {#if !running}{@render face()}{/if}
    {/if}
  </div>

  {#if !finished || r.phase !== "ringing"}
    <button class="close" class:gone={!controls} inert={!controls} aria-label="Leave full screen" onclick={onclose}><Icon name="close" size="24" /></button>
  {/if}

  <div class="controls" class:gone={!controls} inert={!controls}>
    {#if finished}
      <SnoozeMenu onsnooze={(m) => app.run(() => api.snooze(item.id, m, occurrence))} />
      <button class="btn done" onclick={() => app.doneTimer(item)}>Done</button>
      <button class="btn" disabled={!r.canStart} onclick={() => act("start")}>Restart</button>
    {:else}
      {#if item.transient}
        <button aria-label="Cancel" title="Cancel" onclick={() => app.archive(item)}><Icon name="close" size="32" /></button>
      {:else}
        <button aria-label="Reset" title="Reset" onclick={() => act("reset")}><Icon name="reset" size="30" /></button>
      {/if}
      <button aria-label="Add a minute" title="Add a minute" onclick={() => act("addMinute")}><Icon name="addTime" size="34" /></button>
      <button class="main" aria-label={running ? "Pause" : "Resume"} title={running ? "Pause" : "Resume"} onclick={() => act(running ? "pause" : "resume")}><Icon name={running ? "pause" : "play"} size="32" /></button>
    {/if}
  </div>
</dialog>

<style>
  .full {
    --sky: var(--bg-sunken); --water: var(--accent); --dry: var(--accent); --wet: var(--bg); --title: var(--fg);
    position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden;
    background: var(--sky); color: var(--title); user-select: none; -webkit-user-select: none; outline: none;
    transition: background-color var(--dur-slow) ease-out;
  }
  .full[open] { animation: fill var(--dur-slow) var(--ease-out); }
  @keyframes fill { from { opacity: 0; transform: scale(0.96); } }
  .quiet { cursor: none; }
  .face, .water { position: absolute; inset: 0; }
  .water { background: var(--water); --dry: var(--wet); --title: var(--wet); color: var(--wet); transition: clip-path 1s linear, background-color var(--dur-slow) ease-out; }
  .name {
    position: absolute; top: calc(1.5rem + env(safe-area-inset-top)); left: calc(84px + env(safe-area-inset-left)); right: 7rem; height: 48px; line-height: 48px; font-size: 1.75rem;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: transform var(--dur-slow) var(--ease-out);
  }
  /* With the close button gone the name moves over to the edge. */
  .quiet .name, .ringing .name { transform: translateX(-60px); }
  .lines { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--dry); }
  .line { display: grid; place-items: center; transition: font-size var(--dur-slow) var(--ease-out), font-stretch var(--dur-slow) var(--ease-out), height var(--dur-slow) var(--ease-out); }
  .line span { line-height: 0; }

  .paused { --water: var(--soft); --dry: var(--ink); --wet: var(--ink); }
  .paused .water { transition-duration: 0.4s; }
  .snoozed, .held { --sky: var(--container); --dry: var(--on-container); --title: var(--on-container); }
  .snoozed .shape, .held .shape { color: var(--soft); opacity: 0.5; }
  .ringing { --sky: var(--alarm); --dry: var(--alarm-fg); --title: var(--alarm-fg); }
  .shape { position: absolute; top: 50%; left: 50%; width: min(118vw, 118vh); aspect-ratio: 1; transform: translate(-50%, -50%); color: var(--alarm-shape); }
  .portrait .shape { width: 104vw; }
  .portrait .name { right: 0.5rem; }

  .close {
    position: absolute; top: calc(1.5rem + env(safe-area-inset-top)); left: calc(1.5rem + env(safe-area-inset-left)); display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 13px;
    background: var(--bg-raised); color: var(--fg); cursor: pointer;
  }
  .controls { position: absolute; display: flex; gap: 4px; }
  .close, .controls { transition: opacity var(--dur-slow) ease-out, transform var(--dur-slow) var(--ease-out); }
  .gone { opacity: 0; pointer-events: none; }
  .controls > :global(button) {
    display: grid; place-items: center; min-height: 0; padding: 0; border: 0; border-radius: 12px; background: var(--container); color: var(--on-container); cursor: pointer; font-size: 1.125rem;
    transition: border-radius var(--dur) var(--ease-out), background-color var(--dur) ease-out;
  }
  .controls > :global(button.main) { background: var(--ink); color: var(--on-ink); }
  .controls > :global(button:active:not(:disabled)) { border-radius: 24px; }
  .ringing .controls > :global(.btn) { background: var(--shape); color: var(--shape-ink); }
  .ringing .controls > :global(.done) { background: #fbf3e5; color: #b93a22; }
  .snoozed .controls > :global(.btn), .held .controls > :global(.btn) { background: var(--bg); color: var(--fg); }
  .snoozed .controls > :global(.done), .held .controls > :global(.done) { background: var(--accent); color: var(--accent-fg); }
  @media (hover: hover) { .controls > :global(button:hover) { filter: brightness(0.95); } }
  .ringing :global(button:focus-visible) { outline-color: var(--alarm-fg); }

  /* Upright: a row under the digits. */
  .portrait .controls { left: 50%; bottom: calc(1.5rem + env(safe-area-inset-bottom)); width: min(calc(100vw - 2.75rem), 30rem); height: 80px; margin-left: calc(min(100vw - 2.75rem, 30rem) / -2); }
  .portrait .controls > :global(button) { flex: 1; }
  .portrait .controls > :global(button.main), .portrait .controls > :global(button.done) { flex: 1.38; }
  .portrait .controls > :global(button:first-child) { border-start-start-radius: 40px; border-end-start-radius: 40px; }
  .portrait .controls > :global(button:last-child) { border-start-end-radius: 40px; border-end-end-radius: 40px; }
  .portrait .controls.gone { transform: translateY(24px); }
  /* Sideways: a column beside them. */
  .full:not(.portrait) .controls { flex-direction: column; right: calc(1.5rem + env(safe-area-inset-right)); top: 50%; width: 96px; height: min(calc(100dvh - 3rem), 26rem); transform: translateY(-50%); }
  .full:not(.portrait) .controls > :global(button) { flex: 1; width: 100%; }
  .full:not(.portrait) .controls > :global(button.main), .full:not(.portrait) .controls > :global(button.done) { flex: 1.71; }
  .full:not(.portrait) .controls > :global(button:first-child) { border-start-start-radius: 40px; border-start-end-radius: 40px; }
  .full:not(.portrait) .controls > :global(button:last-child) { border-end-start-radius: 40px; border-end-end-radius: 40px; }
  .full:not(.portrait) .controls.gone { transform: translate(24px, -50%); }
</style>
