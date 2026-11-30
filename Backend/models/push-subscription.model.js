import crypto from 'node:crypto';
import prisma from '../config/db.js';
import { nowForDb } from '../utils/date.js';

const hashOf = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex');

class PushSubscriptionModel {
  /** One row per browser: saving it again renews it (and moves it to whoever is signed in there). */
  static async save(userId, { endpoint, keys }, userAgent) {
    const data = { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent: userAgent?.slice(0, 255) ?? null };
    const endpointHash = hashOf(endpoint);
    return prisma.pushSubscription.upsert({
      where: { endpointHash },
      create: { ...data, endpointHash },
      update: { ...data, updatedAt: nowForDb() },
    });
  }

  static async find(userId, endpoint) {
    return prisma.pushSubscription.findFirst({ where: { userId, endpointHash: hashOf(endpoint) } });
  }

  static async remove(userId, endpoint) {
    return prisma.pushSubscription.deleteMany({ where: { userId, endpointHash: hashOf(endpoint) } });
  }

  static async removeById(id) {
    return prisma.pushSubscription.deleteMany({ where: { id } });
  }

  static async markSent({ id, updatedAt }) {
    // updatedAt stays: it says when the admin last opened on that device (see forAdmins).
    return prisma.pushSubscription.updateMany({ where: { id }, data: { lastSuccessAt: nowForDb(), updatedAt } });
  }

  /** Admin devices. One not renewed since the password changed was signed out: it gets nothing. */
  static async forAdmins() {
    const rows = await prisma.pushSubscription.findMany({
      where: { user: { role: 'ADMIN' } },
      include: { user: { select: { passwordChangedAt: true } } },
    });
    return rows.filter(({ user, updatedAt }) => !user.passwordChangedAt || updatedAt >= user.passwordChangedAt);
  }
}

export default PushSubscriptionModel;
