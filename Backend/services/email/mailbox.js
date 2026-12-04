// Admin · Mail (docs/mail.md): Areli's Hostinger mailbox read LIVE over IMAP. Nothing is
// downloaded to the server's disk or the database — every list, message and attachment is asked
// to Hostinger when the admin opens it, so the mailbox uses only Hostinger's quota.
//
//   - One shared IMAP connection (ImapFlow), opened on first use and rebuilt when it drops or
//     Areli saves Settings → Email. Mailbox locks keep two requests from mixing folders.
//   - Folders are Gmail's: Inbox, Starred (flagged in Inbox), Sent, Drafts, Spam, Trash, Archive,
//     found by the server's special-use flags (Hostinger runs Dovecot) or by name.
//   - Development: a GreenMail container stands in for Hostinger (database/docker-compose.yml).
import { ImapFlow } from 'imapflow';
import { htmlToText } from 'html-to-text';
import iconv from 'iconv-lite';
import libqp from 'libqp';
import { simpleParser } from 'mailparser';
import { HttpError } from '../../utils/http.js';
import { decryptSecret, getSettings, onSettingsChange, smtpPassword } from './settings.js';
import { USES_MAILPIT } from './transport.js';

export const PAGE_SIZE = 50;
const SNIPPET_BYTES = 600;
const SNIPPET_CHARS = 160;
const FOLDERS_TTL_MS = 5 * 60_000;

// Gmail's left column, in Gmail's order. `use` is the IMAP special-use flag.
export const SPECIAL = [
  { id: 'inbox', name: 'Inbox', use: '\\Inbox' },
  { id: 'starred', name: 'Starred', virtual: true },
  { id: 'sent', name: 'Sent', use: '\\Sent' },
  { id: 'drafts', name: 'Drafts', use: '\\Drafts' },
  { id: 'spam', name: 'Spam', use: '\\Junk' },
  { id: 'trash', name: 'Trash', use: '\\Trash' },
  { id: 'archive', name: 'Archive', use: '\\Archive' },
];
const SPECIAL_BY_ID = new Map(SPECIAL.map((f) => [f.id, f]));
// Created on first use when the server doesn't have them (Archive is the usual one missing).
const CREATE_NAMES = { archive: 'Archive', trash: 'Trash', spam: 'Junk', sent: 'Sent', drafts: 'Drafts' };

// ─── Connection ────────────────────────────────────────────────────────

const DEV_MAILBOX = {
  host: process.env.DEV_IMAP_HOST || 'localhost',
  port: Number(process.env.DEV_IMAP_PORT || 3143),
  user: process.env.DEV_IMAP_USER || 'areli@photosbyareliii.test',
};

/** IMAP options from Settings → Email (same login as SMTP unless set apart), or null. */
export function connectionOptions() {
  if (USES_MAILPIT) {
    return { host: DEV_MAILBOX.host, port: DEV_MAILBOX.port, secure: false, doSTARTTLS: false, auth: { user: DEV_MAILBOX.user, pass: 'dev' } };
  }
  const email = getSettings()?.email;
  const imap = email?.imap;
  if (!imap?.enabled) return null;
  // Same password as SMTP → same mailbox as SMTP (the address clients reply to).
  const user = imap.useSmtpPassword ? email.smtp.user : imap.user || email.smtp.user;
  const pass = imap.useSmtpPassword ? smtpPassword() : decryptSecret(imap.passwordEnc);
  if (!imap.host || !user || !pass) return null;
  return {
    host: imap.host,
    port: imap.port,
    secure: imap.security === 'ssl',
    doSTARTTLS: imap.security === 'starttls' ? true : imap.security === 'none' ? false : undefined,
    auth: { user, pass },
    tls: { minVersion: 'TLSv1.2' },
  };
}

/** The mailbox address, for "to me" and the From of replies. */
export function mailboxAddress() {
  if (USES_MAILPIT) return DEV_MAILBOX.user;
  const email = getSettings()?.email;
  const user = email?.imap.useSmtpPassword ? email.smtp.user : email?.imap.user || email?.smtp.user;
  return (user || email?.from.address || '').toLowerCase();
}

export const notSetUp = () => new HttpError(409, 'Connect your mailbox in Settings → Email to see your mail here.', { code: 'MAIL_NOT_SET_UP' });

let client = null;
let connecting = null;
let folderCache = null; // { at, list }

onSettingsChange(() => {
  folderCache = null;
  const old = client;
  client = null;
  old?.logout().catch(() => {});
});

function explainImapError(error) {
  if (error?.authenticationFailed || /AUTHENTICATIONFAILED|Invalid credentials/i.test(String(error?.responseText ?? error?.message))) {
    return new HttpError(502, 'Hostinger didn’t accept the email or password. Check them in Settings → Email.', { code: 'MAIL_AUTH' });
  }
  if (['ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET', 'EHOSTUNREACH'].includes(error?.code)) {
    return new HttpError(502, 'Couldn’t reach your mailbox. Try again in a moment.', { code: 'MAIL_UNREACHABLE' });
  }
  return null;
}

async function connect() {
  const options = connectionOptions();
  if (!options) throw notSetUp();
  const next = new ImapFlow({ ...options, logger: false, connectionTimeout: 15_000, greetingTimeout: 10_000, socketTimeout: 5 * 60_000 });
  next.on('error', () => {}); // a dropped socket also emits 'close', handled below
  next.on('close', () => {
    if (client === next) client = null;
  });
  try {
    await next.connect();
  } catch (error) {
    throw explainImapError(error) ?? error;
  }
  return next;
}

async function getClient() {
  if (client?.usable) return client;
  if (!connecting) {
    connecting = connect()
      .then((c) => {
        client = c;
        return c;
      })
      .finally(() => {
        connecting = null;
      });
  }
  return connecting;
}

/** Runs fn(client) with `path` open (read-write). Retries once on a fresh connection if it dropped. */
async function inMailbox(path, fn, attempt = 1) {
  const c = await getClient();
  let lock;
  try {
    lock = await c.getMailboxLock(path);
  } catch (error) {
    if (!c.usable && attempt === 1) return inMailbox(path, fn, 2);
    if (/NONEXISTENT|doesn't exist|not exist/i.test(String(error?.responseText ?? error?.message))) {
      folderCache = null;
      throw new HttpError(404, 'That folder doesn’t exist anymore.');
    }
    throw explainImapError(error) ?? error;
  }
  try {
    return await fn(c);
  } catch (error) {
    throw explainImapError(error) ?? error;
  } finally {
    lock.release();
  }
}

// ─── Folders ───────────────────────────────────────────────────────────

async function serverFolders(fresh = false) {
  if (!fresh && folderCache && Date.now() - folderCache.at < FOLDERS_TTL_MS) return folderCache.list;
  const c = await getClient();
  const list = await c.list({ statusQuery: { unseen: true, messages: true } }).catch((error) => {
    throw explainImapError(error) ?? error;
  });
  folderCache = { at: Date.now(), list };
  return list;
}

/** IMAP path of a folder id ("inbox", "trash"… or a custom folder's path). */
async function pathOf(id, { create = false } = {}) {
  const special = SPECIAL_BY_ID.get(id);
  if (id === 'starred') return 'INBOX';
  const list = await serverFolders();
  if (!special) {
    if (list.some((f) => f.path === id && !f.flags.has('\\Noselect'))) return id;
    throw new HttpError(404, 'That folder doesn’t exist anymore.');
  }
  if (id === 'inbox') return 'INBOX';
  const found = list.find((f) => f.specialUse === special.use);
  if (found) return found.path;
  if (!create) return null;
  const c = await getClient();
  const created = await c.mailboxCreate(CREATE_NAMES[id]);
  folderCache = null;
  return created.path;
}

/** Gmail's left column: special folders that exist + Starred, then Areli's own folders. */
export async function listFolders() {
  const list = await serverFolders(true);
  const inbox = list.find((f) => f.specialUse === '\\Inbox' || f.path.toUpperCase() === 'INBOX');
  const folders = [];
  for (const s of SPECIAL) {
    const f = s.id === 'inbox' ? inbox : s.virtual ? null : list.find((x) => x.specialUse === s.use);
    if (!f && !s.virtual && s.id !== 'archive' && s.id !== 'inbox') continue;
    folders.push({
      id: s.id,
      name: s.name,
      unread: f?.status?.unseen ?? 0,
      total: f?.status?.messages ?? 0,
    });
  }
  const used = new Set(folders.map((f) => f.id));
  const special = new Set(list.filter((f) => f.specialUse).map((f) => f.path));
  for (const f of list) {
    if (special.has(f.path) || f.path.toUpperCase() === 'INBOX' || f.flags.has('\\Noselect') || used.has(f.path)) continue;
    folders.push({ id: f.path, name: f.path.split(f.delimiter || '/').join(' / '), unread: f.status?.unseen ?? 0, total: f.status?.messages ?? 0, custom: true });
  }
  return folders;
}

/**
 * How full the mailbox is (IMAP QUOTA, RFC 2087 — Hostinger: 5 GB and 100,000 messages), for the
 * meter under the folders, like Gmail's. → { usedBytes, limitBytes, messages, messagesLimit } or null
 * when the server doesn't say. Never fails the caller.
 */
export async function mailboxQuota() {
  try {
    const c = await getClient();
    const q = await c.getQuota('INBOX');
    if (!q?.storage?.limit) return null;
    return { usedBytes: q.storage.usage ?? 0, limitBytes: q.storage.limit, messages: q.message?.usage ?? null, messagesLimit: q.message?.limit ?? null };
  } catch {
    return null;
  }
}

/** Unread in Inbox — the sidebar badge. Null when the mailbox isn't set up or can't be reached. */
let unreadCache = null; // { at, value }
export async function inboxUnread() {
  if (unreadCache && Date.now() - unreadCache.at < 30_000) return unreadCache.value;
  try {
    const c = await getClient();
    const { unseen } = await c.status('INBOX', { unseen: true });
    unreadCache = { at: Date.now(), value: unseen ?? 0 };
  } catch {
    unreadCache = { at: Date.now(), value: null };
  }
  return unreadCache.value;
}
export const forgetUnread = () => {
  unreadCache = null;
};

// ─── Message list ──────────────────────────────────────────────────────

const address = (a) => (a ? { name: a.name || '', address: (a.address || '').toLowerCase() } : null);

function walk(node, fn) {
  if (!node) return;
  fn(node);
  node.childNodes?.forEach((child) => walk(child, fn));
}

/** The part to build the snippet from (text/plain first, then text/html) and whether there are attachments. */
function inspect(structure) {
  let plain = null;
  let html = null;
  let attachments = false;
  walk(structure, (n) => {
    const isAttachment = n.disposition === 'attachment' || (n.dispositionParameters?.filename && n.disposition !== 'inline');
    if (isAttachment) attachments = true;
    else if (n.type === 'text/plain' && !plain) plain = n;
    else if (n.type === 'text/html' && !html) html = n;
  });
  const part = plain ?? html;
  return { part: part ? { key: part.part || '1', type: part.type, encoding: part.encoding, charset: part.parameters?.charset } : null, attachments };
}

// Plain sentences, like Gmail's snippet: no URLs, images or SHOUTED headings.
const SNIPPET_SELECTORS = [
  { selector: 'a', options: { ignoreHref: true } },
  { selector: 'img', format: 'skip' },
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((selector) => ({ selector, options: { uppercase: false } })),
  { selector: 'table', format: 'block' },
];

function decodePart(buffer, part) {
  let bytes = buffer;
  const encoding = String(part.encoding || '').toLowerCase();
  if (encoding === 'base64') {
    const text = buffer.toString('ascii').replace(/[^A-Za-z0-9+/=]/g, '');
    bytes = Buffer.from(text.slice(0, text.length - (text.length % 4)), 'base64');
  } else if (encoding === 'quoted-printable') {
    bytes = libqp.decode(buffer.toString('binary').replace(/=[0-9A-F]?$/i, ''));
  }
  const charset = part.charset && iconv.encodingExists(part.charset) ? part.charset : 'utf-8';
  let text = iconv.decode(bytes, charset);
  if (part.type === 'text/html') text = htmlToText(text, { wordwrap: false, selectors: SNIPPET_SELECTORS });
  return text
    .replace(/^>.*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SNIPPET_CHARS);
}

/**
 * One page of a folder, newest first, the way Gmail lists it.
 * @returns { total, page, pageSize, items: [{ uid, from, to, subject, date, seen, flagged, answered, attachments, snippet }] }
 */
export async function listMessages({ folder = 'inbox', page = 1, q }) {
  const path = await pathOf(folder);
  if (!path) return { total: 0, page: 1, pageSize: PAGE_SIZE, items: [] };
  return inMailbox(path, async (c) => {
    const query = {};
    if (folder === 'starred') query.flagged = true;
    if (q) query.text = q;
    const searching = Object.keys(query).length > 0;

    let range;
    let total;
    if (searching) {
      const uids = ((await c.search(query, { uid: true })) || []).sort((a, b) => b - a);
      total = uids.length;
      range = uids.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    } else {
      // The connection stays open, so the count can lag until the server is asked: NOOP brings
      // in mail that arrived since the last command. Sequence numbers grow with arrival: the
      // newest are at the end.
      await c.noop();
      total = c.mailbox.exists;
      const hi = total - (page - 1) * PAGE_SIZE;
      const lo = Math.max(1, hi - PAGE_SIZE + 1);
      range = hi >= 1 ? `${lo}:${hi}` : null;
    }
    if (!range || range.length === 0) return { total, page, pageSize: PAGE_SIZE, items: [] };

    const rows = [];
    for await (const m of c.fetch(range, { uid: true, flags: true, envelope: true, bodyStructure: true, internalDate: true }, { uid: searching })) {
      const { part, attachments } = inspect(m.bodyStructure);
      rows.push({
        uid: m.uid,
        from: address(m.envelope?.from?.[0]),
        to: (m.envelope?.to ?? []).map(address),
        subject: m.envelope?.subject || '',
        date: (m.envelope?.date ?? m.internalDate)?.toISOString?.() ?? null,
        seen: m.flags?.has('\\Seen') ?? false,
        flagged: m.flags?.has('\\Flagged') ?? false,
        answered: m.flags?.has('\\Answered') ?? false,
        attachments,
        snippet: '',
        part,
      });
    }

    // Snippets: the first bytes of each message's text, grouped by part number (one FETCH per group).
    const groups = new Map();
    for (const r of rows) {
      if (!r.part) continue;
      if (!groups.has(r.part.key)) groups.set(r.part.key, []);
      groups.get(r.part.key).push(r);
    }
    for (const [key, list] of groups) {
      const byUid = new Map(list.map((r) => [r.uid, r]));
      const uids = list.map((r) => r.uid);
      for await (const m of c.fetch(uids, { uid: true, bodyParts: [{ key, start: 0, maxLength: SNIPPET_BYTES }] }, { uid: true })) {
        const r = byUid.get(m.uid);
        const buffer = m.bodyParts?.get(key) ?? [...(m.bodyParts?.values() ?? [])][0];
        if (r && buffer) {
          try {
            r.snippet = decodePart(buffer, r.part);
          } catch {
            /* an odd charset or encoding: no snippet, the row still shows */
          }
        }
      }
    }

    const items = rows.map(({ part, ...r }) => r).sort((a, b) => b.uid - a.uid);
    return { total, page, pageSize: PAGE_SIZE, items };
  });
}

// ─── One message ───────────────────────────────────────────────────────

// Parsed messages kept in memory (no disk): a message never changes once received, so the second
// open — or a Reply that needs the original — skips Hostinger. Key: folder path + UIDVALIDITY + UID
// (UIDVALIDITY changes if the server renumbers a folder). Capped by count and by size.
const BODY_CACHE_MAX = 60;
const BODY_CACHE_BYTES = 25 * 1024 * 1024;
const bodies = new Map(); // key → { parsed, size }; insertion order = least recently used first
let bodyBytes = 0;

function rememberBody(key, parsed, size) {
  if (size > BODY_CACHE_BYTES / 4) return; // one huge attachment shouldn't push everything out
  bodies.set(key, { parsed, size });
  bodyBytes += size;
  while (bodies.size > BODY_CACHE_MAX || bodyBytes > BODY_CACHE_BYTES) {
    const [oldest, entry] = bodies.entries().next().value;
    bodies.delete(oldest);
    bodyBytes -= entry.size;
  }
}

function recallBody(key) {
  const entry = bodies.get(key);
  if (!entry) return null;
  bodies.delete(key);
  bodies.set(key, entry);
  return entry.parsed;
}

/** Full message parsed (mailparser). Marks it read, like opening it in Gmail. */
export async function readMessage({ folder, uid, markSeen = true }) {
  const path = await pathOf(folder);
  if (!path) throw new HttpError(404, 'This message doesn’t exist anymore.');
  return inMailbox(path, async (c) => {
    const meta = await c.fetchOne(String(uid), { uid: true, flags: true }, { uid: true });
    if (!meta) throw new HttpError(404, 'This message doesn’t exist anymore.');
    const key = `${path}|${c.mailbox.uidValidity}|${uid}`;
    let parsed = recallBody(key);
    if (!parsed) {
      const { content } = await c.download(String(uid), undefined, { uid: true });
      const chunks = [];
      for await (const chunk of content) chunks.push(chunk);
      const source = Buffer.concat(chunks);
      parsed = await simpleParser(source);
      rememberBody(key, parsed, source.length);
    }
    if (markSeen && !meta.flags?.has('\\Seen')) {
      await c.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
      forgetUnread();
    }
    return { uid, flags: meta.flags, parsed };
  });
}

// ─── Actions (Gmail's toolbar) ─────────────────────────────────────────

export const ACTIONS = ['read', 'unread', 'star', 'unstar', 'archive', 'trash', 'spam', 'notSpam', 'moveToInbox', 'deleteForever'];

/** Applies one toolbar action to some messages of a folder. */
export async function applyAction({ folder, uids, action }) {
  const path = await pathOf(folder);
  if (!path) throw new HttpError(404, 'That folder doesn’t exist anymore.');
  const set = uids.join(',');
  const target = { archive: 'archive', trash: 'trash', spam: 'spam', notSpam: 'inbox', moveToInbox: 'inbox' }[action];
  const destination = target ? (target === 'inbox' ? 'INBOX' : await pathOf(target, { create: true })) : null;
  await inMailbox(path, async (c) => {
    if (action === 'read') await c.messageFlagsAdd(set, ['\\Seen'], { uid: true });
    else if (action === 'unread') await c.messageFlagsRemove(set, ['\\Seen'], { uid: true });
    else if (action === 'star') await c.messageFlagsAdd(set, ['\\Flagged'], { uid: true });
    else if (action === 'unstar') await c.messageFlagsRemove(set, ['\\Flagged'], { uid: true });
    else if (action === 'deleteForever') await c.messageDelete(set, { uid: true });
    else if (destination && destination !== path) await c.messageMove(set, destination, { uid: true });
    else if (destination === path) return;
  });
  forgetUnread();
  folderCache = null;
  return { done: uids.length };
}

/** Flags the original as answered after a reply (the curved arrow in the list). */
export async function markAnswered({ folder, uid }) {
  const path = await pathOf(folder);
  if (!path) return;
  await inMailbox(path, (c) => c.messageFlagsAdd(String(uid), ['\\Answered'], { uid: true })).catch(() => {});
}

/** Copies a sent message into Sent (Hostinger doesn't do it for SMTP sends). */
export async function appendToSent(raw) {
  const path = await pathOf('sent', { create: true });
  const c = await getClient();
  await c.append(path, raw, ['\\Seen']);
  folderCache = null;
}
