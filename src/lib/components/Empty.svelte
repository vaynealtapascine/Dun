<script lang="ts">
  import { fade } from "svelte/transition";
  import { ms } from "../motion";
  import Cookie from "./Cookie.svelte";
  import Icon, { type IconName } from "./Icon.svelte";

  let { icon, text }: { icon: IconName; text?: string } = $props();
</script>

<div class="empty" in:fade={{ duration: ms(200) }}>
  <div class="badge"><Cookie points={10} /><span><Icon name={icon} size="5.25rem" /></span></div>
  {#if text}<p>{text}</p>{/if}
</div>

<style>
  .empty { display: grid; justify-items: center; gap: 1.5rem; padding: clamp(1.5rem, 12vh, 7rem) 1rem 1rem; text-align: center; }
  .badge { position: relative; width: min(13.75rem, 42vh); aspect-ratio: 1; color: var(--container); }
  .badge span { position: absolute; inset: 0; display: grid; place-items: center; color: var(--accent); }
  p { margin: 0; color: var(--canvas-fg); font-size: 1.0625rem; }
</style>
