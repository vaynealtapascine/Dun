<script lang="ts">
  import type { Scene } from "../countdownScene";
  let { scene, svg = $bindable() }: { scene: Scene; svg?: SVGSVGElement } = $props();
</script>

<!-- Everything is written on the elements themselves, not in a stylesheet, so
     the drawing still looks right when it leaves the page as a picture. -->
<svg bind:this={svg} viewBox="0 0 {scene.width} {scene.height}" width={scene.width} height={scene.height} aria-hidden="true">
  <rect width={scene.width} height={scene.height} fill={scene.background} />
  {#each scene.nodes as n, i (i)}
    {#if n.kind === "path"}
      <path d={n.d} fill={n.fill} fill-opacity={n.opacity} transform={n.scale === 1 ? undefined : `translate(${n.x.toFixed(2)} ${n.y.toFixed(2)}) scale(${n.scale.toFixed(4)})`} />
    {:else}
      <text x={n.x} y={n.y} fill={n.fill} text-anchor={n.anchor} font-size={n.size} font-weight={n.weight}
        font-family={n.emoji ? '"Noto Emoji", sans-serif' : '"Google Sans Flex", "Segoe UI", system-ui, sans-serif'}
        style={n.emoji ? "font-variant-emoji:text" : `font-stretch:${n.stretch.toFixed(1)}%;font-variation-settings:"ROND" 100;font-variant-numeric:lining-nums tabular-nums`}>{n.text}</text>
    {/if}
  {/each}
</svg>

<style>
  svg { display: block; }
</style>
