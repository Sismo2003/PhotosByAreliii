// "Forgot password" (docs/recuperar-password-plan.md). Rules:
//   - Same answer whether or not we have the account. For one we don't have (or a deleted client)
//     nothing is created or sent, but the request is recorded so the wait and the cap are identical.
//   - Limits per identifier (lowercase email, E.164 phone or lowercase username), kept in the database so a restart
//     doesn't lift them: 1 request every 5 minutes; at most 5 in 24 hours, then blocked until
//     24 hours after the last one. Rejected attempts don't count.
//   - The link (30 minutes, one use) lives only in the encrypted `secrets` of the outbox row.
//   - Areli (ADMIN) uses the same flow and the same limits.
import crypto from 'node:crypto';
import argon2 from 'argon2';
import { DateTime } from 'luxon';
import { appUrls } from '../emails/format.js';
import PasswordResetModel from '../models/password-reset.model.js';
import UserModel from '../models/user.model.js';
import { checkEmailAddress } from '../utils/email-check.js';
import { HttpError } from '../utils/http.js';
import { PASSWORD_MAX, checkPassword } from '../utils/password-rules.js';
import { toE164 } from '../utils/phone.js';
import { normalizeUsername, isValidUsername } from '../utils/username.js';
import { queueEmail } from './email/outbox.js';
import { logAdminEvent } from './activity.js';

export const RESET_TTL_MINUTES = 30;
export const INVITE_TTL_MINUTES = 72 * 60; // a new admin's "choose your password" link: 3 days
export const COOLDOWN_MINUTES = 5;
export const DAILY_MAX = 5;
const DAILY_HOURS = 24;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const now = () => DateTime.utc();
const iso = (date) => DateTime.fromJSDate(date, { zone: 'utc' }).toISO();

/** What someone typed → { kind, value, keyHash }, or a 400 anyone can be told about. */
async function normalizeIdentifier(identifier) {
  const typed = String(identifier ?? '').trim();
  if (!typed) throw new HttpError(400, 'Enter your email or phone number', { code: 'IDENTIFIER_REQUIRED' });
  if (typed.length > 254) throw new HttpError(400, 'Enter a valid email', { code: 'EMAIL_INVALID' });
  if (typed.includes('@')) {
    const value = typed.toLowerCase();
    const problem = await checkEmailAddress(value);
    if (problem) {
      const message = { EMAIL_TYPO: `Did you mean ${problem.suggestion}?`, EMAIL_DOMAIN: 'That email domain can’t receive emails' }[problem.code] ?? 'Enter a valid email';
      throw new HttpError(400, message, problem);
    }
    return { kind: 'email', value, keyHash: sha256(`email:${value}`) };
  }
  const e164 = toE164(typed);
  if (e164) return { kind: 'phone', value: e164, keyHash: sha256(`phone:${e164}`) };
  // Starts with a letter and isn't an email: a username (utils/username.js). Never advertised in
  // messages: whoever doesn't know usernames exist only reads "email or phone".
  if (isValidUsername(typed)) {
    const value = normalizeUsername(typed);
    return { kind: 'username', value, keyHash: sha256(`username:${value}`) };
  }
  const looksLikePhone = /^[\d\s()+.-]+$/.test(typed);
  throw looksLikePhone
    ? new HttpError(400, 'Enter a complete phone number', { code: 'PHONE_INVALID' })
    : new HttpError(400, 'Enter a valid email', { code: 'EMAIL_INVALID' });
}

const emailKeyHash = (email) => sha256(`email:${String(email).toLowerCase()}`);

// Only one request per identifier at a time (single API instance), so two quick clicks can't both
// slip past the wait.
const busy = new Set();
async function exclusive(key, fn) {
  if (busy.has(key)) throw new HttpError(429, 'Please wait a moment', { code: 'COOLDOWN', retryAt: now().plus({ minutes: COOLDOWN_MINUTES }).toISO() });
  busy.add(key);
  try {
    return await fn();
  } finally {
    busy.delete(key);
  }
}

/** Throws 429 COOLDOWN / DAILY_LIMIT with `retryAt`. `countDaily` is false for Areli's button. */
async function assertAllowed(keyHash, userId, { countDaily = true } = {}) {
  const at = now();
  const latest = await PasswordResetModel.latestRequest(keyHash, userId);
  if (latest) {
    const retryAt = DateTime.fromJSDate(latest.createdAt, { zone: 'utc' }).plus({ minutes: COOLDOWN_MINUTES });
    if (retryAt > at) throw new HttpError(429, 'Wait a few minutes before asking for another link', { code: 'COOLDOWN', retryAt: retryAt.toISO() });
  }
  if (!countDaily) return;
  const recent = await PasswordResetModel.recentSelfRequests(keyHash, userId, DAILY_MAX);
  if (recent.length < DAILY_MAX) return;
  const newest = DateTime.fromJSDate(recent[0].createdAt, { zone: 'utc' });
  const oldest = DateTime.fromJSDate(recent[DAILY_MAX - 1].createdAt, { zone: 'utc' });
  const retryAt = newest.plus({ hours: DAILY_HOURS });
  if (newest.diff(oldest, 'hours').hours <= DAILY_HOURS && retryAt > at) {
    throw new HttpError(429, 'You asked for too many links', { code: 'DAILY_LIMIT', retryAt: retryAt.toISO() });
  }
}

/** What both answers share: when the next request is allowed and how many are left today. */
async function answer(keyHash, userId, at) {
  const used = await PasswordResetModel.countSelfSince(keyHash, userId, at.minus({ hours: DAILY_HOURS }).toJSDate());
  return { retryAt: at.plus({ minutes: COOLDOWN_MINUTES }).toISO(), remaining: Math.max(0, DAILY_MAX - used) };
}

const canReset = (user) =>
  Boolean(user) && ((user.role === 'ADMIN' && !user.deletedAt) || (user.role === 'CLIENT' && user.client && !user.client.deletedAt));

/** New token + email, replacing earlier links, and the request row — one transaction. `alsoInTx` adds to it. */
async function sendLink(user, keyHash, source, at, alsoInTx) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = at.plus({ minutes: RESET_TTL_MINUTES }).toJSDate();
  const isAdmin = user.role === 'ADMIN';
  await PasswordResetModel.transaction(async (tx) => {
    await PasswordResetModel.replaceToken(tx, user.id, sha256(token), expiresAt);
    const outbox = await queueEmail(tx, 'account.password_reset', {
      to: user.email,
      ...(isAdmin ? { toName: user.name, locale: 'en' } : { clientId: user.clientId }),
      // The link is a secret: encrypted with the row and erased once sent. The fragment (#t=) never
      // reaches nginx or any log.
      secrets: { resetUrl: `${appUrls().client}/reset-password#t=${token}` },
      data: { reset: { minutes: RESET_TTL_MINUTES } },
    });
    await PasswordResetModel.recordRequest(tx, { keyHash, userId: user.id, outboxId: outbox?.id ?? null, source, createdAt: at.toJSDate() });
    if (alsoInTx) await alsoInTx(tx);
  });
}

/** POST /api/auth/forgot-password — the same 200 whether or not we have the account. */
export async function requestReset(identifier) {
  const { kind, value, keyHash } = await normalizeIdentifier(identifier);
  return exclusive(keyHash, async () => {
    const user = await UserModel.findByIdentifier({ kind, value });
    const eligible = canReset(user);
    const userId = eligible ? user.id : null;
    await assertAllowed(keyHash, userId);
    const at = now();
    if (eligible) await sendLink(user, keyHash, 'SELF', at);
    else await PasswordResetModel.recordRequest(null, { keyHash, createdAt: at.toJSDate() });
    return answer(keyHash, userId, at);
  });
}

/** Areli's "Send reset link" on a client's page. Same 5-minute wait; doesn't use the client's daily 5. */
export async function sendResetFromAdmin(clientId) {
  const client = await PasswordResetModel.userForAdmin(clientId);
  if (!client) throw new HttpError(404, 'Client not found');
  if (!client.user) throw new HttpError(409, 'This client has no login yet', { code: 'NO_LOGIN' });
  const user = { ...client.user, client };
  const keyHash = emailKeyHash(user.email);
  return exclusive(keyHash, async () => {
    await assertAllowed(keyHash, user.id, { countDaily: false });
    const at = now();
    await sendLink(user, keyHash, 'ADMIN', at);
    return resetStatus(clientId);
  });
}

/** For the admin's client page: has a login? the last link and its email, and when the next is allowed. */
export async function resetStatus(clientId) {
  const client = await PasswordResetModel.userForAdmin(clientId);
  if (!client) throw new HttpError(404, 'Client not found');
  if (!client.user) return { hasLogin: false, last: null, retryAt: null };
  const last = await PasswordResetModel.lastForUser(client.user.id);
  const latest = await PasswordResetModel.latestRequest(emailKeyHash(client.user.email), client.user.id);
  const retryAt = latest ? DateTime.fromJSDate(latest.createdAt, { zone: 'utc' }).plus({ minutes: COOLDOWN_MINUTES }) : null;
  return {
    hasLogin: true,
    retryAt: retryAt && retryAt > now() ? retryAt.toISO() : null,
    last: last && {
      at: iso(last.createdAt),
      source: last.source,
      status: last.email?.bouncedAt ? 'BOUNCED' : last.email?.status ?? null,
      sentAt: last.email?.sentAt ? iso(last.email.sentAt) : null,
      error: last.email?.status === 'FAILED' || last.email?.bouncedAt ? last.email.lastError ?? null : null,
    },
  };
}

// ─── New admins (Settings → Users) ──────────────────────────────────
// The account is created with a password nobody knows; this link (72 h, one use) lets them choose it.
// It is the same token table and page as "Forgot password" (purpose INVITE), so a link sent again
// replaces the previous one, and "Resend" waits the same 5 minutes.

/** Queues the invite inside `tx` (the transaction that created the account, or its own). */
async function queueInvite(tx, user, invitedBy, at) {
  const token = crypto.randomBytes(32).toString('base64url');
  await PasswordResetModel.replaceToken(tx, user.id, sha256(token), at.plus({ minutes: INVITE_TTL_MINUTES }).toJSDate(), 'INVITE');
  const outbox = await queueEmail(tx, 'account.team_invite', {
    to: user.email,
    toName: user.name,
    locale: 'en',
    secrets: { inviteUrl: `${appUrls().client}/reset-password#t=${token}` },
    data: { invite: { name: user.name ?? '', invitedBy: invitedBy?.name ?? '', minutes: INVITE_TTL_MINUTES } },
  });
  await PasswordResetModel.recordRequest(tx, { keyHash: emailKeyHash(user.email), userId: user.id, outboxId: outbox?.id ?? null, source: 'ADMIN', createdAt: at.toJSDate() });
}

/** Right after creating the account, in the same transaction. */
export const sendInviteInTx = (tx, user, invitedBy) => queueInvite(tx, user, invitedBy, now());

/** "Resend invite": only while they haven't chosen a password; same 5-minute wait as resets. */
export async function resendInvite(user, invitedBy) {
  if (user.passwordChangedAt) throw new HttpError(409, 'They already chose their password', { code: 'INVITE_USED' });
  if (user.deletedAt) throw new HttpError(409, 'Reactivate the account first', { code: 'DEACTIVATED' });
  const keyHash = emailKeyHash(user.email);
  return exclusive(keyHash, async () => {
    await assertAllowed(keyHash, user.id, { countDaily: false });
    const at = now();
    await PasswordResetModel.transaction(async (tx) => {
      await queueInvite(tx, user, invitedBy, at);
      await logAdminEvent(tx, invitedBy.id, 'user.invite_sent', `Sent the invite again to ${user.name ?? user.email}`, { userId: user.id });
    });
  });
}

/**
 * Settings → Users → "Send reset link" for another admin: the same email and 30-minute link as
 * "Forgot password". Same 5-minute wait; doesn't use their daily 5. Not for yourself (you change it
 * with your current password), not while invited (resend the invite), not when deactivated.
 */
export async function sendTeamReset(user, sentBy) {
  if (user.id === sentBy.id) throw new HttpError(409, 'Change your own password instead', { code: 'SELF' });
  if (user.deletedAt) throw new HttpError(409, 'Reactivate the account first', { code: 'DEACTIVATED' });
  if (user.invitedAt && !user.passwordChangedAt) throw new HttpError(409, 'They haven’t chosen a password yet. Resend the invite instead.', { code: 'INVITED' });
  const keyHash = emailKeyHash(user.email);
  return exclusive(keyHash, async () => {
    await assertAllowed(keyHash, user.id, { countDaily: false });
    // Rows from UserModel.findAdmin carry no `role`; sendLink addresses the email by it.
    await sendLink({ ...user, role: 'ADMIN' }, keyHash, 'ADMIN', now(), (tx) =>
      logAdminEvent(tx, sentBy.id, 'user.reset_sent', `Sent a password reset link to ${user.name ?? user.email}`, { userId: user.id }),
    );
  });
}

/** Is there an invite link still waiting? → its expiry, or null. */
export async function pendingInviteUntil(userId) {
  const row = await PasswordResetModel.pendingInvite(userId, now().toJSDate());
  return row ? iso(row.expiresAt) : null;
}

const invalidLink = () => new HttpError(400, 'This link expired or was already used', { code: 'INVALID_TOKEN' });

async function usableToken(token) {
  if (typeof token !== 'string' || !token || token.length > 100) throw invalidLink();
  const row = await PasswordResetModel.findUsableToken(sha256(token), now().toJSDate());
  if (!row || !canReset(row.user)) throw invalidLink();
  return row;
}

// The "no name in the password" rule: a client's registered name; Areli's User.name.
const namesOf = (user) => user.client ?? { displayName: user.name };

/** POST /api/auth/reset-password/check — is the link still good? Names for the live checklist. */
export async function checkResetToken(token) {
  const row = await usableToken(token);
  const names = namesOf(row.user);
  return { firstName: names.firstName ?? null, lastName: names.lastName ?? null, displayName: names.displayName ?? null, purpose: row.purpose };
}

/** POST /api/auth/reset-password — sets the new password and ends every session. No sign-in. */
export async function resetPassword(token, newPassword) {
  const row = await usableToken(token);
  if (typeof newPassword !== 'string' || !newPassword) throw new HttpError(400, 'The new password is required');
  if (newPassword.length > PASSWORD_MAX) throw new HttpError(400, `The new password can have at most ${PASSWORD_MAX} characters`);
  const checks = checkPassword(newPassword, namesOf(row.user));
  if (!checks.length) throw new HttpError(400, 'The password must have more than 8 characters', { code: 'PASSWORD_RULES', checks });
  if (!checks.uppercase) throw new HttpError(400, 'The password needs at least 1 uppercase letter', { code: 'PASSWORD_RULES', checks });
  if (!checks.number) throw new HttpError(400, 'The password needs at least 1 number', { code: 'PASSWORD_RULES', checks });
  if (!checks.noName) throw new HttpError(400, 'The password can’t contain your first or last name', { code: 'PASSWORD_RULES', checks });

  const { user } = row;
  // Whole seconds: sessions issued before this moment stop working (auth.middleware.js).
  const at = DateTime.fromSeconds(Math.floor(now().toSeconds()), { zone: 'utc' }).toJSDate();
  const invite = row.purpose === 'INVITE';
  const done = await PasswordResetModel.consumeToken(
    { tokenId: row.id, userId: user.id, passwordHash: await argon2.hash(newPassword), at },
    async (tx) => {
      // A first password after an invite: no "your password was changed" alarm, just the log.
      if (invite) return logAdminEvent(tx, user.id, 'user.invite_accepted', 'Accepted the invite and chose a password');
      if (user.role === 'ADMIN') await logAdminEvent(tx, user.id, 'auth.password_reset', 'Reset the password with an emailed link');
      return queueEmail(tx, 'account.password_changed', {
        to: user.email,
        ...(user.role === 'ADMIN' ? { toName: user.name, locale: 'en' } : { clientId: user.clientId }),
      });
    },
  );
  if (!done) throw invalidLink();
}

/** Scheduler: drop requests past the window and dead tokens. */
export async function cleanupResets() {
  const at = now();
  return PasswordResetModel.cleanup(at.minus({ hours: DAILY_HOURS * 2 }).toJSDate(), at.minus({ days: 7 }).toJSDate(), at.toJSDate());
}
