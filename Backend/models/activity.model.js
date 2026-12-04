// Activity events written by admins (actorType ADMIN, actorId = User.id): the per-user activity log
// of Settings → Users. Bookings, clients, galleries and settings already write them; services/activity.js
// adds sign-ins and account changes.
import prisma from '../config/db.js';

class ActivityModel {
  /** `db` = a transaction client, or null to write on its own. */
  static async logAdmin(db, actorId, type, message, metadata = null) {
    return (db ?? prisma).activityEvent.create({
      data: { type, actorType: 'ADMIN', actorId, message, metadata: metadata ?? undefined },
    });
  }

  /** One page of what this admin did, newest first, with what each event points at. */
  static async listForAdmin(actorId, { page, pageSize }) {
    const where = { actorType: 'ADMIN', actorId };
    const [total, rows] = await prisma.$transaction([
      prisma.activityEvent.count({ where }),
      prisma.activityEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          type: true,
          message: true,
          metadata: true,
          createdAt: true,
          client: { select: { id: true, displayName: true } },
          booking: { select: { id: true, code: true } },
          gallery: { select: { id: true, title: true } },
        },
      }),
    ]);
    return { total, rows };
  }
}

export default ActivityModel;
