<script lang="ts">
  import { onDestroy } from "svelte";
  import type { ItemView } from "../api/types";
  import { api } from "../api/commands";
  import { onBack } from "../back";
  import { app } from "../stores/app.svelte";
  import Icon, { type IconName } from "./Icon.svelte";

  let { item, onedit, trigger = true }: {
    item: ItemView;
    onedit: (item: ItemView) => void;
    /** The "more" button; without it the menu opens by holding or right-clicking the row. */
    trigger?: boolean;
  } = $props();
  let dialog: HTMLDialogElement;
  let x = $state(0);
  let y = $state(0);
  /** The menu grows out of the corner nearest where it was opened. */
  let origin = $state("top left");
  const due = $derived(item.status.kind === "due");
  const occurrence = $derived(item.status.kind === "due" ? item.status.occurrence : null);

  let closed: (() => void) | undefined;
  onDestroy(() => closed?.());

  export function openAt(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const wantX = e.clientX || rect.left;
    const wantY = e.clientY || rect.bottom;
    x = Math.max(8, Math.min(wantX, window.innerWidth - 232));
    y = Math.max(8, Math.min(wantY, window.innerHeight - 340));
    origin = `${wantY > y + 40 ? "bottom" : "top"} ${wantX > x + 40 ? "right" : "left"}`;
    dialog.showModal();
    closed?.();
    closed = onBack(() => dialog.close());
  }

  function act(fn: () => void) {
    dialog.close();
    fn();
  }

  function navigate(e: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const buttons = [...dialog.querySelectorAll<HTMLButtonElement>("button")];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 :
      (at + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }
</script>

{#snippet entry(icon: IconName, label: string, fn: () => void)}
  <button onclick={() => act(fn)}><span class="icon"><Icon name={icon} size="1.35rem" /></span>{label}</button>
{/snippet}

{#if trigger}
  <button class="icon-btn" aria-label="Actions for {item.title}" title="More actions" aria-haspopup="dialog" onclick={openAt}>
    <Icon name="more" />
  </button>
{/if}
<dialog bind:this={dialog} aria-label="Actions for {item.title}" style:--x="{x}px" style:--y="{y}px" style:transform-origin={origin} onclose={() => { if (!dialog?.open) closed?.(); }}
  onclick={(e) => { if (e.target === dialog) dialog.close(); }} onkeydown={navigate}>
  <div class="menu">
    {#if item.kind === "timer"}
      {#if item.timer.state === "running" && !due}
        {@render entry("pause", "Pause", () => void app.run(() => api.timer(item.id, "pause")))}
      {:else}
        {@render entry("play", item.timer.state === "paused" ? "Resume" : due ? "Restart" : "Start",
          () => void app.run(() => api.timer(item.id, item.timer.state === "paused" ? "resume" : "start")))}
      {/if}
      {#if item.timer.state !== "idle" && !item.transient}
        {@render entry("reset", "Reset", () => void app.run(() => api.timer(item.id, "reset")))}
      {/if}
    {/if}
    {#if due && item.kind === "timer"}
      {@render entry("check", "Done", () => void app.doneTimer(item))}
    {:else if item.kind !== "timer"}
      {@render entry("check", "Mark done", () => void app.run(() => api.done(item.id, occurrence)))}
    {/if}
    {#if due}
      {@render entry("snooze", "Snooze 5 minutes", () => void app.run(() => api.snooze(item.id, 5, occurrence)))}
      {@render entry("snooze", "Snooze 15 minutes", () => void app.run(() => api.snooze(item.id, 15, occurrence)))}
    {/if}
    {@render entry("edit", "Edit", () => onedit(item))}
    {@render entry(item.transient ? "close" : "archive", item.transient ? "Cancel timer" : "Archive", () => void app.archive(item))}
  </div>
</dialog>

<style>
  dialog { position: fixed; left: var(--x); top: var(--y); margin: 0; padding: 0; width: 224px; max-height: calc(100dvh - 16px); overflow-y: auto;
    border: 0; border-radius: var(--radius); background: var(--bg); color: var(--fg); box-shadow: var(--shadow-float); }
  dialog::backdrop { background: transparent; }
  dialog[open] { animation: menu-in var(--dur-fast) var(--ease-out); }
  @keyframes menu-in { from { opacity: 0; transform: scale(0.94); } }
  .menu { display: grid; gap: 3px; padding: 0.4rem; }
  .menu button {
    display: flex; align-items: center; gap: 0.65rem; min-height: var(--hit); padding: 0.4rem 0.75rem; border: 0; border-radius: 6px;
    background: var(--bg-raised); text-align: left; cursor: pointer; transition: background-color var(--dur-fast) ease-out;
  }
  .menu button:first-child { border-start-start-radius: 14px; border-start-end-radius: 14px; }
  .menu button:last-child { border-end-start-radius: 14px; border-end-end-radius: 14px; }
  .icon { display: grid; place-items: center; }
  .icon :global(svg) { width: 1.15rem; height: 1.15rem; }
  @media (hover: hover) { .menu button:hover { background: var(--bg-sunken); } }
  .menu button:focus-visible { outline-offset: -2px; }
  .menu button:active { background: var(--bg-sunken); }
  /* Phones: a sheet along the bottom edge, within reach of a thumb. */
  @media (max-width: 540px) {
    dialog { inset: auto 0 0; width: 100vw; max-width: 100vw; border-radius: 40px 40px 0 0; }
    dialog::backdrop { background: var(--scrim); }
    dialog[open] { animation: sheet-up var(--dur-slow) var(--ease-out); }
    @keyframes sheet-up { from { transform: translateY(100%); } }
    .menu { padding: 1.9rem 1.375rem max(1.375rem, env(safe-area-inset-bottom)); }
    .menu::before { content: ""; position: absolute; top: 0.75rem; left: 50%; width: 36px; height: 5px; margin-left: -18px; border-radius: 3px; background: var(--soft); }
    .menu button { min-height: 4.25rem; padding: 0.8rem 1rem; gap: 0.9rem; font-size: 1.0625rem; }
    .menu button:first-child { border-start-start-radius: 28px; border-start-end-radius: 28px; }
    .menu button:last-child { border-end-start-radius: 28px; border-end-end-radius: 28px; }
    .icon { width: 2.56rem; height: 2.56rem; border-radius: 13px; background: var(--container); color: var(--on-container); }
    .icon :global(svg) { width: 1.35rem; height: 1.35rem; }
  }
</style>
