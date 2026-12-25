import { invoke } from "@tauri-apps/api/core";
import type {
  ChimeOption,
  ImportReport,
  ChimeRef,
  CountdownDraft,
  HistoryRow,
  ItemDraft,
  LocalSettings,
  Ms,
  PresetDraft,
  Settings,
  PairingView,
  Snapshot,
  SyncStatus,
} from "./types";

export type TimerAction = "start" | "pause" | "resume" | "reset" | "addMinute";

export const api = {
  snapshot: () => invoke<Snapshot>("get_snapshot"),

  createItem: (draft: ItemDraft) => invoke<string>("create_item", { draft }),
  previewSchedule: (draft: ItemDraft) => invoke<Ms[]>("preview_schedule", { draft }),
  updateItem: (id: string, draft: ItemDraft) => invoke<void>("update_item", { id, draft }),
  deleteItem: (id: string, deleted = true) => invoke<void>("delete_item", { id, deleted }),

  done: (id: string, occurrence?: Ms | null) => invoke<void>("mark_done", { id, occurrence: occurrence ?? null }),
  snooze: (id: string, minutes: number, occurrence?: Ms | null) =>
    invoke<void>("snooze", { id, minutes, occurrence: occurrence ?? null }),
  snoozeAll: (ids: string[], minutes: number) => invoke<void>("snooze_all", { ids, minutes }),
  undo: (historyId: string) => invoke<void>("undo", { historyId }),
  history: (itemId?: string | null, before?: Ms | null, limit = 100) =>
    invoke<HistoryRow[]>("get_history", { itemId: itemId ?? null, before: before ?? null, limit }),

  timer: (id: string, action: TimerAction) => invoke<void>("timer_action", { id, action }),

  /** Desktop: the window takes the monitor. Android: no system bars, and the screen stays on. */
  /** Android: steps into the background, as Back does with nothing left to close. */
  leaveApp: () => invoke<void>("leave_app"),
  setFullScreen: (on: boolean) => invoke<void>("set_full_screen", { on }),

  /** Android only: hands a PNG to the system's share sheet. */
  sharePicture: (png: string) => invoke<void>("share_picture", { png }),

  savePreset: (id: string | null, draft: PresetDraft) => invoke<string>("save_preset", { id, draft }),
  deletePreset: (id: string) => invoke<void>("delete_preset", { id }),
  startPreset: (id: string) => invoke<string>("start_preset", { id }),

  saveTag: (id: string | null, name: string, color: string, order: number) =>
    invoke<string>("save_tag", { id, name, color, order }),
  deleteTag: (id: string) => invoke<void>("delete_tag", { id }),

  saveCountdown: (id: string | null, draft: CountdownDraft) => invoke<string>("save_countdown", { id, draft }),
  deleteCountdown: (id: string) => invoke<void>("delete_countdown", { id }),

  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => invoke<void>("set_setting", { key, value }),
  muteFor: (minutes: number) => invoke<void>("mute", { minutes, untilTomorrow: false }),
  muteUntilTomorrow: () => invoke<void>("mute", { minutes: null, untilTomorrow: true }),
  unmute: () => invoke<void>("mute", { minutes: null, untilTomorrow: false }),

  localSettings: () => invoke<LocalSettings>("get_local_settings"),
  setLocalSettings: (settings: LocalSettings) => invoke<void>("set_local_settings", { settings }),

  chimes: () => invoke<ChimeOption[]>("list_chimes"),
  playChime: (chime: ChimeRef | null) => invoke<void>("play_chime", { chime }),

  hotkeyStatus: () => invoke<string | null>("hotkey_status"),
  quickaddHide: () => invoke<void>("quickadd_hide"),
  quickaddFit: (height: number) => invoke<void>("quickadd_fit", { height }),
  quickaddOpenForm: (draft: Partial<ItemDraft>) => invoke<void>("quickadd_open_form", { draft }),

  backupExport: () => invoke<string | null>("backup_export"),
  backupImport: (mode: "merge" | "replace") => invoke<ImportReport | null>("backup_import", { mode }),
  importSound: () => invoke<ChimeRef | null>("import_sound"),

  syncStatus: () => invoke<SyncStatus>("sync_status"),
  syncSetEnabled: (enabled: boolean, skipFirewall = false) =>
    invoke<void>("sync_set_enabled", { enabled, skipFirewall }),
  pairingOpen: () => invoke<PairingView>("pairing_open"),
  pairingClose: () => invoke<void>("pairing_close"),
  /** Pairs with another PC from its invite; resolves to that PC's name. */
  pairingJoin: (invite: string) => invoke<string>("pairing_join", { invite }),
  forgetPeer: (deviceId: string) => invoke<void>("forget_peer", { deviceId }),
};

/** Tauri rejects with the Rust error string; normalise for display. */
export function errorText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return String(e);
}
