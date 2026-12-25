<script lang="ts">
  import { isEmoji, plainEmoji } from "../countdownScene";
  let { icon }: { icon: string } = $props();
</script>

{#if isEmoji(icon)}<span class="emoji" aria-hidden="true">{plainEmoji(icon)}</span>{:else}<span class="title-font" aria-hidden="true">{icon}</span>{/if}

<style>
  span { line-height: 1; white-space: nowrap; }
  .emoji { font-family: "Noto Emoji", var(--font-ui); font-weight: 700; font-variant-emoji: text; }
</style>
