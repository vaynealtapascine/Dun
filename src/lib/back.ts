/**
 * One stack of everything Back can close: sheets, menus, full screen, settings
 * pages. Whatever opened last closes first; with nothing open, the app steps
 * into the background.
 *
 * Kept here rather than in the browser's history, which changes a moment after
 * it's asked to: a sheet closing as another opens would close the wrong one.
 */
type Entry = { close: () => void };
const stack: Entry[] = [];

/** Something opened. Returns a function to call once it has closed, however that happened. */
export function onBack(close: () => void): () => void {
  const entry = { close };
  stack.push(entry);
  return () => {
    const at = stack.indexOf(entry);
    if (at >= 0) stack.splice(at, 1);
  };
}

/** Closes whatever opened last. False when there was nothing to close. */
export function goBack(): boolean {
  const top = stack.at(-1);
  top?.close();
  return top !== undefined;
}
