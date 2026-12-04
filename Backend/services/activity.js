// The activity log of the people who run the studio (Settings → Users → Activity). Everything an
// admin does is an ActivityEvent with actorType ADMIN and actorId = their User.id.
import ActivityModel from '../models/activity.model.js';
import { deviceLabel } from '../utils/user-agent.js';

/** Where a request came from, for sign-in events: IP (behind nginx: `trust proxy`) and device. */
export function requestOrigin(req) {
  const userAgent = String(req.get?.('user-agent') ?? '').slice(0, 255) || null;
  return { ip: req.ip ?? null, device: deviceLabel(userAgent), userAgent };
}

export const logAdminEvent = (db, actorId, type, message, metadata) => ActivityModel.logAdmin(db, actorId, type, message, metadata);

/** Outside a transaction, and a failed log never breaks what the person was doing. */
export const logAdminEventSafe = (actorId, type, message, metadata) =>
  ActivityModel.logAdmin(null, actorId, type, message, metadata).catch((error) => console.error('[activity]', error));
