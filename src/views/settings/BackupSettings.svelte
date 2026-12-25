<script lang="ts">
  import { api } from "../../lib/api/commands";
  import { app } from "../../lib/stores/app.svelte";
  import Row from "../../lib/components/Row.svelte";

  async function save() {
    const path = await app.run(() => api.backupExport());
    if (path) app.notify(`Saved to ${path}`);
  }

  async function load(mode: "merge" | "replace") {
    const report = await app.run(() => api.backupImport(mode));
    if (!report) return; // cancelled
    const parts = [`${report.registersChanged} changes`];
    if (report.historyAdded) parts.push(`${report.historyAdded} history entries`);
    if (report.deleted) parts.push(`${report.deleted} removed`);
    app.notify(`${mode === "merge" ? "Merged" : "Replaced"}: ${parts.join(", ")}`);
  }
</script>

<div class="rows">
  <Row icon="download" title="Export" note="Everything in Dun and this PC's settings, in one file" onclick={save} />
  <Row icon="sync" title="Merge" note="Keeps whatever is newer on either side" onclick={() => load("merge")} />
  <Row icon="alert" title="Replace" note="This PC, and then your other devices, will match the file" onclick={() => load("replace")} />
</div>
