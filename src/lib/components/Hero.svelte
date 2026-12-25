<script lang="ts">
  /** The one thing a settings page is about: a badge, a few words, a button. */
  import type { Snippet } from "svelte";
  import Cookie from "./Cookie.svelte";
  import Icon, { type IconName } from "./Icon.svelte";

  let { icon, title, note, tone = "plain", children }: {
    icon: IconName; title: string; note?: string | null; tone?: "plain" | "alert" | "ok"; children?: Snippet;
  } = $props();
</script>

<section class="hero {tone}">
  <span class="badge"><Cookie points={10} /><span><Icon name={icon} size="2.3rem" /></span></span>
  <div class="words"><h2>{title}</h2>{#if note}<p>{note}</p>{/if}</div>
  {#if children}<div class="buttons">{@render children()}</div>{/if}
</section>

<style>
  .hero { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 1.25rem 1.125rem; padding: 1.375rem; border-radius: var(--radius-card); background: var(--bg-sunken); color: var(--fg); }
  .alert { background: var(--container); color: var(--on-container); }
  .ok { background: #dfe5b4; color: #2f3d18; }
  .badge { position: relative; width: 4.625rem; height: 4.625rem; color: var(--accent); }
  .ok .badge { color: #55702f; }
  .badge > span { position: absolute; inset: 0; display: grid; place-items: center; color: #fbf3e5; }
  h2 { margin: 0; font-size: 1.3125rem; line-height: 1.25; overflow-wrap: anywhere; }
  p { margin: 0.15rem 0 0; font-size: 0.875rem; }
  .buttons { grid-column: 1 / -1; display: flex; gap: 0.375rem; }
  .buttons > :global(.btn) { min-height: 3.25rem; border-radius: 1.625rem; }
  .buttons > :global(.btn-primary) { flex: 1; }
  .ok .buttons > :global(.btn) { background: var(--shape); color: var(--shape-ink); }
  .ok .buttons > :global(.btn-primary) { background: var(--shape-accent); color: #fbf3e5; }
</style>
