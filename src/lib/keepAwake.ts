import { api } from "./api/commands";
import { isPreview } from "./platform";

/**
 * Hands the screen to one timer: no system bars or window frame, and it stays
 * on. Returns a function that puts everything back.
 */
export function fillScreen(): () => void {
  let over = false;
  let lock: WakeLockSentinel | null = null;

  async function hold() {
    try {
      const next = await navigator.wakeLock.request("screen");
      if (over) void next.release();
      else lock = next;
    } catch {
      // Unsupported or refused; Android holds the screen on natively as well.
    }
  }
  // The lock is dropped whenever the window is hidden.
  const onvisibility = () => {
    if (document.visibilityState === "visible") void hold();
  };

  void hold();
  document.addEventListener("visibilitychange", onvisibility);
  if (!isPreview) api.setFullScreen(true).catch(() => {});

  return () => {
    over = true;
    document.removeEventListener("visibilitychange", onvisibility);
    void lock?.release().catch(() => {});
    if (!isPreview) api.setFullScreen(false).catch(() => {});
  };
}
