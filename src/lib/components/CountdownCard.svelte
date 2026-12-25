<script lang="ts">
  import type { Countdown } from "../api/types";
  import { inkOn } from "../color";
  import { type CountReading, countedTitle, dateCaption, isToday, readingText, unitLabel, visibleParts } from "../countdown";
  import { DIGIT_HEIGHT, fitLine, widthsOf } from "../fit";
  import { app } from "../stores/app.svelte";
  import Cookie from "./Cookie.svelte";
  import CountdownIcon from "./CountdownIcon.svelte";
  import Icon from "./Icon.svelte";

  let { countdown, reading, onshow, onedit }: {
    countdown: Countdown;
    reading: CountReading;
    onshow?: (c: Countdown) => void;
    onedit?: (c: Countdown) => void;
  } = $props();

  const d = $derived(countdown.display);
  const parts = $derived(visibleParts(reading.parts));
  const today = $derived(isToday(countdown, reading));
  const title = $derived(countedTitle(countdown, reading));
  const caption = $derived(dateCaption(countdown, reading, app.now));
  const progress = $derived(d.showProgress ? reading.progress : null);
  const total = $derived(reading.total ? (reading.total.started ? readingText(reading.total.parts, d.longUnits) : "Not started") : null);

  const spoken = $derived([
    `${title}: ${today ? "today" : `${readingText(reading.parts, true)} ${reading.mode === "until" ? "to go" : "so far"}`}`,
    caption,
    reading.total?.started ? `${readingText(reading.total.parts, true)} in total` : "",
  ].filter(Boolean).join(". "));

  // ---- the reading narrows its letters before it shrinks ----
  let room = $state(0);
  let fonts = $state(0);
  $effect(() => { void document.fonts.load('800 16px "Google Sans Flex"').then(() => (fonts += 1)); });
  const UNIT = 0.44;
  /** Too many units to sit beside the name. */
  const stacked = $derived(d.size !== "large" && !today && parts.length > 3);
  const most = $derived(d.size === "large" ? 64 : d.size === "medium" ? (stacked ? 40 : 48) : stacked ? 26 : 32);
  const fit = $derived.by(() => {
    void fonts;
    // Small words beside big numbers, or everything one size: "3d 8h".
    const pieces: [string, number][] = today ? [["Today", 1]]
      : d.longUnits ? parts.flatMap((p): [string, number][] => [[String(p.value), 1], [unitLabel(p.unit, p.value, true), UNIT]])
      : [[parts.map((p) => `${p.value}${unitLabel(p.unit, p.value, false)}`).join(" "), 1]];
    const gaps = d.longUnits && !today ? parts.length * 0.12 + (parts.length - 1) * 0.22 : 0;
    const all = pieces.map(([text, scale]) => widthsOf(text).map((w) => ({ stretch: w.stretch, width: w.width * scale })));
    const widths = all[0]!.map((w, i) => ({ stretch: w.stretch, width: all.reduce((sum, x) => sum + x[i]!.width, gaps) }));
    const next = fitLine(widths, Math.max(60, room - 2), most * DIGIT_HEIGHT);
    return { size: next.size, stretch: Math.min(d.size === "large" ? 103 : stacked ? 90 : 60, next.stretch) };
  });
</script>

<button
  class="countdown {d.size} {d.fill}" class:stacked
  style:--cd={d.color ?? undefined}
  style:--cd-ink={d.color ? inkOn(d.color) : undefined}
  aria-label={spoken}
  onclick={() => (onshow ?? onedit)?.(countdown)}
  oncontextmenu={onedit ? (e) => { e.preventDefault(); onedit(countdown); } : undefined}
>
  {#if d.size === "large"}<span class="shape"><Cookie points={10} /></span>{/if}
  <span class="top">
    {#if d.icon}<span class="icon"><CountdownIcon icon={d.icon} /></span>{/if}
    <span class="head">
      <span class="name title-font">{title}</span>
      {#if d.size !== "compact"}
        {#if caption}<span class="caption">{caption}</span>{/if}
        {#if countdown.notes && d.size === "large"}<span class="caption notes">{countdown.notes}</span>{/if}
      {/if}
    </span>
    {#if countdown.pinned && d.size === "large"}<span class="pin"><Icon name="pinFill" size={22} /></span>{/if}
  </span>
  <span class="reading digits" aria-hidden="true" bind:clientWidth={room} style:height="{most * 0.9}px" style:font-size="{fit.size}px" style:font-stretch="{fit.stretch}%">
    <span class="line">
      {#if today}Today
      {:else if d.longUnits}{#each parts as p (p.unit)}<span class="part">{p.value}<small>{unitLabel(p.unit, p.value, true)}</small></span>{/each}
      {:else}{parts.map((p) => `${p.value}${unitLabel(p.unit, p.value, false)}`).join(" ")}{/if}
    </span>
  </span>
  {#if total}<span class="total">{total} in total</span>{/if}
  {#if progress !== null}<span class="progress" aria-hidden="true"><span style:width="{progress * 100}%"></span></span>{/if}
</button>

<style>
  .countdown {
    --cd: var(--accent); --cd-ink: var(--accent-fg); --mark: var(--cd-ink);
    position: relative; isolation: isolate; display: grid; width: 100%; min-width: 0; overflow: hidden; padding: 0; border: 0;
    color: var(--ink-here); font: inherit; text-align: left; cursor: pointer;
    transition: transform var(--dur-fast) var(--ease-out), filter var(--dur-fast) ease-out;
  }
  .countdown:active { transform: scale(0.985); }
  .countdown:focus-visible { outline-offset: -4px; }
  @media (hover: hover) { .countdown:hover { filter: brightness(0.97); } }

  .solid { --ink-here: var(--cd-ink); background: var(--cd); }
  .soft, .outline { --ink-here: var(--fg); --mark: color-mix(in srgb, var(--cd) 78%, var(--fg)); }
  .soft { background: color-mix(in srgb, var(--cd) 24%, var(--bg-raised)); }
  .outline { background: var(--bg-raised); box-shadow: inset 0 0 0 2px var(--cd); }

  .top { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
  .icon, .reading { color: var(--mark); }
  .head { display: grid; flex: 1; min-width: 0; gap: 0.1rem; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.2; }
  .caption { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; line-height: 1.3; }
  .pin { align-self: start; display: grid; }
  .reading { display: flex; align-items: center; min-width: 0; }
  .line { display: inline-flex; align-items: baseline; gap: 0.22em; white-space: pre; }
  .part { display: inline-flex; align-items: baseline; gap: 0.12em; }
  small { font-size: 0.44em; font-weight: 700; }
  .total { font-size: 0.8125rem; }

  .large { align-content: space-between; gap: 0.75rem; min-height: 12.875rem; padding: 1.25rem 1.375rem 1.375rem; border-radius: var(--radius-card); }
  .large .icon { font-size: 1.9rem; }
  .large .name { font-size: 1.3125rem; }
  .shape { position: absolute; z-index: -1; top: -3.6rem; right: -2.6rem; width: 13.125rem; height: 13.125rem; color: var(--mark); opacity: 0.16; }

  .medium { grid-template-columns: minmax(0, 1fr) minmax(0, 46%); align-items: center; gap: 0.25rem 0.75rem; min-height: 7rem; padding: 0.9rem 1.25rem; border-radius: 28px; }
  .medium .icon { font-size: 1.4rem; }
  .medium .name { font-size: 1.125rem; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .medium .reading, .compact .reading { justify-content: flex-end; }

  .compact { grid-template-columns: minmax(0, 1fr) minmax(0, 46%); align-items: center; gap: 0 0.75rem; min-height: 4.125rem; padding: 0.4rem 1.25rem; border-radius: 1.375rem; }
  .compact .icon { font-size: 1.25rem; }
  .compact .name { font-size: 1.125rem; }

  .stacked { grid-template-columns: minmax(0, 1fr); padding-block: 0.8rem; }
  .stacked .reading { justify-content: flex-start; }
  .medium .total, .compact .total, .progress { grid-column: 1 / -1; }
  .compact .total { padding-bottom: 0.35rem; }
  .progress { display: block; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--mark) 25%, transparent); overflow: hidden; }
  .progress span { display: block; height: 100%; border-radius: 3px; background: var(--mark); }
  .compact .progress { position: absolute; left: 1.25rem; right: 1.25rem; bottom: 0.3rem; height: 3px; }
</style>
