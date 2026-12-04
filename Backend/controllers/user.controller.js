// Settings → Users (docs/api-users.md): the people who can sign in to the admin. Admin only.
// Creating someone sends them an invite to choose their password (services/password-reset.js);
// "Deactivate" is a soft delete (User.deletedAt): they can't sign in, their sessions end at once and
// their activity log stays.
import crypto from 'node:crypto';
import argon2 from 'argon2';
import ActivityModel from '../models/activity.model.js';
import PasswordResetModel from '../models/password-reset.model.js';
import UserModel from '../models/user.model.js';
import { logAdminEvent } from '../services/activity.js';
import { disconnectUser, presenceOf } from '../services/presence.js';
import { pendingInviteUntil, resendInvite, sendInviteInTx, sendTeamReset } from '../services/password-reset.js';
import { nowForDb } from '../utils/date.js';
import { checkEmailAddress } from '../utils/email-check.js';
import { HttpError, parseId, sendError } from '../utils/http.js';
import { toE164 } from '../utils/phone.js';

const handler = (run, message, failure, status = 200) => async (req, res) => {
  try {
    return res.status(status).json({ message, data: await run(req), error: false });
  } catch (error) {
    return sendError(res, error, failure);
  }
};

const label = (user) => user.name || user.email;

/** One row of the Users table. */
async function toRow(user, meId) {
  const live = presenceOf(user.id);
  const invited = Boolean(user.invitedAt) && !user.passwordChangedAt;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    phone: user.phone,
    phoneE164: user.phoneE164,
    isMe: user.id === meId,
    status: user.deletedAt ? 'deactivated' : invited ? 'invited' : 'active',
    // Invited and not used yet: when the link expires (null = it already did → "Resend").
    inviteExpiresAt: invited && !user.deletedAt ? await pendingInviteUntil(user.id) : null,
    presence: {
      status: user.deletedAt ? 'offline' : live?.status ?? 'offline',
      since: live?.since ?? null,
      lastSeenAt: live?.lastSeenAt ?? user.lastSeenAt,
    },
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    deletedAt: user.deletedAt,
  };
}

async function findAdminOr404(id) {
  const user = await UserModel.findAdmin(id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

/** email, phone (→ E.164) and username, checked and free. `exceptId` when editing. */
async function cleanIdentity({ email, phone, username }, exceptId = null) {
  const out = {};
  if (email !== undefined) {
    const problem = await checkEmailAddress(email);
    if (problem) {
      const message = { EMAIL_TYPO: `Did you mean ${problem.suggestion}?`, EMAIL_DOMAIN: 'That email domain can’t receive emails' }[problem.code] ?? 'Enter a valid email';
      throw new HttpError(400, message, problem);
    }
    out.email = email;
  }
  if (phone !== undefined) {
    const phoneE164 = phone ? toE164(phone) : null;
    if (phone && !phoneE164) throw new HttpError(400, 'Enter a valid phone number', { field: 'phone' });
    out.phone = phone || null;
    out.phoneE164 = phoneE164;
  }
  if (username !== undefined) out.username = username || null;

  const taken = await UserModel.findConflicts(out, exceptId);
  if (out.email && taken.some((t) => t.email === out.email)) throw new HttpError(409, 'Someone already signs in with this email', { field: 'email' });
  if (out.phoneE164 && taken.some((t) => t.phoneE164 === out.phoneE164)) throw new HttpError(409, 'Someone already signs in with this phone', { field: 'phone' });
  if (out.username && taken.some((t) => t.username === out.username)) throw new HttpError(409, 'This username is taken', { field: 'username' });
  return out;
}

// GET /api/admin/users
export const listUsers = handler(
  async (req) => Promise.all((await UserModel.listAdmins()).map((u) => toRow(u, req.user.id))),
  'Users loaded',
  'Failed to load the users',
);

// POST /api/admin/users { name, email, phone?, username? } → the invite email goes out.
export const createUser = handler(
  async (req) => {
    const { name, ...identity } = req.valid.body;
    const clean = await cleanIdentity(identity);
    const me = await findAdminOr404(req.user.id);
    // A password nobody knows: the account can't be used until they choose theirs from the link.
    const passwordHash = await argon2.hash(crypto.randomBytes(32).toString('base64url'));
    const user = await UserModel.transaction(async (tx) => {
      const created = await UserModel.createAdmin(tx, { ...clean, name, passwordHash, invitedAt: nowForDb() });
      await sendInviteInTx(tx, created, me);
      await logAdminEvent(tx, me.id, 'user.created', `Added ${label(created)} and sent the invite`, { userId: created.id });
      return created;
    });
    return toRow(user, req.user.id);
  },
  'User created. The invite is on its way.',
  'Failed to create the user',
  201,
);

// PATCH /api/admin/users/:id { name?, email?, phone?, username? }
export const updateUser = handler(
  async (req) => {
    const id = parseId(req.params.id);
    const before = await findAdminOr404(id);
    const { name, ...identity } = req.valid.body;
    const clean = await cleanIdentity(identity, id);
    const patch = { ...(name !== undefined ? { name } : {}), ...clean };
    const changed = Object.keys(patch).filter((k) => k !== 'phoneE164' && (patch[k] ?? null) !== (before[k] ?? null));
    if (!changed.length) return toRow(before, req.user.id);
    const user = await UserModel.transaction(async (tx) => {
      const updated = await UserModel.updateAdmin(tx, id, patch);
      const whose = id === req.user.id ? 'their own account' : label(updated);
      await logAdminEvent(tx, req.user.id, 'user.updated', `Edited ${whose} (${changed.join(', ')})`, { userId: id, fields: changed });
      return updated;
    });
    return toRow(user, req.user.id);
  },
  'User saved',
  'Failed to save the user',
);

// POST /api/admin/users/:id/invite — again, while they haven't chosen a password.
export const resendUserInvite = handler(
  async (req) => {
    const user = await findAdminOr404(parseId(req.params.id));
    await resendInvite(user, await findAdminOr404(req.user.id));
    return toRow(user, req.user.id);
  },
  'Invite sent again',
  'Failed to send the invite',
);

// POST /api/admin/users/:id/reset-link — another admin forgot theirs: the "Forgot password" email.
export const sendUserResetLink = handler(
  async (req) => {
    const user = await findAdminOr404(parseId(req.params.id));
    await sendTeamReset(user, await findAdminOr404(req.user.id));
    return toRow(user, req.user.id);
  },
  'Reset link sent',
  'Failed to send the reset link',
);

// POST /api/admin/users/:id/deactivate
export const deactivateUser = handler(
  async (req) => {
    const id = parseId(req.params.id);
    if (id === req.user.id) throw new HttpError(409, 'You can’t deactivate your own account', { code: 'SELF' });
    const user = await findAdminOr404(id);
    if (user.deletedAt) throw new HttpError(409, 'This user is already deactivated');
    if ((await UserModel.countActiveAdmins()) <= 1) throw new HttpError(409, 'At least one user must stay active', { code: 'LAST_ADMIN' });
    const updated = await UserModel.transaction(async (tx) => {
      const row = await UserModel.setDeleted(tx, id, nowForDb());
      await PasswordResetModel.revokeLinks(tx, id); // a pending invite or reset link stops working
      await logAdminEvent(tx, req.user.id, 'user.deactivated', `Deactivated ${label(user)}`, { userId: id });
      return row;
    });
    disconnectUser(id); // every open tab of theirs closes now; requireAuth refuses the rest
    return toRow(updated, req.user.id);
  },
  'User deactivated',
  'Failed to deactivate the user',
);

// POST /api/admin/users/:id/reactivate
export const reactivateUser = handler(
  async (req) => {
    const id = parseId(req.params.id);
    const user = await findAdminOr404(id);
    if (!user.deletedAt) throw new HttpError(409, 'This user is already active');
    const updated = await UserModel.transaction(async (tx) => {
      const row = await UserModel.setDeleted(tx, id, null);
      await logAdminEvent(tx, req.user.id, 'user.reactivated', `Reactivated ${label(user)}`, { userId: id });
      return row;
    });
    return toRow(updated, req.user.id);
  },
  'User reactivated',
  'Failed to reactivate the user',
);

// What an event points at, for a link in the log.
function targetOf(e) {
  if (e.gallery) return { kind: 'gallery', id: e.gallery.id, label: e.gallery.title };
  if (e.booking) return { kind: 'booking', id: e.booking.id, label: e.booking.code };
  if (e.client) return { kind: 'client', id: e.client.id, label: e.client.displayName };
  return null;
}

// GET /api/admin/users/:id/activity?page&pageSize — newest first.
export const userActivity = handler(
  async (req) => {
    const user = await findAdminOr404(parseId(req.params.id));
    const { page, pageSize } = req.valid.query;
    const { total, rows } = await ActivityModel.listForAdmin(user.id, { page, pageSize });
    return {
      total,
      page,
      pageSize,
      rows: rows.map((e) => ({
        id: e.id,
        type: e.type,
        message: e.message,
        createdAt: e.createdAt,
        // Sign-ins and sign-outs: where from. Nothing else of the metadata leaves the server.
        device: e.metadata?.device ?? null,
        ip: e.metadata?.ip ?? null,
        target: targetOf(e),
      })),
    };
  },
  'Activity loaded',
  'Failed to load the activity',
);
