// Watches the Inbox for new mail and sends the notification (docs/notificaciones.md).
//
//   - Its own IMAP connection with INBOX open read-only (mailbox.js keeps the one the admin uses).
//     While idle, Hostinger announces new mail right away (IMAP IDLE); a check every minute covers
//     a missed announcement.
//   - Remembers the last message seen in mail-watch.json (next to settings.json), so a restart
//     neither repeats a notification nor skips mail that arrived meanwhile. The first time, or
//     with another mailbox, it only takes note of where the Inbox is.
//   - Silent for mail already read elsewhere and for mail sent by the studio itself (its own
//     "New request" email would notify twice).
import path from 'node:path';
import { ImapFlow } from 'imapflow';
import { readJson, writeJsonAtomic } from '../../utils/json-file.js';
import { notifyNewMail } from '../push/notifications.js';
import { connectionOptions, forgetUnread, mailboxAddress } from './mailbox.js';
import { CONFIG_PATH, getSettings, onSettingsChange } from './settings.js';

const STATE_PATH = path.join(path.dirname(CONFIG_PATH), 'mail-watch.json');
const CHECK_MS = 60_000;
const LISTEN_AFTER_MS = 1_000; // idle again right after a command (ImapFlow waits 15 s by default)
const GATHER_MS = 1_500; // mail arriving together is announced together
// A wrong password must not hammer Hostinger: wait longer after each failure.
const RETRY_MS = [5_000, 30_000, 2 * 60_000, 5 * 60_000];

let client = null;
let retry = null;
let failures = 0;
let generation = 0; // a connection started before the latest restart is thrown away
let connectedWith = null;
let checking = false;
let again = false;
let gather = null;

const signature = () => JSON.stringify(connectionOptions());

function reconnectLater() {
  clearTimeout(retry);
  retry = setTimeout(connect, RETRY_MS[Math.min(failures, RETRY_MS.length - 1)]);
  retry.unref?.();
  failures += 1;
}

async function connect() {
  clearTimeout(retry);
  const mine = ++generation;
  const options = connectionOptions();
  connectedWith = signature();
  if (!options) return; // mailbox not connected: saving Settings → Email starts it

  const next = new ImapFlow({
    ...options,
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 5 * 60_000,
    autoIdleDelay: LISTEN_AFTER_MS,
  });
  next.on('error', () => {}); // a dropped socket also emits 'close'
  next.on('close', () => {
    if (client !== next) return;
    client = null;
    reconnectLater();
  });
  next.on('exists', () => {
    gather ??= setTimeout(() => {
      gather = null;
      check();
    }, GATHER_MS);
  });
  try {
    await next.connect();
    await next.mailboxOpen('INBOX', { readOnly: true });
  } catch (error) {
    next.close();
    if (mine !== generation) return;
    if (failures === 0) console.error(`[mail-watch] can't reach the mailbox: ${error.responseText || error.message}`);
    return reconnectLater();
  }
  if (mine !== generation) return next.close();
  client = next;
  failures = 0;
  check();
}

async function checkOnce(c) {
  await c.noop(); // brings the message count up to date
  const { exists, uidValidity, uidNext } = c.mailbox;
  const { host, auth } = connectionOptions() ?? {};
  const account = `${host}|${auth?.user}`;
  const state = await readJson(STATE_PATH).catch(() => null);

  if (!state || state.account !== account || state.uidValidity !== String(uidValidity)) {
    const newest = exists ? (await c.fetchOne('*', { uid: true })).uid : uidNext - 1;
    await writeJsonAtomic(STATE_PATH, { account, uidValidity: String(uidValidity), lastUid: newest });
    return;
  }
  if (!exists) return;

  let lastUid = state.lastUid;
  const arrived = [];
  // "N:*" always includes the newest message, even when its UID is below N: filter it out.
  for await (const m of c.fetch(`${state.lastUid + 1}:*`, { uid: true, flags: true, envelope: true }, { uid: true })) {
    if (m.uid <= state.lastUid) continue;
    lastUid = Math.max(lastUid, m.uid);
    const from = m.envelope?.from?.[0];
    arrived.push({
      uid: m.uid,
      seen: m.flags?.has('\\Seen') ?? false,
      from: from ? { name: from.name || '', address: (from.address || '').toLowerCase() } : null,
      subject: m.envelope?.subject || '',
    });
  }
  if (lastUid === state.lastUid) return;
  // Saved first: if sending fails, one missed notification is better than the same one every minute.
  await writeJsonAtomic(STATE_PATH, { ...state, lastUid });
  forgetUnread();

  const own = new Set([mailboxAddress(), getSettings()?.email.from.address?.toLowerCase()].filter(Boolean));
  const worth = arrived.filter((m) => !m.seen && !own.has(m.from?.address)).sort((a, b) => a.uid - b.uid);
  if (worth.length) await notifyNewMail(worth);
}

/** One check at a time; an announcement during a check runs one more afterwards. */
async function check() {
  if (!client?.usable) return;
  if (checking) {
    again = true;
    return;
  }
  checking = true;
  try {
    do {
      again = false;
      if (client?.usable) await checkOnce(client);
    } while (again);
  } catch (error) {
    console.error(`[mail-watch] check failed: ${error.responseText || error.message}`);
  } finally {
    checking = false;
  }
}

let started = false;

/** Call once, after the settings are loaded. */
export function startMailWatcher() {
  if (started) return;
  started = true;
  onSettingsChange(() => {
    if (signature() === connectedWith) return; // e.g. an email template switched off
    const old = client;
    client = null;
    old?.logout().catch(() => {});
    failures = 0;
    connect();
  });
  setInterval(check, CHECK_MS).unref?.();
  connect();
}
