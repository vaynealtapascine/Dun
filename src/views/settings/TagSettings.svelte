<script lang="ts">
  import type { Tag } from "../../lib/api/types";
  import { api } from "../../lib/api/commands";
  import { inkOn } from "../../lib/color";
  import { app } from "../../lib/stores/app.svelte";
  import Cookie from "../../lib/components/Cookie.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import Modal from "../../lib/components/Modal.svelte";
  import Row from "../../lib/components/Row.svelte";

  const COLORS = ["#6f7f35", "#2f7f79", "#e3a234", "#cd5d3e", "#8e4a6b", "#3a6ea5", "#8d8d93"];
  let name = $state("");
  let editing = $state<Tag | null>(null);
  let open = $state(false);
  let draft = $state({ name: "", color: "" });
  const tags = $derived(app.snapshot?.tags ?? []);

  function edit(tag: Tag) {
    editing = tag;
    draft = { name: tag.name, color: tag.color };
    open = true;
  }

  async function save() {
    const tag = editing;
    if (!tag || !draft.name.trim()) return;
    await app.run(() => api.saveTag(tag.id, draft.name.trim(), draft.color, tag.order));
    open = false;
  }
</script>

{#if tags.length > 0}
  <div class="rows">
    {#each tags as tag (tag.id)}
      <Row title={tag.name} onclick={() => edit(tag)}>
        {#snippet lead()}<span class="row-icon" style:background={tag.color} style:color={inkOn(tag.color)}><Icon name="tag" size="1.375rem" /></span>{/snippet}
      </Row>
    {/each}
  </div>
{/if}

<form onsubmit={(e) => {
  e.preventDefault();
  if (!name.trim()) return;
  const count = tags.length;
  const title = name.trim();
  void app.run(() => api.saveTag(null, title, COLORS[count % COLORS.length]!, count));
  name = "";
}}>
  <input class="name-field" aria-label="New tag" placeholder="New tag" bind:value={name} />
  <button class="btn btn-large" class:btn-primary={!!name.trim()} disabled={!name.trim()}><Icon name="plus" size={22} /> Add</button>
</form>

<Modal bind:open title="Edit tag" bare>
  <input class="name-field" aria-label="Name" bind:value={draft.name} onkeydown={(e) => e.key === "Enter" && save()} />
  <div class="colors" role="group" aria-label="Color">
    {#each [...new Set([...COLORS, ...(editing ? [editing.color] : [])])] as color (color)}
      {@const on = draft.color === color}
      <button style:color style:background={on ? "none" : color} aria-label="Color {color}" aria-pressed={on} onclick={() => (draft.color = color)}>{#if on}<Cookie points={8} depth={0.08} />{/if}</button>
    {/each}
  </div>
  {#snippet footer()}
    <button class="btn btn-large" aria-label="Delete" title="Delete" onclick={() => { const tag = editing!; open = false; void app.run(() => api.deleteTag(tag.id)); }}><Icon name="trash" size={22} /></button>
    <button class="btn btn-primary btn-large grow" disabled={!draft.name.trim()} onclick={save}>Save</button>
  {/snippet}
</Modal>

<style>
  form { display: grid; gap: 0.75rem; }
  .colors { display: grid; grid-template-columns: repeat(8, minmax(0, 2.7rem)); gap: 0.4rem; }
  .colors button { aspect-ratio: 1; padding: 0; border: 0; border-radius: 50%; cursor: pointer; }
  .grow { flex: 1; }
</style>
