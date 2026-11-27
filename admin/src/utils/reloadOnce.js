// A lazy page chunk can fail to load without any bug in the page: a new deploy replaced the hashed
// files an open tab still points to, or the dev server re-optimized its dependencies. Reloading once
// fetches the right ones. A second failure inside the window is a real error, so it is not retried.
const RELOAD_KEY = "pba-chunk-reload";
const RELOAD_WINDOW_MS = 15_000;

export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false; // storage blocked: don't risk a reload loop
  }
  window.location.reload();
  return true;
}
