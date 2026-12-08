// Mail cache in the browser (docs/mail.md · "Caché"). Makes Mail feel instant: the first visit
// loads from Hostinger, every later visit (or reload) paints the last known screen right away and
// refreshes it quietly behind.
//
//   - localStorage: folders, mailbox quota ("Mailbox storage", slow to compute on IMAP) + list pages (headers and snippets only, ~15 KB a page), so they
//     survive a reload. Capped to the last 20 pages.
//   - Memory only: open messages (bodies). A message never changes once received, so opening it
//     again is instant — but bodies are not written to the device's disk.
//   - Everything is wiped on sign out and when the mailbox address changes.
const KEY = "pba.mail.v1";
const MAX_LISTS = 20;
const MAX_MESSAGES = 50;

const listKey = (folder, page, q) => `${folder}|${page}|${q ?? ""}`;
const messageKey = (folder, uid) => `${folder}|${uid}`;

let store = null; // { me, folders, quota?, lists: { key: { data, at } } }
const messages = new Map(); // insertion order = LRU

function load() {
  if (store) return store;
  try {
    store = JSON.parse(localStorage.getItem(KEY)) ?? null;
  } catch {
    store = null;
  }
  if (!store || typeof store !== "object") store = { me: "", folders: null, lists: {} };
  return store;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked: the cache just lives in memory */
  }
}

/** Forget everything if the mailbox changed (another address saved in Settings → Email). */
export function setMailboxOwner(me) {
  const s = load();
  if (s.me && me && s.me !== me) clearMailCache();
  load().me = me;
  save();
}

export const cachedOwner = () => load().me;
export const cachedFolders = () => load().folders;
export function cacheFolders(folders) {
  load().folders = folders;
  save();
}

// undefined = never loaded on this device (the meter animates); null = the mailbox has no quota.
export const cachedQuota = () => load().quota;
export function cacheQuota(quota) {
  load().quota = quota;
  save();
}

export const cachedList = (folder, page, q) => load().lists[listKey(folder, page, q)]?.data ?? null;

export function cacheList(folder, page, q, data) {
  const s = load();
  const key = listKey(folder, page, q);
  delete s.lists[key];
  s.lists[key] = { data, at: Date.now() };
  const keys = Object.keys(s.lists);
  if (keys.length > MAX_LISTS) keys.slice(0, keys.length - MAX_LISTS).forEach((k) => delete s.lists[k]);
  save();
}

/** Applies `fn(items)` to every cached page of a folder (optimistic actions, "read" on open). */
export function patchCachedLists(folder, fn) {
  const s = load();
  for (const [key, entry] of Object.entries(s.lists)) {
    if (!key.startsWith(`${folder}|`) || !entry.data) continue;
    const before = entry.data.items.length;
    const items = fn(entry.data.items);
    entry.data = { ...entry.data, items, total: Math.max(0, entry.data.total - (before - items.length)) };
  }
  save();
}

export const cachedMessage = (folder, uid) => messages.get(messageKey(folder, uid)) ?? null;

export function cacheMessage(folder, uid, message) {
  const key = messageKey(folder, uid);
  messages.delete(key);
  messages.set(key, message);
  if (messages.size > MAX_MESSAGES) messages.delete(messages.keys().next().value);
}

export function forgetMessages(folder, uids) {
  uids.forEach((uid) => messages.delete(messageKey(folder, uid)));
}

export function clearMailCache() {
  store = { me: "", folders: null, lists: {} };
  messages.clear();
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
