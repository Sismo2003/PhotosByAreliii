// Keeps a screen up to date on its own: calls `refresh` every `ms` while the tab is visible, and
// right away when Areli comes back to it (tab switch, window focus, phone unlocked, back online) —
// browsers pause or slow timers in hidden tabs, so waiting for the next tick would look frozen.
// A push notification ("pba:push", components/push/PushPrompt.jsx) refreshes at once.
import { useEffect, useRef } from "react";

const MIN_GAP_MS = 2000; // coming back fires "visibilitychange" and "focus" together: refresh once

export function useAutoRefresh(refresh, ms) {
  const latest = useRef(refresh);
  latest.current = refresh;

  useEffect(() => {
    let last = 0;
    const run = () => {
      if (document.visibilityState !== "visible" || performance.now() - last < MIN_GAP_MS) return;
      last = performance.now();
      latest.current();
    };
    const now = () => latest.current();
    const id = setInterval(run, ms);
    window.addEventListener("pba:push", now);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    return () => {
      clearInterval(id);
      window.removeEventListener("pba:push", now);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    };
  }, [ms]);
}
