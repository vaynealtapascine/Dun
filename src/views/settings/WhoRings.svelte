<script lang="ts">
  import { app } from "../../lib/stores/app.svelte";
  import { isPhone } from "../../lib/platform";
  import Row from "../../lib/components/Row.svelte";

  const handoff = $derived(app.snapshot?.settings.handoff);
  // Each PC decides for itself when nobody is at it; the phone can't know.
  const away = $derived(isPhone || !app.local ? "Away" : `Away ${app.local.idleThresholdS / 60} min`);
</script>

{#if handoff?.enabled}
  <h2 class="section">Which one rings?</h2>
  <div class="rows">
    <Row icon="computer" title="At the PC" note="PC rings" />
    <Row icon="phone" title={away} note="Phone rings" />
    <Row icon="cloudOff" title="Phone offline" note="PC rings after {Math.round(handoff.failLoudAfterS / 60)} min" />
  </div>
{/if}
