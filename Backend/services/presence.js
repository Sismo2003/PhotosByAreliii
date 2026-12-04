// Who is in the admin right now (Settings → Users, docs/presencia.md). The same idea as Slack or
// Google Chat: every open admin tab keeps one live connection (Server-Sent Events) and the server
// counts them per person.
//
//   online   at least one tab is open and in use
//   away     tabs are open but all of them hidden or untouched for 5 minutes (the browser says so
//            through POST /pong { state: 'idle' })
//   offline  no tab — decided GRACE_MS after the last one closes, so a reload doesn't flicker;
//            then User.lastSeenAt = now
//
// A closed tab is seen at once (the connection closes). A sleeping laptop or a dead wifi doesn't
// close anything, so the server pings every PING_MS and the tab answers with POST /pong; a connection
// without an answer for STALE_MS is dropped.
//
// In memory: right for one API instance (production runs one). With several, this map would move to
// Redis. After a restart every tab reconnects by itself (EventSource does) within seconds.
import crypto from 'node:crypto';
import { DateTime } from 'luxon';
import UserModel from '../models/user.model.js';

export const PING_MS = 25_000;
export const STALE_MS = 70_000;
export const GRACE_MS = 15_000;
const LAST_SEEN_EVERY_MS = 5 * 60_000; // while online, User.lastSeenAt is refreshed this often

const nowMs = () => DateTime.utc().toMillis();
const isoOf = (ms) => (ms ? DateTime.fromMillis(ms, { zone: 'utc' }).toISO() : null);

/** userId → { conns: Map<connectionId, Conn>, offlineTimer, lastSeenAt (ms), lastWrite (ms), status, since (ms) } */
const people = new Map();
/** Every open stream, to broadcast changes: connectionId → Conn. */
const streams = new Map();

function personOf(userId) {
  let p = people.get(userId);
  if (!p) {
    p = { conns: new Map(), offlineTimer: null, lastSeenAt: null, lastWrite: 0, status: 'offline', since: null };
    people.set(userId, p);
  }
  return p;
}

/** online / away from the open connections. */
function liveStatus(p) {
  const conns = [...p.conns.values()];
  if (!conns.length) return null;
  const active = conns.filter((c) => c.state === 'active');
  if (active.length) return { status: 'online', since: Math.min(...active.map((c) => c.activeSince)) };
  // Away since the last tab stopped being used.
  return { status: 'away', since: Math.max(...conns.map((c) => c.idleSince ?? c.openedAt)) };
}

const snapshotOf = (userId, p) => ({ userId, status: p.status, since: isoOf(p.since), lastSeenAt: isoOf(p.lastSeenAt) });

function send(conn, event, data) {
  try {
    conn.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // The socket is gone; its 'close' handler cleans up.
  }
}

function broadcast(userId, p) {
  const data = snapshotOf(userId, p);
  for (const conn of streams.values()) send(conn, 'presence', data);
}

async function writeLastSeen(userId, p, at) {
  p.lastSeenAt = at;
  p.lastWrite = at;
  await UserModel.touchLastSeen(userId, DateTime.fromMillis(at, { zone: 'utc' }).toJSDate()).catch((e) => console.error('[presence]', e));
}

/** Recompute one person's status and tell everyone if it changed. */
function refresh(userId) {
  const p = personOf(userId);
  const live = liveStatus(p);
  if (live) {
    if (p.offlineTimer) {
      clearTimeout(p.offlineTimer);
      p.offlineTimer = null;
    }
    if (live.status !== p.status) {
      p.status = live.status;
      p.since = live.since;
      broadcast(userId, p);
    }
    return;
  }
  // No tab left: wait out the grace period (a reload reconnects within it).
  if (p.status !== 'offline' && !p.offlineTimer) {
    p.offlineTimer = setTimeout(async () => {
      p.offlineTimer = null;
      if (p.conns.size) return;
      const at = nowMs();
      p.status = 'offline';
      p.since = at;
      await writeLastSeen(userId, p, at);
      broadcast(userId, p);
    }, GRACE_MS);
    p.offlineTimer.unref?.();
  }
}

function drop(conn) {
  if (!streams.has(conn.id)) return;
  streams.delete(conn.id);
  clearInterval(conn.pingTimer);
  const p = personOf(conn.userId);
  p.conns.delete(conn.id);
  try {
    conn.res.end();
  } catch {
    /* already closed */
  }
  refresh(conn.userId);
}

/**
 * GET /api/admin/presence/stream — keeps the response open as an event stream.
 * `lastSeenAt` = the user's stored value, so "last seen" survives an API restart.
 */
export function openStream(req, res, userId) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // nginx: pass each event through at once
  });
  res.write('retry: 3000\n\n'); // how long EventSource waits before reconnecting

  const at = nowMs();
  const conn = { id: crypto.randomUUID(), userId, res, state: 'active', openedAt: at, activeSince: at, idleSince: null, lastPong: at, pingTimer: null };
  streams.set(conn.id, conn);
  const p = personOf(userId);
  p.conns.set(conn.id, conn);

  send(conn, 'hello', { connectionId: conn.id, pingMs: PING_MS });
  send(conn, 'snapshot', [...people.entries()].map(([id, person]) => snapshotOf(id, person)));

  conn.pingTimer = setInterval(() => {
    if (nowMs() - conn.lastPong > STALE_MS) return drop(conn);
    send(conn, 'ping', { at: isoOf(nowMs()) });
  }, PING_MS);
  conn.pingTimer.unref?.();

  req.on('close', () => drop(conn));

  if (at - p.lastWrite > LAST_SEEN_EVERY_MS) writeLastSeen(userId, p, at);
  refresh(userId);
}

/** POST /api/admin/presence/pong { connectionId, state } — false when that tab isn't connected (any more). */
export function pong(userId, connectionId, state) {
  const conn = streams.get(connectionId);
  if (!conn || conn.userId !== userId) return false;
  const at = nowMs();
  conn.lastPong = at;
  if (state === 'idle' && conn.state !== 'idle') {
    conn.state = 'idle';
    conn.idleSince = at;
  } else if (state === 'active' && conn.state !== 'active') {
    conn.state = 'active';
    conn.activeSince = at;
    conn.idleSince = null;
  }
  const p = personOf(userId);
  if (at - p.lastWrite > LAST_SEEN_EVERY_MS) writeLastSeen(userId, p, at);
  refresh(userId);
  return true;
}

/** For GET /api/admin/users: userId → { status, since, lastSeenAt } (only people seen since start). */
export function presenceOf(userId) {
  const p = people.get(userId);
  return p ? snapshotOf(userId, p) : null;
}

/** A deactivated admin: close their tabs now (their next request would be refused anyway). */
export function disconnectUser(userId) {
  const p = people.get(userId);
  if (!p) return;
  for (const conn of [...p.conns.values()]) drop(conn);
}
