import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { api, errorText } from "../api/commands";
import { timerLabel } from "../duration";
import { isDesktop } from "../platform";
import type { ItemView, LocalSettings, Preset, Snapshot } from "../api/types";

/** Stand-in so shared views that read device settings still render on Android. */
const PHONE_LOCAL: LocalSettings = {
  chime: { kind: "bundled", id: "bell" },
  volume: 1,
  hotkey: "",
  autostart: false,
  idleThresholdS: 300,
  theme: "system",
  customSounds: [],
};

/**
 * App-wide reactive state: the latest snapshot from Rust (pushed on every
 * change), device-local settings, and a ticking "now" aligned to the core's
 * clock so countdowns agree with when things actually ring.
 */
class AppStore {
  snapshot = $state<Snapshot | null>(null);
  local = $state<LocalSettings | null>(null);
  error = $state<string | null>(null);
  /** A short confirmation ("Added “Tea”"), cleared after a few seconds. */
  notice = $state<string | null>(null);
  noticeUndo = $state<(() => Promise<void>) | null>(null);
  now = $state(Date.now());
  #noticeTimer: ReturnType<typeof setTimeout> | undefined;

  /** Offering an undo keeps the message up long enough to reach for it. */
  notify(message: string, undo: (() => Promise<void>) | null = null) {
    this.noticeUndo = undo;
    this.notice = message;
    clearTimeout(this.#noticeTimer);
    this.#noticeTimer = setTimeout(() => {
      this.notice = null;
      this.noticeUndo = null;
    }, undo ? 8000 : 2500);
  }

  readonly presets = $derived([...(this.snapshot?.presets ?? [])].filter((p) => !p.deleted).sort((a, b) => a.order - b.order));
  #starting = new Set<string>();

  async startPreset(preset: Preset) {
    // A double tap is one timer.
    if (this.#starting.has(preset.id)) return;
    this.#starting.add(preset.id);
    await this.run(() => api.startPreset(preset.id));
    this.#starting.delete(preset.id);
  }

  /** Marks the ringing (or snoozed) timer done, with a way back. */
  async doneTimer(item: ItemView) {
    const occurrence = item.status.kind === "due" ? item.status.occurrence : null;
    await this.run(async () => {
      await api.done(item.id, occurrence);
      const [last] = await api.history(item.id, null, 1);
      const undo = last?.kind === "done" ? () => api.undo(last.id).then(() => this.#clearNotice()) : null;
      this.notify(`${timerLabel(item)} done`, undo);
    });
  }

  #clearNotice() {
    clearTimeout(this.#noticeTimer);
    this.notice = null;
    this.noticeUndo = null;
  }

  async archive(item: ItemView): Promise<boolean> {
    try {
      await api.deleteItem(item.id);
      // A one-off is simply gone; anything else waits in the archive.
      this.notify(item.transient ? `${timerLabel(item)} cancelled` : `Archived “${item.title}”`, async () => {
        await api.deleteItem(item.id, false);
        this.#clearNotice();
      });
      return true;
    } catch (e) {
      this.error = errorText(e);
      return false;
    }
  }

  /** Core clock minus browser clock, from the last snapshot. */
  #offset = 0;
  #unlisten: UnlistenFn[] = [];
  #tick: ReturnType<typeof setInterval> | undefined;

  setSnapshot(snap: Snapshot) {
    this.#offset = snap.now - Date.now();
    this.snapshot = snap;
    this.now = snap.now;
  }

  async start() {
    try {
      this.setSnapshot(await api.snapshot());
      // Device settings are the desktop's (tray, hotkey, autostart); the phone
      // keeps its own handful in Android settings and its sync status.
      this.local = isDesktop ? await api.localSettings() : PHONE_LOCAL;
    } catch (e) {
      this.error = errorText(e);
    }
    this.#unlisten.push(await listen<Snapshot>("state-changed", (e) => this.setSnapshot(e.payload)));
    this.#unlisten.push(await listen<LocalSettings>("local-settings-changed", (e) => (this.local = e.payload)));
    this.#tick = setInterval(() => (this.now = Date.now() + this.#offset), 1000);
  }

  stop() {
    this.#unlisten.forEach((f) => f());
    this.#unlisten = [];
    clearInterval(this.#tick);
  }

  /** Runs a command, surfacing its error in the UI instead of throwing. */
  async run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    try {
      this.error = null;
      return await fn();
    } catch (e) {
      this.error = errorText(e);
      return undefined;
    }
  }

  tag(id: string | null) {
    return id ? this.snapshot?.tags.find((t) => t.id === id) : undefined;
  }
}

export const app = new AppStore();
