<script lang="ts">
  import type { HistoryRow } from "../lib/api/types";
  import { api, errorText } from "../lib/api/commands";
  import { clock, dayLabel, when } from "../lib/format";
  import { app } from "../lib/stores/app.svelte";
  import Icon from "../lib/components/Icon.svelte";
  import Row from "../lib/components/Row.svelte";

  let rows = $state<HistoryRow[]>([]);
  let error = $state<string | null>(null);
  let query = $state("");
  let mode = $state<"done" | "archive">("done");
  const matches = (title: string) => title.toLowerCase().includes(query.trim().toLowerCase());
  const archived = $derived((app.snapshot?.archived ?? []).filter((i) => matches(i.title)));

  async function load() {
    try {
      rows = await api.history(null, null, 300);
      error = null;
    } catch (e) {
      error = errorText(e);
    }
  }

  // Reload whenever anything changes (a Done from a toast or the phone adds rows).
  $effect(() => {
    void app.snapshot;
    void load();
  });

  const undone = $derived(new Set(rows.filter((r) => r.kind === "undo" && r.refId).map((r) => r.refId)));
  const items = $derived(new Map([...(app.snapshot?.archived ?? []), ...(app.snapshot?.items ?? [])].map((i) => [i.id, i])));
  const live = $derived(new Set(app.snapshot?.items.map((i) => i.id)));

  const days = $derived.by(() => {
    const out: { label: string; rows: HistoryRow[] }[] = [];
    for (const row of rows) {
      if (row.kind === "undo" || !matches(row.title)) continue;
      const label = dayLabel(row.at, app.now);
      const last = out.at(-1);
      if (last?.label === label) last.rows.push(row);
      else out.push({ label, rows: [row] });
    }
    return out;
  });

  function note(row: HistoryRow): string {
    return [
      clock(row.at),
      row.kind === "restart" && "restarted",
      row.kind === "done" && row.occurrence && Math.abs(row.at - row.occurrence) > 60_000 && `due ${when(row.occurrence, row.at)}`,
      row.kind === "done" && row.snoozeCount > 0 && `snoozed ${row.snoozeCount}×`,
      undone.has(row.id) && "undone",
    ].filter(Boolean).join(" · ");
  }
</script>

{#if error}<p class="warn" role="alert">{error}</p>{/if}

<label class="search">
  <Icon name="search" size={22} /><span class="sr-only">Search history</span>
  <input type="search" placeholder="Search" bind:value={query} />
</label>

<div class="segmented" role="group" aria-label="Show">
  <button aria-pressed={mode === "done"} onclick={() => (mode = "done")}>Done</button>
  <button aria-pressed={mode === "archive"} onclick={() => (mode = "archive")}>Archived</button>
</div>

{#if mode === "archive"}
  {#if archived.length > 0}
    <div class="rows">
      {#each archived as item (item.id)}
        <Row icon={item.kind === "timer" ? "timerFill" : "bellFill"} title={item.title}>
          {#snippet trail()}<button class="btn" aria-label="Restore {item.title}" onclick={() => app.run(async () => {
            await api.deleteItem(item.id, false);
            app.notify(`Restored “${item.title}”`);
          })}>Restore</button>{/snippet}
        </Row>
      {/each}
    </div>
    <p class="hint">Anything overdue may ring when restored.</p>
  {:else}
    <p class="none">{query ? "No matches" : "Nothing archived"}</p>
  {/if}
{:else}
  {#each days as day (day.label)}
    <section>
      <h2 class="section">{day.label}</h2>
      <div class="rows">
        {#each day.rows as row (row.id)}
          <Row icon={items.get(row.itemId)?.kind === "timer" ? "timerFill" : "check"} title={row.title || "Untitled"} note={note(row)}>
            {#snippet trail()}
              {#if row.kind === "done" && !undone.has(row.id) && live.has(row.itemId)}
                <button class="btn" aria-label="Undo {row.title}" onclick={() => app.run(() => api.undo(row.id))}>Undo</button>
              {/if}
            {/snippet}
          </Row>
        {/each}
      </div>
    </section>
  {:else}
    <p class="none">{query ? "No matches" : "Nothing done yet"}</p>
  {/each}
{/if}

<style>
  .search { display: flex; align-items: center; gap: 0.75rem; padding: 0 1.375rem; border-radius: 1.75rem; background: var(--bg-sunken); color: var(--fg); }
  .search:focus-within { outline: 2px solid var(--focus); outline-offset: -2px; }
  .search input { flex: 1; min-width: 0; min-height: 3.5rem; padding: 0; border: 0; outline: none; background: none; font-size: 1.0625rem; }
  section { display: grid; gap: 0.5rem; }
  .none { margin: 0; padding: 4rem 1rem; text-align: center; color: var(--fg-muted); }
</style>
