/** Which shell the UI is running in. */
export const isPreview =
  "__DUN_PREVIEW__" in window || (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window));

/** The Android app. A phone-sized preview pretends to be it with `?phone`. */
export const isPhone =
  navigator.userAgent.includes("Android") && (!isPreview || (import.meta.env.DEV && new URLSearchParams(location.search).has("phone")));

/** Phone chrome (tabs along the bottom), in the app or an Android-like preview. */
export const phoneLayout = navigator.userAgent.includes("Android");

/** The Windows app: everything the phone doesn't have (tray, hotkey, backups). */
export const isDesktop = !isPhone;
