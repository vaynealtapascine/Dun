<script lang="ts">
  import { tick, untrack } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { onBackButtonPress } from "@tauri-apps/api/app";
  import { listen } from "@tauri-apps/api/event";
  import type { Countdown, ItemDraft, ItemView } from "./lib/api/types";
  import { api } from "./lib/api/commands";
  import { goBack, onBack } from "./lib/back";
  import { filterItems } from "./lib/grouping";
  import { when } from "./lib/format";
  import { isPhone, isPreview, phoneLayout } from "./lib/platform";
  import { startForegroundSync } from "./lib/phoneSync";
  import { enterFrom, ms, reducedMotion, reveal } from "./lib/motion";
  import { timerReading } from "./lib/timer";
  import { wheelScrollsX } from "./lib/gestures";
  import { fade, fly } from "svelte/transition";
  import { app } from "./lib/stores/app.svelte";
  import Icon from "./lib/components/Icon.svelte";
  import Modal from "./lib/components/Modal.svelte";
  import NewTimer from "./lib/components/NewTimer.svelte";
  import QuickAdd from "./lib/components/QuickAdd.svelte";
  import TagDot from "./lib/components/TagDot.svelte";
  import CountdownForm from "./views/CountdownForm.svelte";
  import Countdowns from "./views/Countdowns.svelte";
  import FullCountdown from "./views/FullCountdown.svelte";
  import FullTimer from "./views/FullTimer.svelte";
  import ItemForm from "./views/ItemForm.svelte";
  import Reminders from "./views/Reminders.svelte";
  import Settings, { PAGES, type SettingsPage } from "./views/Settings.svelte";
  import Timers from "./views/Timers.svelte";
  import logo from "./assets/logo.png";
  import logoDark from "./assets/logo-dark.png";

  type Tab = "reminders" | "timers" | "countdowns";

  const TABS: Tab[] = ["timers", "reminders", "countdowns"];
  const TAB_LOOK = {
    timers: { label: "Timers", icon: "hourglass" },
    reminders: { label: "Reminders", icon: "bellFill" },
    countdowns: { label: "Countdowns", icon: "calendarFill" },
  } as const;

  let tab = $state<Tab>("timers");
  /** Which way the last tab change went, so the new panel arrives from that side. */
  let direction = $state(0);
  let mainEl = $state<HTMLElement>();
  /** Each tab keeps its own place in the list. */
  const scrollTops: Record<Tab, number> = { timers: 0, reminders: 0, countdowns: 0 };
  /** The add button tucks its label away while the list scrolls down. */
  let fabCompact = $state(false);
  let lastScroll = 0;
  /** The settings pages opened on the way to the one showing, if any. */
  let pages = $state<SettingsPage[]>([]);
  const page = $derived(pages.at(-1) ?? null);
  const inSettings = $derived(page !== null);
  /** Which way the last page change went. */
  let deeper = $state(true);
  let showTools = $state(false);
  let query = $state("");
  let tagFilter = $state<string | null>(null);
  let formOpen = $state(false);
  let editing = $state<ItemView | null>(null);
  let prefill = $state<Partial<ItemDraft> | null>(null);
  let countdownOpen = $state(false);
  let editingCountdown = $state<Countdown | null>(null);
  let quickAdd = $state<QuickAdd>();
  /** Phones: typing a reminder in one line, in a sheet over the keyboard. */
  let quickSheet = $state(false);
  let searchInput = $state<HTMLInputElement>();
  /** The timer filling the screen. */
  let fullId = $state<string | null>(null);
  /** The countdown filling the screen. */
  let shownId = $state<string | null>(null);
  type DeepLink = { kind: "open" } | { kind: "item"; id: string }
    | { kind: "new"; draft: ItemDraft } | { kind: "error"; message: string };
  let linkVersion = $state(0);
  let checkedLinkVersion = $state(-1);
  let takingLink = $state(false);
  let pendingLink = $state<DeepLink | null>(null);
  let dialogOpen = $state(false);
  const readyForLinks = $derived(app.snapshot !== null);

  // Leave unsaved forms intact. The native queue retains cold-start links until
  // the snapshot and event listener are ready, then delivers one at a time.
  $effect(() => {
    const version = linkVersion;
    if (!isPreview && readyForLinks && !formOpen && !countdownOpen && !dialogOpen && !pendingLink && !takingLink && checkedLinkVersion !== version) untrack(async () => {
      takingLink = true;
      try {
        const link = await invoke<DeepLink | null>("take_deep_link");
        if (link?.kind === "item") app.setSnapshot(await api.snapshot());
        pendingLink = link;
      } catch (e) { app.error = String(e); }
      finally { checkedLinkVersion = version; takingLink = false; }
    });
  });

  $effect(() => {
    const link = pendingLink;
    if (link && !formOpen && !countdownOpen && !dialogOpen) untrack(() => {
      pendingLink = null;
      linkVersion++;
      if (link.kind === "error") app.error = link.message;
      else {
        closeSettings();
        if (link.kind === "new") add(link.draft);
        if (link.kind === "item") {
          const id = link.id;
          const item = app.snapshot?.items.find(i => i.id === id);
          if (item) { selectTab(item.kind === "timer" ? "timers" : "reminders"); edit(item); }
          else app.error = "This item is archived or is not available on this device yet.";
        }
      }
    });
  });

  function shortcuts(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (page === null && tab !== "countdowns") {
        tick().then(() => quickAdd?.focus());
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && page === null) {
      e.preventDefault();
      showTools = true;
      tick().then(() => searchInput?.focus());
    }
    if (e.key === "Escape") {
      closeSearch();
      if (page !== null) leavePage();
    }
  }

  $effect(() => {
    document.documentElement.dataset.theme = app.local?.theme ?? "system";
  });

  $effect(() => {
    app.start();
    // The phone's alarms sync before every alert; this keeps the list honest
    // in between, while someone is actually looking at it.
    const stopSync = isPhone ? startForegroundSync() : undefined;
    const focus = listen<string>("focus-item", (e) => {
      const item = app.snapshot?.items.find((i) => i.id === e.payload);
      if (item) edit(item);
    });
    // "More" in the quick-add window continues here.
    const openForm = listen<Partial<ItemDraft>>("open-form", (e) => add(e.payload));
    const deepLinks = listen("deep-link-pending", () => { linkVersion++; });
    deepLinks.then(() => { linkVersion++; });
    // The preview's phone has no Back button of its own to listen to.
    const back = isPhone && !isPreview
      ? onBackButtonPress(() => { if (!goBack()) void api.leaveApp().catch(() => {}); })
      : undefined;
    const dialogs = new MutationObserver(() => { dialogOpen = !!document.querySelector("dialog[open]"); });
    dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    return () => {
      app.stop();
      stopSync?.();
      focus.then((f) => f());
      openForm.then((f) => f());
      deepLinks.then((f) => f());
      back?.then((l) => l.unregister());
      dialogs.disconnect();
    };
  });

  const snapshot = $derived(app.snapshot);
  const visible = $derived(snapshot ? filterItems(snapshot.items, query, tagFilter, snapshot.tags) : []);
  const ringingCount = $derived(
    snapshot?.items.filter((i) => i.kind !== "timer" && i.status.kind === "due" && !i.status.snoozed && i.ring?.held == null).length ?? 0,
  );
  const timersRingingCount = $derived(snapshot?.items.filter((i) => i.kind === "timer" && i.status.kind === "due" && !i.status.snoozed && i.ring?.held == null).length ?? 0);
  $effect(() => {
    document.documentElement.dataset.timerOverdue = String(timersRingingCount > 0);
    return () => { delete document.documentElement.dataset.timerOverdue; };
  });
  const badges = $derived({ timers: timersRingingCount, reminders: ringingCount, countdowns: 0 });
  /** Leaves full screen by itself once the timer is stopped, done or gone. */
  const fullItem = $derived.by(() => {
    const item = fullId ? snapshot?.items.find((i) => i.id === fullId) : undefined;
    return item && timerReading(item, app.now).phase !== "ready" ? item : null;
  });
  $effect(() => {
    if (fullId && snapshot && !fullItem) fullId = null;
  });
  const shownCountdown = $derived(shownId ? (snapshot?.countdowns.find((c) => c.id === shownId && !c.deleted) ?? null) : null);
  $effect(() => {
    if (shownId && snapshot && !shownCountdown) shownId = null;
  });
  const mutedUntil = $derived(
    snapshot?.settings.muteUntil != null && snapshot.settings.muteUntil > app.now ? snapshot.settings.muteUntil : null,
  );

  /** New counts arrive with a small pop, so a tab that starts ringing is noticed. */
  function badgeIn(_node: Element) {
    return {
      duration: ms(260),
      css: (t: number) => `transform: scale(${0.4 + 0.6 * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI) * 0.12}); opacity: ${Math.min(1, t * 2)};`,
    };
  }

  function selectTab(next: Tab) {
    if (next === tab) {
      // A second tap on the current tab goes back to the top, as on most phones.
      mainEl?.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    if (mainEl) scrollTops[tab] = mainEl.scrollTop;
    direction = Math.sign(TABS.indexOf(next) - TABS.indexOf(tab));
    tab = next;
    fabCompact = false;
    tick().then(() => {
      if (mainEl) mainEl.scrollTop = scrollTops[next];
      lastScroll = mainEl?.scrollTop ?? 0;
    });
  }

  function onscroll() {
    const top = mainEl?.scrollTop ?? 0;
    if (Math.abs(top - lastScroll) < 12) return;
    fabCompact = top > lastScroll && top > 48;
    lastScroll = top;
  }

  function openPage(next: SettingsPage) {
    deeper = true;
    pages.push(next);
  }

  function closeSettings() {
    pages = [];
  }

  function leavePage() {
    deeper = false;
    pages.pop();
  }

  function closeSearch() {
    query = "";
    tagFilter = null;
    showTools = false;
  }

  $effect(() => {
    if (inSettings) return onBack(leavePage);
  });
  const searching = $derived(showTools || query !== "" || tagFilter !== null);
  $effect(() => {
    if (searching) return onBack(closeSearch);
  });

  function edit(item: ItemView) {
    editing = item;
    prefill = null;
    formOpen = true;
  }

  function editCountdown(c: Countdown | null) {
    editingCountdown = c;
    countdownOpen = true;
  }

  function add(draft: Partial<ItemDraft> | null = null) {
    editing = null;
    prefill = draft;
    formOpen = true;
  }
</script>
<!-- A mouse's own Back button. -->
<svelte:window onkeydown={shortcuts} onmouseup={(e) => { if (e.button === 3) goBack(); }} />

{#snippet tabs()}
  <div class="tabs" class:bar={phoneLayout} role="tablist" tabindex="-1" aria-label="Items" onkeydown={(e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const index = e.key === "Home" ? 0 : e.key === "End" ? 2 : (TABS.indexOf(tab) + (e.key === "ArrowRight" ? 1 : 2)) % 3;
    selectTab(TABS[index]!);
    (e.currentTarget.children[index] as HTMLElement).focus();
  }}>
    {#each TABS as t (t)}
      <button id="tab-{t}" role="tab" tabindex={tab === t ? 0 : -1} aria-controls="items-panel" aria-selected={tab === t} onclick={() => selectTab(t)}>
        {#if phoneLayout}<span class="tab-icon"><Icon name={TAB_LOOK[t].icon} size={19} /></span>{/if}
        <span>{TAB_LOOK[t].label}</span>
        {#if badges[t] > 0 && tab !== t}<span class="badge" in:badgeIn>{badges[t]}</span>{/if}
      </button>
    {/each}
  </div>
{/snippet}

<div class="app" class:phone={phoneLayout} class:noticed={!!(app.notice || app.error)}>
  <header class:settings-header={page !== null}>
    {#if page !== null}
      <button class="icon-btn solid" aria-label="Back" onclick={leavePage}><Icon name="back" size={24} /></button>
      <h1>{PAGES[page]}</h1>
      <span class="spacer"></span>
    {:else}
      <h1 class="logo"><span class="sr-only">Dun</span><img class="light" src={logo} alt="" /><img class="dark" src={logoDark} alt="" /></h1>
      <span class="spacer"></span>
      {#if mutedUntil}
        <button class="mute-status" onclick={() => app.run(() => api.unmute())} title="Unmute">
          <Icon name="bellOff" size={16} /><span>Muted until {when(mutedUntil, app.now)}</span>
        </button>
      {/if}
      <button class="icon-btn solid" class:tools-active={showTools || query || tagFilter} aria-label="Search and filter" aria-expanded={showTools} aria-controls="filter-tools" onclick={() => {
        showTools = !showTools;
        if (showTools) tick().then(() => searchInput?.focus());
      }}><Icon name="search" size={21} /></button>
      <button class="icon-btn solid" aria-label="Settings" onclick={() => openPage("home")}><Icon name="gear" size={24} /></button>
    {/if}
  </header>

  {#if page !== null}
    <!-- Each page starts at its own top. -->
    {#key page}
      <main class="settings-main"><div in:enterFrom={{ x: deeper ? 24 : -24 }}><Settings {page} onopen={openPage} /></div></main>
    {/key}
  {:else}
    {#if !phoneLayout}{@render tabs()}{/if}

    {#if showTools}
      <div class="toolbar" id="filter-tools" transition:reveal>
        <label class="search">
          <Icon name="search" size={18} /><span class="sr-only">Search</span>
          <input bind:this={searchInput} type="search" placeholder="Search {tab}" bind:value={query} />
        </label>
        {#if tab !== "countdowns" && (snapshot?.tags.length ?? 0) > 0}
          <div class="tags" role="group" aria-label="Filter by tag" use:wheelScrollsX>
            <button class="chip" aria-pressed={tagFilter === null} onclick={() => (tagFilter = null)}>All</button>
            {#each snapshot?.tags ?? [] as t (t.id)}
              <button class="chip" aria-pressed={tagFilter === t.id} onclick={() => (tagFilter = tagFilter === t.id ? null : t.id)}><TagDot color={t.color} />{t.name}</button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
    {#if !phoneLayout && tab !== "countdowns"}
      <div class="capture">
        <QuickAdd bind:this={quickAdd} placeholder={tab === "reminders" ? "Call mum tomorrow 9am" : undefined} hint="Ctrl+K" onmore={add} onadded={(title) => app.notify(`Added “${title}”`)} />
      </div>
    {/if}

    <main class="panel" bind:this={mainEl} {onscroll}>
      {#key tab}
      <div id="items-panel" role="tabpanel" aria-labelledby={"tab-" + tab} tabindex="-1" in:enterFrom={{ x: direction * 24 }}>
      {#if !snapshot}
        <p class="muted loading" role="status">Loading timers and reminders…</p>
      {:else if tab !== "countdowns" && (query || tagFilter) && !visible.some((i) => tab === "timers" ? i.kind === "timer" : i.kind !== "timer" && i.status.kind !== "idle")}
        <div class="empty-results">
          <h2>No matching {tab}</h2>
          <p class="muted">Try another search or clear your filters.</p>
          <button class="btn" onclick={() => { query = ""; tagFilter = null; }}>Clear filters</button>
        </div>
      {:else if tab === "reminders"}
        <Reminders items={visible} onedit={edit} />
      {:else if tab === "timers"}
        <Timers items={visible} onedit={edit} onfill={(item) => (fullId = item.id)} />
      {:else}
        <Countdowns {query} onedit={editCountdown} onshow={(c) => (shownId = c.id)} />
      {/if}
      </div>
      {/key}
    </main>

    {#if tab === "timers"}
      <NewTimer />
    {:else if tab === "reminders"}
      <div class="split" class:compact={fabCompact} transition:fly={{ y: 24, duration: ms(200) }}>
        <button class="fab" class:compact={fabCompact} aria-label="Add reminder" onclick={() => (phoneLayout ? (quickSheet = true) : add())}>
          <Icon name="plus" size={24} /><span class="fab-label">Add reminder</span>
        </button>
        {#if phoneLayout}<button class="fab arrow" aria-label="All options" title="All options" onclick={() => add()}><Icon name="down" size={24} /></button>{/if}
      </div>
    {:else if tab === "countdowns"}
      <button class="fab" class:compact={fabCompact} aria-label="Add countdown" onclick={() => editCountdown(null)} transition:fly={{ y: 24, duration: ms(200) }}>
        <Icon name="plus" size={24} /><span class="fab-label">Add countdown</span>
      </button>
    {/if}
    {#if phoneLayout}{@render tabs()}{/if}
  {/if}

  {#if app.notice && !app.error}
    <div class="notice" role="status" in:fly={{ y: 16, duration: ms(220) }} out:fade={{ duration: ms(160) }}>
      <span>{app.notice}</span>
      {#if app.noticeUndo}<button class="btn" onclick={() => app.run(() => app.noticeUndo!())}>Undo</button>{/if}
    </div>
  {/if}
  {#if app.error}
    <div class="error" role="alert" in:fly={{ y: 16, duration: ms(220) }} out:fade={{ duration: ms(160) }}>
      <span>{app.error}</span>
      <button class="icon-btn" aria-label="Dismiss" onclick={() => (app.error = null)}><Icon name="close" size={18} /></button>
    </div>
  {/if}
</div>
{#if fullItem}<FullTimer item={fullItem} onclose={() => (fullId = null)} />{/if}
{#if shownCountdown}{#key shownCountdown.id}<FullCountdown countdown={shownCountdown} onedit={editCountdown} onclose={() => (shownId = null)} />{/key}{/if}
<Modal bind:open={quickSheet} title="Add reminder" bare>
  <QuickAdd sheet placeholder="Pay rent tomorrow 9am" onmore={(draft) => { quickSheet = false; add(draft); }} onadded={(title) => { quickSheet = false; app.notify(`Added “${title}”`); }} />
</Modal>
<ItemForm bind:open={formOpen} item={editing} {prefill} initialKind={tab === "timers" ? "timer" : "once"} />
<CountdownForm bind:open={countdownOpen} countdown={editingCountdown} />

<style>
  .app { --edge: var(--page-gutter, 0.6875rem); --dock-bottom: 1.375rem; display: flex; flex-direction: column; height: 100dvh; max-width: var(--app-width); margin-inline: auto; }
  .phone { --dock-bottom: calc(3.84rem + 1.0625rem + env(safe-area-inset-bottom)); }
  /* The add button makes room for a message below it. */
  .noticed { --dock-bottom: 5.1rem; }
  .phone.noticed { --dock-bottom: calc(3.84rem + 4.7rem + env(safe-area-inset-bottom)); }

  header { display: flex; align-items: center; gap: 0.25rem; padding: calc(0.875rem + env(safe-area-inset-top)) 1.375rem 0.75rem; }
  .settings-header { gap: 0.875rem; min-height: 5.4rem; }
  h1 { margin: 0; font-size: 1.75rem; line-height: 1; }
  .logo { flex: none; height: 3.3rem; margin-left: -0.1rem; }
  .logo img { display: block; height: 100%; width: auto; }
  .logo .dark { display: none; }
  :global(:root[data-theme="dark"]) .logo .light { display: none; }
  :global(:root[data-theme="dark"]) .logo .dark { display: block; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .logo .light { display: none; }
    :global(:root:not([data-theme="light"])) .logo .dark { display: block; }
  }
  .solid { position: relative; width: 2.5625rem; height: 2.5625rem; background: var(--accent); color: var(--accent-fg); }
  .solid::before { content: ""; position: absolute; inset: -0.25rem -0.125rem; }
  @media (hover: hover) { .solid:hover { background: color-mix(in srgb, var(--accent) 90%, var(--fg)); color: var(--accent-fg); } }
  .solid.tools-active { background: var(--container); color: var(--on-container); }
  .spacer { flex: 1; }
  .mute-status { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2.5625rem; padding: 0.3rem 0.8rem; border: 0; border-radius: 13px; background: var(--container); color: var(--on-container); cursor: pointer; font-family: var(--font-label); font-size: 0.8rem; max-width: 50%; }
  .mute-status span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Windows: connected buttons under the logo. */
  .tabs { display: flex; gap: 3px; padding: 0 var(--edge) 0.375rem; }
  .tabs button { position: relative; flex: 1; min-width: 0; min-height: 2.75rem; padding: 0.4rem 0.25rem; border: none; border-radius: 6px; background: var(--container); color: var(--on-container); cursor: pointer; font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; transition: color var(--dur) var(--ease-out), background-color var(--dur) var(--ease-out), border-radius var(--dur-slow) var(--ease-out); }
  .tabs button:first-child { border-start-start-radius: 1.375rem; border-end-start-radius: 1.375rem; }
  .tabs button:last-child { border-start-end-radius: 1.375rem; border-end-end-radius: 1.375rem; }
  .tabs:not(.bar) button[aria-selected="true"] { border-radius: 1.375rem; background: var(--accent); color: var(--accent-fg); }
  @media (hover: hover) { .tabs:not(.bar) button:not([aria-selected="true"]):hover { background: color-mix(in srgb, var(--container) 90%, var(--fg)); } }
  /* Phones: a bar along the bottom, within reach of a thumb. */
  .bar { position: relative; z-index: 5; gap: 0; padding: 0 0 env(safe-area-inset-bottom); background: var(--container); box-shadow: 0 -4px 8px rgba(70, 49, 28, 0.1); }
  /* Wider than the list: the bar still runs edge to edge. */
  .bar::before { content: ""; position: absolute; z-index: -1; inset: 0 calc((100% - 100vw) / 2); background: inherit; box-shadow: inherit; }
  .bar button, .bar button:first-child, .bar button:last-child { display: grid; justify-items: center; align-content: center; gap: 0.2rem; min-height: 3.84rem; padding: 0.3rem 0 0.25rem; border-radius: 0; background: none; font-size: 0.7125rem; line-height: 1rem; }
  .tab-icon { display: grid; place-items: center; width: 3.3125rem; height: 1.8125rem; border-radius: 1rem; transition: background-color var(--dur) var(--ease-out); }
  .bar [aria-selected="true"] .tab-icon { background: var(--soft); animation: pill var(--dur-slow) var(--spring); }
  @keyframes pill { from { transform: scaleX(0.6); } }
  .bar button:focus-visible { outline-offset: -4px; }
  .badge { display: inline-grid; place-items: center; min-width: 1.2rem; height: 1.2rem; margin-left: 0.35rem; padding: 0 0.3rem; border-radius: 0.6rem; background: var(--alarm); color: var(--alarm-fg); font-size: 0.75rem; font-weight: 700; line-height: 1; }
  .bar .badge { position: absolute; top: 0.25rem; left: calc(50% + 0.55rem); margin: 0; }

  .toolbar { display: grid; gap: 0.55rem; padding: 0.375rem var(--edge); }
  .search { display: flex; min-width: 0; align-items: center; gap: 0.6rem; padding: 0 1.1rem; border-radius: var(--radius); background: var(--bg-sunken); color: var(--fg-muted); }
  .search:focus-within { outline: 2px solid var(--focus); outline-offset: -2px; }
  .search input { width: 100%; min-width: 0; min-height: max(var(--hit), 3rem); padding: 0; border: none; outline: none; background: transparent; color: var(--fg); }
  .tags { display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; }
  .tags .chip { flex: none; }
  .capture { padding: 0 var(--edge) 0.375rem; }
  main { flex: 1; min-height: 0; overflow-y: auto; overflow-x: clip; padding: 0.125rem var(--edge) max(1.25rem, env(safe-area-inset-bottom)); }
  .panel { padding-bottom: 6.25rem; }
  .loading { text-align: center; padding: 3rem 1rem; }
  .empty-results { text-align: center; padding: 3rem 1rem; }
  .empty-results h2 { margin: 0; font-size: 1.6rem; }
  .empty-results p { margin: 0.5rem 0 1.25rem; }

  .split { display: flex; gap: 2px; border-radius: 1.625rem; box-shadow: var(--shadow-float); }
  .split .fab { box-shadow: none; }
  .split, .app > .fab { position: fixed; right: max(1.375rem, calc((100vw - var(--app-width)) / 2 + 1.375rem)); bottom: var(--dock-bottom); transition: bottom var(--dur) var(--ease-out); }
  .fab { display: flex; align-items: center; justify-content: center; height: 3.25rem; min-width: 3.25rem; padding: 0 1.375rem 0 1.1rem; border-radius: 1.625rem; border: none; background: var(--accent); color: var(--accent-fg); font-family: var(--font-label); font-size: 0.9375rem; font-weight: 500; box-shadow: var(--shadow-float); cursor: pointer; transition: padding var(--dur-slow) var(--ease-out), border-radius var(--dur) var(--ease-out), background-color var(--dur-fast) ease-out, bottom var(--dur) var(--ease-out); }
  .split .fab:first-child:not(:last-child) { border-start-end-radius: 6px; border-end-end-radius: 6px; }
  .split .arrow { padding: 0 0.2rem 0 0; border-start-start-radius: 6px; border-end-start-radius: 6px; }
  .fab-label { display: inline-block; max-width: 10rem; margin-left: 0.5rem; overflow: hidden; white-space: nowrap; transition: max-width var(--dur-slow) var(--ease-out), margin var(--dur-slow) var(--ease-out), opacity var(--dur) ease-out; }
  .fab.compact { padding-inline: 0.875rem; }
  .fab.compact .fab-label { max-width: 0; margin-left: 0; opacity: 0; }
  @media (hover: hover) { .fab:hover { background: color-mix(in srgb, var(--accent) 90%, var(--fg)); } }
  .fab:active { border-radius: 1rem; }

  .error, .notice { position: fixed; z-index: 20; left: max(var(--edge), calc((100vw - var(--app-width)) / 2 + var(--edge))); right: max(var(--edge), calc((100vw - var(--app-width)) / 2 + var(--edge))); bottom: 0.875rem; display: flex; align-items: center; gap: 0.75rem; min-height: 3.5rem; padding: 0.375rem 0.5rem 0.375rem 1.25rem; border-radius: 1.125rem; box-shadow: var(--shadow-float); font-size: 1rem; }
  .phone .error, .phone .notice { bottom: calc(3.84rem + 0.5rem + env(safe-area-inset-bottom)); }
  .error { background: var(--alarm); color: var(--alarm-fg); }
  .error span, .notice span { flex: 1; min-width: 0; }
  .error .icon-btn { color: inherit; }
  .notice { background: var(--ink); color: var(--on-ink); }
  .notice span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .notice .btn { flex: none; background: var(--shape-accent); color: #fbf3e5; }
  @media (max-width: 380px) { .mute-status span { max-width: 4rem; } }
</style>
