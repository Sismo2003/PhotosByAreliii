// This tab's side of the online / away / offline status (Backend/services/presence.js, docs/presencia.md).
//
// While the admin is open, one EventSource stays connected to /api/admin/presence/stream. The server
// sends "ping" every 25 s and this tab answers with POST /pong { state }:
//   active — the tab is visible and someone used it (mouse, keys, touch, scroll) in the last 5 min
//   idle   — hidden, or untouched for 5 min → the others see "Away"
// A change of state is sent at once, not at the next ping. Events from the server ("snapshot",
// "presence") go to the users store, so Settings → Users updates live.
import { PRESENCE_STREAM_URL, sendPresencePong } from "services/users";
import { useUsersStore } from "slices/users/store";

const IDLE_AFTER_MS = 5 * 60_000;
const CHECK_EVERY_MS = 30_000;
const INPUT_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"];

let source = null;
let connectionId = null;
let lastInput = 0;
let sentState = null;
let checkTimer = null;
let retryTimer = null;

const now = () => performance.now();

function currentState() {
  if (document.visibilityState !== "visible") return "idle";
  return now() - lastInput > IDLE_AFTER_MS ? "idle" : "active";
}

async function pong(force = false) {
  if (!connectionId) return;
  const state = currentState();
  if (!force && state === sentState) return;
  sentState = state;
  try {
    await sendPresencePong(connectionId, state);
  } catch (err) {
    // 410: the server no longer knows this tab (restart, or it was dropped) → reconnect.
    if (err.status === 410) reconnect();
  }
}

const onInput = () => {
  const wasIdle = now() - lastInput > IDLE_AFTER_MS;
  lastInput = now();
  if (wasIdle) pong();
};
const onVisibility = () => {
  if (document.visibilityState === "visible") lastInput = now();
  pong();
};

function parse(event) {
  try {
    return JSON.parse(event.data);
  } catch {
    return null;
  }
}

function open() {
  source = new EventSource(PRESENCE_STREAM_URL, { withCredentials: true });
  source.addEventListener("hello", (e) => {
    connectionId = parse(e)?.connectionId ?? null;
    sentState = "active"; // the server starts every connection as active
    pong();
  });
  source.addEventListener("snapshot", (e) => useUsersStore.getState()._setPresence(parse(e) ?? []));
  source.addEventListener("presence", (e) => {
    const p = parse(e);
    if (p) useUsersStore.getState()._setPresence([p]);
  });
  source.addEventListener("ping", () => pong(true));
  source.onerror = () => {
    // EventSource retries by itself while the stream is reconnectable; a refused one (401/403)
    // ends CLOSED — try again later, quietly (a real sign-out is handled by utils/axios).
    connectionId = null;
    if (source?.readyState === EventSource.CLOSED) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(reconnect, 30_000);
    }
  };
}

function reconnect() {
  source?.close();
  connectionId = null;
  if (checkTimer) open();
}

/** Start once, when an admin is signed in. Returns the stop function. */
export function startPresence() {
  if (checkTimer || typeof EventSource === "undefined") return stopPresence;
  lastInput = now();
  INPUT_EVENTS.forEach((type) => window.addEventListener(type, onInput, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", onVisibility);
  checkTimer = setInterval(() => pong(), CHECK_EVERY_MS);
  open();
  return stopPresence;
}

export function stopPresence() {
  INPUT_EVENTS.forEach((type) => window.removeEventListener(type, onInput, { capture: true }));
  document.removeEventListener("visibilitychange", onVisibility);
  clearInterval(checkTimer);
  clearTimeout(retryTimer);
  checkTimer = null;
  source?.close();
  source = null;
  connectionId = null;
  sentState = null;
}
