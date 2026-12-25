<script lang="ts">
  import type { ItemView } from "../lib/api/types";
  import { GROUP_TITLES, groupReminders } from "../lib/grouping";
  import { app } from "../lib/stores/app.svelte";
  import { reorder, rowIn, rowOut } from "../lib/motion";
  import Empty from "../lib/components/Empty.svelte";
  import ItemRow from "../lib/components/ItemRow.svelte";
  import SwipeToArchive from "../lib/components/SwipeToArchive.svelte";

  let { items, onedit }: { items: ItemView[]; onedit: (item: ItemView) => void } = $props();

  const groups = $derived(groupReminders(items, app.now));
</script>

{#if groups.length === 0}
  <Empty icon="bellFill" text="Try “Pay rent tomorrow 9am”" />
{:else}
  <div class="groups">
  {#each groups as group (group.key)}
    <section animate:reorder in:rowIn out:rowOut>
      <!-- Ringing cards need no heading to say so. -->
      <h2 class:sr-only={group.key === "ringing"}>{GROUP_TITLES[group.key]}</h2>
      <div class="list" role="list">
        {#each group.items as item (item.id)}
          <div role="listitem" animate:reorder in:rowIn out:rowOut style:--swipe-radius={group.key === "ringing" ? "var(--radius-card)" : "var(--radius-row)"}>
            <SwipeToArchive label={item.title} onarchive={() => app.archive(item)}>
              <ItemRow {item} {onedit} />
            </SwipeToArchive>
          </div>
        {/each}
      </div>
    </section>
  {/each}
  </div>
{/if}

<style>
  .groups { display: grid; gap: 0.75rem; }
  section { display: grid; gap: 0.375rem; }
  h2 { margin: 0; padding: 0.375rem 0.6875rem 0; color: var(--canvas-fg); font-size: 1.125rem; line-height: 1.4; }
  :global(:root:not([data-timer-overdue="true"])) h2 { color: var(--fg); }
  .list { display: grid; gap: var(--list-gap, 0.375rem); }
</style>
