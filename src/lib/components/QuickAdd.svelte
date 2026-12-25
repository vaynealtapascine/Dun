<script lang="ts">
  import { fade, scale } from "svelte/transition";
  import { easeOut, ms } from "../motion";
  import type { ItemDraft, Ms } from "../api/types";
  import { api, errorText } from "../api/commands";
  import { formatShort } from "../duration";
  import { nagSummary, ruleSummary, when } from "../format";
  import { parseQuickAdd, timerAsReminder, type Parsed } from "../quickadd/parse";
  import { app } from "../stores/app.svelte";
  import Cookie from "./Cookie.svelte";
  import Icon from "./Icon.svelte";

  let {
    onmore,
    onadded,
    onescape,
    autofocus = false,
    placeholder = "Tea in 4m",
    hint,
    sheet = false,
  }: {
    /** Open the full form with what was typed so far. */
    onmore: (draft: Partial<ItemDraft>) => void;
    onadded?: (title: string) => void;
    onescape?: () => void;
    autofocus?: boolean;
    placeholder?: string;
    /** The shortcut that gets here, shown while the box is empty. */
    hint?: string;
    /** Laid out for a phone's bottom sheet: a preview card and big buttons. */
    sheet?: boolean;
  } = $props();

  const TAG_COLORS = ["#3cb371", "#3a86ff", "#f08c2e", "#8a63d2", "#e0483e", "#2fa4c9"];

  let text = $state("");
  let asReminder = $state(false);
  let preview = $state<Ms[] | null>(null);
  let previewError = $state<string | null>(null);
  let busy = $state(false);
  let input: HTMLInputElement | undefined = $state();

  export function focus() {
    input?.focus();
    input?.select();
  }

  export function clear() {
    text = "";
    asReminder = false;
  }

  function parseAt(now: number): Parsed | null {
    if (!text.trim()) return null;
    const p = parseQuickAdd(text, {
      now,
      tags: app.snapshot?.tags ?? [],
      dateOnlyTime: app.snapshot?.settings.dateOnlyTime ?? "09:00:00",
    });
    return asReminder ? timerAsReminder(p, now) : p;
  }

  // Parse against the current minute so the preview doesn't churn every second;
  // saving re-parses with the exact time.
  const minute = $derived(Math.floor(app.now / 60_000) * 60_000);
  const parsed = $derived(parseAt(minute));
  const isTimer = $derived(!asReminder && parsed?.schedule?.kind === "timer");

  function draftOf(p: Parsed, tag: string | null = p.tagId): ItemDraft | null {
    if (!p.schedule) return null;
    return { title: p.title, notes: "", tag, schedule: p.schedule, nag: p.nag, chime: null, quietExempt: null, startTimer: true };
  }

  // Ask the engine to validate and list the next rings; debounced, stale replies dropped.
  let seq = 0;
  $effect(() => {
    const p = parsed;
    const id = ++seq;
    preview = null;
    previewError = null;
    const draft = p?.title ? draftOf(p) : null;
    if (!draft) return;
    const t = setTimeout(() => {
      api
        .previewSchedule(draft)
        .then((next) => id === seq && (preview = next))
        .catch((e) => id === seq && (previewError = errorText(e)));
    }, 150);
    return () => clearTimeout(t);
  });

  const summary = $derived.by(() => {
    const p = parsed;
    if (!p) return null;
    const s = p.schedule;
    if (!s) return p.title ? "No time yet · Enter to pick one" : null;
    if (s.kind === "timer") return `Timer · ${formatShort(s.durationMs)}`;
    if (s.kind === "oneOff") return `Reminder · ${when(s.due, app.now)}`;
    return `${ruleSummary(s.recurrence.rule)}${s.mode === "afterCompletion" ? " · after you finish" : ""}`;
  });

  const tagName = $derived.by(() => {
    const p = parsed;
    if (!p) return null;
    if (p.unknownTag) return `#${p.unknownTag} (new)`;
    const t = app.tag(p.tagId);
    return t ? `#${t.name}` : null;
  });

  /** " · Timer · 4m · #kitchen · nags every 5 minutes" */
  const detail = $derived(
    [summary, tagName, parsed?.nag ? nagSummary(parsed.nag).toLowerCase() : null]
      .filter((part): part is string => !!part)
      .map((part) => ` · ${part}`)
      .join(""),
  );

  /**
   * The words Dun took as time or tag, to show them in color as they're typed:
   * whatever isn't part of the name.
   */
  const pieces = $derived.by(() => {
    const name = (parsed?.title ?? text).split(/\s+/).filter(Boolean);
    let i = 0;
    return text.split(/(\s+)/).map((word) => {
      if (/^\s*$/.test(word)) return { word, name: true };
      const mine = word === name[i];
      if (mine) i++;
      return { word, name: mine };
    });
  });
  let shift = $state(0);

  async function resolveTag(p: Parsed): Promise<string | null> {
    if (!p.unknownTag || !app.snapshot) return p.tagId;
    // "#garden" for a tag that doesn't exist yet creates it.
    const count = app.snapshot.tags.length;
    return (await app.run(() => api.saveTag(null, p.unknownTag!, TAG_COLORS[count % TAG_COLORS.length]!, count))) ?? null;
  }

  async function submit(openForm: boolean) {
    const p = parseAt(app.now);
    if (!p?.title || busy) return;
    busy = true;
    try {
      const tag = await resolveTag(p);
      const draft = draftOf(p, tag);
      if (openForm || !draft) {
        onmore({ title: p.title, tag, nag: p.nag, startTimer: true, ...(p.schedule ? { schedule: p.schedule } : {}) });
        clear();
        return;
      }
      const id = await app.run(() => api.createItem(draft));
      if (id !== undefined) {
        clear();
        onadded?.(p.title);
      }
    } finally {
      busy = false;
    }
  }
</script>

{#if sheet}
  <div class="field-row big">
    <div class="echo" aria-hidden="true"><span style:transform="translateX({-shift}px)">{#each pieces as p, i (i)}{#if p.name}{p.word}{:else}<mark>{p.word}</mark>{/if}{/each}</span></div>
    <!-- svelte-ignore a11y_autofocus -->
    <input bind:this={input} bind:value={text} {placeholder} autofocus enterkeyhint="done" aria-label="Quick add" aria-describedby="quick-preview" disabled={busy}
      onscroll={(e) => (shift = e.currentTarget.scrollLeft)} oninput={(e) => { asReminder = false; shift = e.currentTarget.scrollLeft; }}
      onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(false); } }} />
  </div>
  <div id="quick-preview" class="card-preview" aria-live="polite">
    <span class="badge"><Cookie points={8} /><span><Icon name={isTimer ? "hourglass" : "bellFill"} size="1.625rem" /></span></span>
    <span class="words">
      <span class="name">{parsed?.title || "…"}</span>
      {#if previewError}<span class="error">{previewError}</span>{:else if detail}<span>{detail.replace(/^ · (Reminder · )?/, "")}</span>{/if}
      {#if parsed?.schedule?.kind === "timer" || asReminder}<button class="link" onclick={() => (asReminder = !asReminder)}>{isTimer ? "Reminder instead" : "Timer instead"}</button>{/if}
    </span>
  </div>
  <div class="buttons">
    <button class="btn btn-large" disabled={busy} onclick={() => (parsed?.title ? submit(true) : onmore({}))}>More</button>
    <button class="btn btn-primary btn-large" disabled={busy || !parsed?.title} onclick={() => submit(false)}>Add</button>
  </div>
{:else}
<div class="quick">
  <div class="field-row">
    <Icon name="plus" size={18} />
    <!-- svelte-ignore a11y_autofocus -->
    <input
      bind:this={input}
      bind:value={text}
      {placeholder}
      {autofocus}
      aria-label="Quick add"
      aria-describedby="quick-preview"
      disabled={busy}
      oninput={() => (asReminder = false)}
      onkeydown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submit(e.shiftKey);
        } else if (e.key === "Escape") {
          clear();
          onescape?.();
        }
      }}
    />
    {#if parsed?.title}
      <button class="btn btn-primary" disabled={busy} onclick={() => submit(false)} aria-label="Add item" in:scale={{ start: 0.9, duration: ms(160), easing: easeOut }}>Add</button>
      <button class="btn btn-quiet more" onclick={() => submit(true)} title="Open the full form (Shift+Enter)" in:fade={{ duration: ms(160) }}>More</button>
    {:else if hint}
      <kbd aria-hidden="true">{hint}</kbd>
    {/if}
  </div>
  <div id="quick-preview" class="preview" aria-live="polite">
    {#if parsed && summary}
      <div class="line" class:error={previewError} in:fade={{ duration: ms(160) }}>
        <span class="what"><strong>{parsed.title || "…"}</strong>{detail}</span>
        {#if parsed.schedule?.kind === "timer" || asReminder}
          <button class="link" onclick={() => (asReminder = !asReminder)}>
            {isTimer ? "Reminder instead" : "Timer instead"}
          </button>
        {/if}
      </div>
      {#if previewError}
        <div class="line error">{previewError}</div>
      {:else if preview?.length && parsed.schedule?.kind === "recurring"}
        <div class="line muted">Next {preview.map((t) => when(t, app.now)).join(", ")}</div>
      {/if}
    {/if}
  </div>
</div>
{/if}

<style>
  .big { position: relative; padding: 0 1.25rem; border-radius: 1.375rem; outline: 2px solid var(--fg); outline-offset: -2px; }
  .big input, .echo { min-height: 3.75rem; font-size: 1.125rem; letter-spacing: 0; }
  /* The typed text is drawn underneath, in two colors; the field keeps the caret. */
  .big input { position: relative; padding: 0; }
  .big input:not(:placeholder-shown) { color: transparent; }
  .echo { position: absolute; inset: 0 1.25rem; display: flex; align-items: center; overflow: hidden; color: var(--fg); pointer-events: none; }
  .echo span { white-space: pre; }
  mark { background: none; color: var(--accent); }
  .card-preview { display: flex; align-items: center; gap: 0.875rem; min-height: 6.5rem; padding: 0.75rem 1.25rem 0.75rem 1rem; border-radius: 1.625rem; background: var(--bg-raised); }
  .badge { position: relative; flex: none; width: 3.375rem; height: 3.375rem; color: var(--container); }
  .badge > span { position: absolute; inset: 0; display: grid; place-items: center; color: var(--accent); }
  .words { display: grid; flex: 1; justify-items: end; min-width: 0; gap: 0.15rem; text-align: right; font-size: 0.8125rem; }
  .words > span { max-width: 100%; overflow-wrap: anywhere; }
  .name { color: var(--accent); font-size: 1.125rem; }
  .buttons { display: flex; gap: 0.375rem; }
  .buttons .btn-primary { flex: 1; }
  .quick {
    display: grid;
    gap: 0.3rem;
  }
  .field-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.375rem 0 1rem;
    border-radius: var(--radius);
    background: var(--bg-sunken);
    color: var(--fg-muted);
  }
  .field-row:focus-within { outline: 2px solid var(--focus); outline-offset: -2px; }
  input {
    flex: 1;
    min-width: 0;
    min-height: max(var(--hit), 3.25rem);
    border: none;
    outline: none;
    background: transparent;
    color: var(--fg);
  }
  kbd { flex: none; padding: 0 0.7rem; color: var(--fg-muted); font-family: var(--font-label); font-size: 0.8125rem; }
  .more {
    min-height: 1.9rem;
    padding: 0.2rem 0.7rem;
    font-size: 0.85rem;
  }
  .preview {
    display: grid;
    gap: 0.05rem;
    padding: 0 0.5rem;
    font-size: 0.83rem;
  }
  .preview:empty {
    display: none;
  }
  .line {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    min-width: 0;
  }
  .what {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .link {
    flex: none;
    padding: 0;
    border: none;
    background: none;
    color: var(--focus);
    font-size: inherit;
    cursor: pointer;
  }
  .error {
    color: var(--ringing);
  }
</style>
