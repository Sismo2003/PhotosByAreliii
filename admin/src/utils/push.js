// This browser's side of the notifications (docs/notificaciones.md).
//
// Status of this device:
//   unsupported — the browser can't receive them
//   install     — iPhone / iPad in a Safari tab: only the Home Screen app can
//   default     — never asked (or the browser message was closed without answering)
//   denied      — blocked in the browser: only the person can undo it, in its settings
//   off         — allowed, but turned off here (Settings → Notifications)
//   on          — allowed and registered
//   service     — allowed, but the browser's own delivery service refused (Brave ships it off)
//   error       — allowed, but registering failed (offline, server down)
import { DateTime } from "luxon";

import { getPushKey, removePushSubscription, savePushSubscription, sendPushTest } from "services/push";

const SCOPE = import.meta.env.BASE_URL; // "/admin/"
const OFF_KEY = "pba.push.off";
const LATER_KEY = "pba.push.later";

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
};

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isSupported = () => window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** What the browser allows, without registering anything. */
export function permissionStatus() {
  if (isIOS() && !isInstalled()) return "install";
  if (!isSupported()) return "unsupported";
  return Notification.permission; // default · denied · granted
}

const toBytes = (base64url) => {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
};
const sameBytes = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration(SCOPE);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Registers this browser (or renews it) with the push service and with the studio's server. */
async function subscribe() {
  await navigator.serviceWorker.register(`${SCOPE}sw.js`, { scope: SCOPE });
  const registration = await navigator.serviceWorker.ready;
  const { data } = await getPushKey();
  const key = toBytes(data.data.publicKey);
  let subscription = await registration.pushManager.getSubscription();
  // Made with an older server key: it would never receive anything again.
  const used = subscription?.options?.applicationServerKey;
  if (used && !sameBytes(new Uint8Array(used), key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await savePushSubscription(subscription.toJSON());
}

async function register() {
  const permission = permissionStatus();
  if (permission !== "granted") return permission;
  if (read(OFF_KEY)) return "off";
  try {
    await subscribe();
    return "on";
  } catch (error) {
    console.error("[push] couldn't register this device", error);
    // pushManager.subscribe() says "AbortError: Registration failed - push service error".
    return error?.name === "AbortError" ? "service" : "error";
  }
}

let registering = null;

/** The device's status, registering it on the way when it is allowed and not turned off. */
export function syncPush() {
  // Accepting the browser's question also fires "focus": both share one registration.
  registering ??= register().finally(() => (registering = null));
  return registering;
}

/** Must be called straight from a tap: browsers only show their question after one. */
export async function enablePush() {
  write(OFF_KEY, null);
  if (permissionStatus() === "default") await Notification.requestPermission();
  return syncPush();
}

/** Stops this device: on sign out (it registers again on the next sign in) or from Settings. */
export async function detachPush() {
  if (!isSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await removePushSubscription(subscription.endpoint).catch(() => {});
  await subscription.unsubscribe();
}

export async function disablePush() {
  write(OFF_KEY, "1");
  await detachPush();
  return permissionStatus() === "granted" ? "off" : permissionStatus();
}

export async function testPush() {
  const subscription = await currentSubscription();
  if (!subscription) throw new Error("Notifications aren’t on for this device");
  await sendPushTest(subscription.endpoint);
}

/** "Not now": the question waits `days` before showing again on this device. */
export const askLater = (days) => write(LATER_KEY, DateTime.utc().plus({ days }).toISO());

export function isAskingPaused() {
  const until = read(LATER_KEY);
  return Boolean(read(OFF_KEY)) || (Boolean(until) && DateTime.fromISO(until) > DateTime.utc());
}
