// "Forgot password" data (docs/recuperar-password-plan.md): the requests that drive the 5-minute wait
// and the 5-in-24-hours cap, and the one-use tokens behind the emailed link.
import prisma from '../config/db.js';

const userWithClient = { include: { client: true } };

class PasswordResetModel {
  static async transaction(fn) {
    return prisma.$transaction(fn);
  }

  /** The latest request for this identifier (or this account), from any source. */
  static async latestRequest(keyHash, userId) {
    return prisma.passwordResetRequest.findFirst({
      where: userId ? { OR: [{ keyHash }, { userId }] } : { keyHash },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** The last `take` self-service requests — the ones the daily cap counts. */
  static async recentSelfRequests(keyHash, userId, take) {
    return prisma.passwordResetRequest.findMany({
      where: { source: 'SELF', ...(userId ? { OR: [{ keyHash }, { userId }] } : { keyHash }) },
      orderBy: { createdAt: 'desc' },
      take,
      select: { createdAt: true },
    });
  }

  static async countSelfSince(keyHash, userId, since) {
    return prisma.passwordResetRequest.count({
      where: { source: 'SELF', createdAt: { gt: since }, ...(userId ? { OR: [{ keyHash }, { userId }] } : { keyHash }) },
    });
  }

  static async recordRequest(db, { keyHash, userId = null, outboxId = null, source = 'SELF', createdAt }) {
    return (db ?? prisma).passwordResetRequest.create({ data: { keyHash, userId, outboxId, source, createdAt } });
  }

  /**
   * A new link replaces every earlier one: unused tokens are deleted and the reset emails still
   * waiting in the outbox are cancelled (their link would no longer work).
   */
  static async replaceToken(tx, userId, tokenHash, expiresAt, purpose = 'RESET') {
    const earlier = await tx.passwordResetRequest.findMany({ where: { userId, outboxId: { not: null } }, select: { outboxId: true } });
    const ids = earlier.map((r) => r.outboxId);
    if (ids.length) {
      await tx.emailOutbox.updateMany({
        where: { id: { in: ids }, status: 'PENDING' },
        data: { status: 'CANCELLED', skipReason: 'A newer reset link was sent', secretsEnc: null },
      });
    }
    await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
    return tx.passwordResetToken.create({ data: { userId, tokenHash, expiresAt, purpose } });
  }

  /** A token that can still be used, with its account. */
  static async findUsableToken(tokenHash, now) {
    return prisma.passwordResetToken.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      include: { user: userWithClient },
    });
  }

  /**
   * Uses the token and sets the new password in one transaction. The token is claimed with a
   * conditional update, so two tabs submitting the same link can't both succeed. `afterChange(tx)`
   * queues the "Password changed" email inside the same transaction. Returns false if it was already used.
   */
  static async consumeToken({ tokenId, userId, passwordHash, at }, afterChange) {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.passwordResetToken.updateMany({
        where: { id: tokenId, usedAt: null, expiresAt: { gt: at } },
        data: { usedAt: at },
      });
      if (count !== 1) return false;
      await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false, passwordChangedAt: at } });
      await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
      await afterChange?.(tx);
      return true;
    });
  }

  /** For the admin's client page: the latest link and what happened to its email. */
  static async lastForUser(userId) {
    const request = await prisma.passwordResetRequest.findFirst({
      where: { userId, outboxId: { not: null } },
      orderBy: { createdAt: 'desc' },
    });
    if (!request) return null;
    const email = await prisma.emailOutbox.findUnique({
      where: { id: request.outboxId },
      select: { status: true, sentAt: true, lastError: true, bouncedAt: true },
    });
    return { ...request, email };
  }

  /** An invite still waiting to be used (Settings → Users → "Invite pending"). */
  static async pendingInvite(userId, now) {
    return prisma.passwordResetToken.findFirst({ where: { userId, purpose: 'INVITE', usedAt: null, expiresAt: { gt: now } }, select: { expiresAt: true } });
  }

  /** Deactivating an admin: unused links stop working and their emails still waiting are cancelled. */
  static async revokeLinks(tx, userId) {
    const earlier = await tx.passwordResetRequest.findMany({ where: { userId, outboxId: { not: null } }, select: { outboxId: true } });
    const ids = earlier.map((r) => r.outboxId);
    if (ids.length) {
      await tx.emailOutbox.updateMany({
        where: { id: { in: ids }, status: 'PENDING' },
        data: { status: 'CANCELLED', skipReason: 'The account was deactivated', secretsEnc: null },
      });
    }
    await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
  }

  static async userForAdmin(clientId) {
    return prisma.client.findFirst({ where: { id: clientId, deletedAt: null }, include: { user: userWithClient } });
  }

  /** Old rows nobody needs: requests past the 24 h window (with margin) and dead tokens. */
  static async cleanup(requestsBefore, tokensBefore, now) {
    const requests = await prisma.passwordResetRequest.deleteMany({ where: { createdAt: { lt: requestsBefore } } });
    const tokens = await prisma.passwordResetToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }], createdAt: { lt: tokensBefore } },
    });
    return requests.count + tokens.count;
  }
}

export default PasswordResetModel;
