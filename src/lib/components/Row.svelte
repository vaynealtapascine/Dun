<script lang="ts">
  /**
   * One line of a grouped list: a setting that opens something, switches, or
   * carries its own control. Put several inside a `.rows`.
   */
  import type { Snippet } from "svelte";
  import Icon, { type IconName } from "./Icon.svelte";

  let { icon, title, note, value, onclick, href, checked, onchange, disabled = false, lead, trail, tone }: {
    icon?: IconName;
    title: string;
    /** A second line, for what can't be guessed from the title. */
    note?: string | null;
    /** The current choice, shown before the arrow. */
    value?: string | null;
    onclick?: () => void;
    href?: string;
    /** Makes the row a switch. */
    checked?: boolean;
    onchange?: (on: boolean) => void;
    disabled?: boolean;
    /** Something else in the icon's place. */
    lead?: Snippet;
    trail?: Snippet;
    tone?: "ok";
  } = $props();
</script>

{#snippet inner()}
  {#if lead}{@render lead()}{:else if icon}<span class="row-icon" class:ok={tone === "ok"}><Icon name={icon} size="1.375rem" /></span>{/if}
  <span class="row-text"><span class="row-title">{title}</span>{#if note}<span class="row-note">{note}</span>{/if}</span>
{/snippet}

{#if checked !== undefined}
  <label class="row switch">
    {@render inner()}
    <input type="checkbox" role="switch" {checked} {disabled} onchange={(e) => onchange?.(e.currentTarget.checked)} />
  </label>
{:else if onclick}
  <button type="button" class="row" {onclick} {disabled}>
    {@render inner()}
    {#if value}<span class="row-value">{value}</span>{/if}
    <Icon name="next" size="1.5rem" />
  </button>
{:else if href}
  <a class="row" {href} target="_blank" rel="noreferrer">{@render inner()}<Icon name="next" size="1.5rem" /></a>
{:else}
  <div class="row">{@render inner()}{#if value}<span class="row-value">{value}</span>{/if}{@render trail?.()}</div>
{/if}
