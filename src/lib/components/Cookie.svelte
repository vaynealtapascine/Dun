<script lang="ts">
  import { cookiePath } from "../shapes";
  let { points, depth = 0.055 }: { points: number; depth?: number } = $props();
</script>

<svg class="cookie" viewBox="0 0 100 100" aria-hidden="true"><path d={cookiePath(points, depth)} /></svg>

<style>
  .cookie { display: block; width: 100%; height: 100%; fill: currentColor; }
</style>
