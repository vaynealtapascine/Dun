<script lang="ts">
  import { untrack } from "svelte";
  import { fade, fly } from "svelte/transition";
  import type { Countdown } from "../lib/api/types";
  import { api, errorText } from "../lib/api/commands";
  import { THEME } from "../lib/color";
  import { countedTitle, dateCaption, isToday, readCountdown, readingText, tally, visibleParts } from "../lib/countdown";
  import { composeScene, LOOKS, type Look } from "../lib/countdownScene";
  import { textWidth, widthsOf } from "../lib/fit";
  import { onBack } from "../lib/back";
  import { fillScreen } from "../lib/keepAwake";
  import { lookFor, rememberLook } from "../lib/looks";
  import { ms } from "../lib/motion";
  import { base64, pictureOf } from "../lib/picture";
  import { isPhone, phoneLayout } from "../lib/platform";
  import { app } from "../lib/stores/app.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import SceneView from "../lib/components/SceneView.svelte";

  let { countdown, onedit, onclose }: { countdown: Countdown; onedit: (c: Countdown) => void; onclose: () => void } = $props();

  let dialog: HTMLDialogElement;
  let probe: HTMLDivElement;
  let svg = $state<SVGSVGElement>();
  let width = $state(innerWidth);
  let height = $state(innerHeight);
  let top = $state(0);
  let look = $state<Look>(untrack(() => lookFor(countdown.id)));
  let message = $state<string | null>(null);
  let sharing = $state(false);

  const reading = $derived(readCountdown(countdown, app.now));
  const today = $derived(isToday(countdown, reading));

  // The fonts' real widths are only known once they're here.
  let fonts = $state(0);
  $effect(() => {
    void Promise.all([document.fonts.load('800 16px "Google Sans Flex"'), document.fonts.load('750 16px "Google Sans Flex"')]).then(() => (fonts += 1));
  });

  const scene = $derived.by(() => {
    void fonts;
    return composeScene(look, {
      width, height, top, today,
      title: countedTitle(countdown, reading),
      caption: dateCaption(countdown, reading, app.now),
      icon: countdown.display.icon,
      color: countdown.display.color ?? THEME,
      parts: visibleParts(reading.parts),
      since: reading.mode === "since",
      tally: tally(reading, app.now),
    }, { digits: widthsOf, text: textWidth });
  });

  // ---- the buttons step aside for the screenshot ----
  let awake = $state(true);
  let sleep: ReturnType<typeof setTimeout> | undefined;
  function wake() {
    awake = true;
    clearTimeout(sleep);
    sleep = setTimeout(() => (awake = false), 3000);
  }

  function choose(next: Look) {
    look = next;
    rememberLook(countdown.id, next);
    wake();
  }
  const step = (by: number) => choose(LOOKS[(LOOKS.indexOf(look) + by + LOOKS.length) % LOOKS.length]!);

  /** A tap shows or hides the buttons; a sideways swipe turns to the next look. */
  let from: { x: number; y: number; awake: boolean } | null = null;
  function onpointerup(e: PointerEvent) {
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 10) {
      if (from.awake) { clearTimeout(sleep); awake = false; }
      else wake();
    }
    from = null;
  }

  $effect(() => {
    dialog.showModal();
    top = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    wake();
    const restore = fillScreen();
    const closed = onBack(() => onclose());
    return () => {
      closed();
      clearTimeout(sleep);
      restore();
    };
  });

  let said: ReturnType<typeof setTimeout> | undefined;
  function say(text: string) {
    message = text;
    clearTimeout(said);
    said = setTimeout(() => (message = null), 2500);
  }

  async function share() {
    if (sharing || !svg) return;
    sharing = true;
    try {
      const picture = pictureOf(svg, Math.max(2, devicePixelRatio));
      if (isPhone) await api.sharePicture(await base64(await picture));
      else {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
        say("Copied");
      }
    } catch (e) {
      say(errorText(e));
    } finally {
      sharing = false;
      wake();
    }
  }
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} onresize={() => (top = parseFloat(getComputedStyle(probe).paddingTop) || 0)} />

<dialog bind:this={dialog} class="full" class:quiet={!awake} aria-label={countdown.title} style:background={scene.background}
  onpointermove={(e) => { if (e.pointerType === "mouse") wake(); }}
  onkeydown={(e) => {
    wake();
    if (e.key === "Escape") { e.preventDefault(); onclose(); }
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  }}
  oncancel={(e) => { e.preventDefault(); onclose(); }}>
  <div class="probe" bind:this={probe}></div>
  <p class="sr-only">{countdown.title}: {today ? "today" : readingText(reading.parts, true)}</p>
  <!-- Tapping the picture is a shortcut; the keyboard has the buttons and arrow keys. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="picture" onpointerdown={(e) => { if (e.isPrimary) from = { x: e.clientX, y: e.clientY, awake }; }} {onpointerup} onpointercancel={() => (from = null)}>
    {#key look}<div class="scene" in:fade={{ duration: ms(260) }} out:fade={{ duration: ms(260), delay: ms(60) }}><SceneView {scene} bind:svg /></div>{/key}
  </div>

  <button class="tool close" class:gone={!awake} inert={!awake} aria-label="Leave full screen" onclick={onclose}><Icon name="close" size="24" /></button>
  <div class="tools" class:gone={!awake} inert={!awake}>
    <button class="tool" aria-label="Edit" title="Edit" onclick={() => onedit(countdown)}><Icon name="edit" size="24" /></button>
    <div class="dots" role="group" aria-label="Look">
      {#each LOOKS as l, i (l)}
        <button aria-label="Look {i + 1}" aria-pressed={look === l} onclick={() => choose(l)}><span></span></button>
      {/each}
    </div>
    <button class="tool main" aria-label={phoneLayout ? "Share" : "Copy picture"} title={phoneLayout ? "Share" : "Copy picture"} disabled={sharing} onclick={share}><Icon name={phoneLayout ? "share" : "copy"} size="24" /></button>
  </div>
  {#if message}<div class="message" role="status" transition:fly={{ y: 12, duration: ms(200) }}>{message}</div>{/if}
</dialog>

<style>
  .full {
    position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden;
    user-select: none; -webkit-user-select: none; outline: none; transition: background-color var(--dur-slow) ease-out;
  }
  .full[open] { animation: fill var(--dur-slow) var(--ease-out); }
  @keyframes fill { from { opacity: 0; transform: scale(0.96); } }
  .quiet { cursor: none; }
  .probe { position: absolute; padding-top: env(safe-area-inset-top); visibility: hidden; }
  .picture { position: absolute; inset: 0; touch-action: none; }
  .scene { position: absolute; inset: 0; }
  /* These sit on a picture of any color, so they bring their own light surface. */
  .tools, .close { background: #fff3dd; color: #49301d; box-shadow: 0 8px 20px rgba(35, 24, 9, 0.24); transition: opacity var(--dur-slow) ease-out, transform var(--dur-slow) var(--ease-out); }
  .tool { display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 13px; cursor: pointer; transition: background-color var(--dur-fast) ease-out, border-radius var(--dur) var(--ease-out); }
  .tools .tool { background: #f5cd93; color: #49301d; }
  .tools .main { background: #a05c0b; color: #fbf3e5; }
  .tool:active { border-radius: 24px; }
  .full :global(button:focus-visible) { outline-color: #49301d; }
  .close { position: absolute; top: calc(1.5rem + env(safe-area-inset-top)); right: calc(1.375rem + env(safe-area-inset-right)); }
  .tools { position: absolute; left: 50%; bottom: calc(1.75rem + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 4px; padding: 10px; border-radius: 34px; transform: translateX(-50%); }
  .tools .tool:first-child { border-start-start-radius: 24px; border-end-start-radius: 24px; }
  .tools .tool:last-child { border-start-end-radius: 24px; border-end-end-radius: 24px; }
  .dots { display: flex; padding: 0 6px; }
  .dots button { display: grid; place-items: center; height: 48px; padding: 0 5px; border: 0; background: none; cursor: pointer; }
  .dots span { display: block; width: 8px; height: 8px; border-radius: 4px; background: #e2a964; transition: width var(--dur) var(--ease-out), background-color var(--dur) ease-out; }
  .dots [aria-pressed="true"] span { width: 24px; background: #a05c0b; }
  .gone { opacity: 0; pointer-events: none; }
  .tools.gone { transform: translate(-50%, 24px); }
  /* Sideways the name runs along the bottom, so the buttons move to the top. */
  @media (orientation: landscape) {
    .tools { left: calc(1.5rem + env(safe-area-inset-left)); bottom: auto; top: calc(0.875rem + env(safe-area-inset-top)); transform: none; }
    .tools.gone { transform: translateY(-24px); }
  }
  .message { position: absolute; left: 50%; bottom: 7.5rem; padding: 0.8rem 1.4rem; border-radius: 18px; background: #49301d; color: #fbf3e5; translate: -50% 0; box-shadow: 0 8px 20px rgba(35, 24, 9, 0.24); }
</style>
