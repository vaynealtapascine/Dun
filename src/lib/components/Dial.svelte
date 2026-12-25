<script lang="ts">
  /**
   * Dun's dial: a pie of the time left, with the hand of the logo on its edge.
   * Colors come from the card: --d-outer, --d-mid, --d-core, --d-hand, --d-pin.
   */
  let { fraction = 1, ticking = false }: {
    /** Share of the time left, 0 to 1. A whole pie rests with the hand up. */
    fraction?: number;
    /** Drains smoothly from one second to the next. */
    ticking?: boolean;
  } = $props();
  const f = $derived(Math.min(1, Math.max(0, fraction)));
</script>

<svg class="dial" class:ticking viewBox="0 0 122 122" aria-hidden="true">
  <g transform="rotate(-90 61 61)">
    <circle class="pie outer" cx="61" cy="61" r="30.5" stroke-width="61" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset={1 - f} />
    <circle class="pie mid" cx="61" cy="61" r="24.5" stroke-width="49" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset={1 - f} />
  </g>
  <circle class="core" cx="61" cy="61" r="35" />
  <path class="hand" d="M60 -2h2l9 76H51Z" style:transform="rotate({f * 360}deg)" />
  <circle class="pin" cx="61" cy="61" r="4.6" />
</svg>

<style>
  .dial { display: block; width: 100%; height: 100%; overflow: visible; }
  .pie { fill: none; transition: stroke-dashoffset 0.6s var(--ease-out), stroke var(--dur-slow) ease-out; }
  .outer { stroke: var(--d-outer); }
  .mid { stroke: var(--d-mid); }
  .core { fill: var(--d-core); transition: fill var(--dur-slow) ease-out; }
  .hand {
    fill: var(--d-hand); stroke: var(--d-hand); stroke-width: 5; stroke-linejoin: round;
    transform-origin: 61px 61px; transition: transform 0.6s var(--ease-out), fill var(--dur-slow) ease-out, stroke var(--dur-slow) ease-out;
  }
  .pin { fill: var(--d-pin); }
  .ticking .pie { transition: stroke-dashoffset 1s linear, stroke var(--dur-slow) ease-out; }
  .ticking .hand { transition: transform 1s linear, fill var(--dur-slow) ease-out, stroke var(--dur-slow) ease-out; }
</style>
