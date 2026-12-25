<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { app } from "../../lib/stores/app.svelte";
  import { setup } from "../../lib/stores/setup.svelte";
  import Row from "../../lib/components/Row.svelte";

  $effect(() => setup.watch());
</script>

{#if setup.missing.length > 0}
  <div class="rows">
    {#each setup.missing as check (check.key)}
      <Row icon={check.icon} title={check.title} note={check.why}>
        {#snippet trail()}
          <button class="btn btn-primary" aria-label="Open {check.title} settings" onclick={() => app.run(() => invoke("open_setting", { key: check.setting }))}>Open</button>
        {/snippet}
      </Row>
    {/each}
  </div>
{/if}
{#if setup.fine.length > 0}
  <div class="rows">
    {#each setup.fine as check (check.key)}<Row icon="check" tone="ok" title={check.title} />{/each}
  </div>
{/if}
<p class="hint">Force-stopping Dun stops all ringing.</p>
