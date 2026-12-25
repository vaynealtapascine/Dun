import { invoke } from "@tauri-apps/api/core";
import type { IconName } from "../components/Icon.svelte";

/** What Android says about the permissions Dun needs to ring reliably. */
type Key = "notifications" | "exactAlarms" | "batteryUnrestricted" | "dndAccess" | "alarmVolume";

export const CHECKS: { key: Key; setting: string; icon: IconName; title: string; why?: string }[] = [
  { key: "notifications", setting: "notifications", icon: "bellFill", title: "Notifications" },
  { key: "exactAlarms", setting: "exactAlarms", icon: "alarm", title: "Alarms & reminders", why: "So it rings on the minute" },
  { key: "alarmVolume", setting: "sound", icon: "volume", title: "Alarm volume", why: "Timers use it, even on silent" },
  { key: "dndAccess", setting: "dnd", icon: "moonFill", title: "Ring through Do Not Disturb", why: "Allow alarms in your active mode too" },
  { key: "batteryUnrestricted", setting: "battery", icon: "battery", title: "Unrestricted battery", why: "Or Android may stop Dun overnight" },
];

class SetupStore {
  status = $state<Partial<Record<Key, boolean>>>({});
  /** Nothing is called broken before Android has answered. */
  known = $state(false);
  readonly missing = $derived(this.known ? CHECKS.filter((c) => this.status[c.key] !== true) : []);
  readonly fine = $derived(this.known ? CHECKS.filter((c) => this.status[c.key] === true) : []);

  async refresh() {
    try {
      this.status = await invoke<Partial<Record<Key, boolean>>>("setup_status");
      this.known = true;
    } catch {
      this.known = false;
    }
  }

  /** Permissions usually change while the user is away in Android's settings. */
  watch(): () => void {
    void this.refresh();
    const onvisible = () => { if (document.visibilityState === "visible") void this.refresh(); };
    document.addEventListener("visibilitychange", onvisible);
    return () => document.removeEventListener("visibilitychange", onvisible);
  }
}

export const setup = new SetupStore();
