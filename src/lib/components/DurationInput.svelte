<script lang="ts">
  import { untrack } from "svelte";
  import { joinDuration, splitDuration } from "../dates";
  import { MAX_HOURS } from "../duration";
  import { stepField } from "../gestures";

  let { value = $bindable(null), disabled = false, onenter }: {
    /** Milliseconds; null while a field holds something that isn't a time. */
    value?: number | null;
    disabled?: boolean;
    onenter?: () => void;
  } = $props();

  const FIELDS = ["hours", "minutes", "seconds"] as const;
  type Field = (typeof FIELDS)[number];
  const MAX: Record<Field, number> = { hours: MAX_HOURS, minutes: 59, seconds: 59 };
  const LABEL: Record<Field, string> = { hours: "Hours", minutes: "Minutes", seconds: "Seconds" };

  const pad = (n: number) => String(n).padStart(2, "0");
  let text = $state<Record<Field, string>>({ hours: "00", minutes: "05", seconds: "00" });
  /** The box in color: the one last touched. */
  let active = $state<Field>("minutes");

  function parse(): number | null {
    const [h, m, s] = FIELDS.map((f) => (/^\d*$/.test(text[f].trim()) ? Number(text[f] || 0) : NaN)) as [number, number, number];
    if (!(h <= MAX.hours && m <= MAX.minutes && s <= MAX.seconds)) return null;
    return joinDuration(h, m, s);
  }

  // A value set from outside (a preset, the form opening) fills the boxes.
  $effect(() => {
    const next = value;
    untrack(() => {
      if (next === null || next === parse()) return;
      const { h, m, s } = splitDuration(next);
      text = { hours: pad(h), minutes: pad(m), seconds: pad(s) };
      active = h ? "hours" : m || !s ? "minutes" : "seconds";
    });
  });

  function set(field: Field, next: string) {
    text[field] = next;
    value = parse();
  }

  function step(field: Field, delta: number) {
    set(field, stepField(text[field], delta, MAX[field]));
  }

  /** Up and Down nudge a box; with Shift, by ten. */
  function onkeydown(e: KeyboardEvent, field: Field) {
    if (e.key === "Enter" && onenter) {
      e.preventDefault();
      onenter();
    }
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    step(field, (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
  }

  /** The wheel turns a box only once it has focus, so scrolling past never changes it. */
  function wheelSteps(node: HTMLInputElement, field: Field) {
    function onwheel(e: WheelEvent) {
      if (document.activeElement !== node || e.deltaY === 0) return;
      e.preventDefault();
      step(field, e.deltaY < 0 ? 1 : -1);
    }
    node.addEventListener("wheel", onwheel, { passive: false });
    return { destroy: () => node.removeEventListener("wheel", onwheel) };
  }

  function onblur(field: Field) {
    const t = text[field].trim();
    if (/^\d*$/.test(t)) set(field, pad(Number(t || 0)));
  }
</script>

<div class="duration" class:wide={text.hours.length > 2} role="group" aria-label="Duration">
  {#each FIELDS as field (field)}
    <input
      class="digits"
      class:active={active === field}
      class:zero={/^0*$/.test(text[field])}
      class:four={text[field].length > 3}
      type="text" inputmode="numeric" autocomplete="off" maxlength={field === "hours" ? 4 : 2}
      aria-label={LABEL[field]}
      aria-invalid={value === null && !(Number(text[field] || 0) <= MAX[field])}
      value={text[field]}
      {disabled}
      use:wheelSteps={field}
      oninput={(e) => set(field, e.currentTarget.value)}
      onfocus={(e) => { active = field; e.currentTarget.select(); }}
      onblur={() => onblur(field)}
      onkeydown={(e) => onkeydown(e, field)}
    />
  {/each}
</div>

<style>
  .duration { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.25rem; transition: grid-template-columns var(--dur-slow) var(--ease-out); }
  .wide { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); }
  input {
    width: 100%; min-width: 0; height: 5.5rem; padding: 0; border: 0; border-radius: 10px;
    background: var(--bg-sunken); color: var(--accent); caret-color: currentColor; text-align: center;
    font-size: 4.5rem; font-weight: 620; font-stretch: 40%;
    transition: border-radius var(--dur-slow) var(--spring), background-color var(--dur) ease-out, color var(--dur) ease-out;
  }
  .zero { color: var(--soft); }
  .wide input:not(:first-child) { font-stretch: 34%; }
  input:first-child { border-start-start-radius: 30px; border-end-start-radius: 30px; }
  input:last-child { border-start-end-radius: 30px; border-end-end-radius: 30px; }
  input.active { border-radius: 2.75rem; background: var(--accent); color: var(--accent-fg); }
  input[aria-invalid="true"] { background: var(--alarm); color: var(--alarm-fg); }
  input:focus-visible { outline-offset: 2px; }
  input::selection { background: color-mix(in srgb, currentColor 25%, transparent); color: inherit; }
</style>
