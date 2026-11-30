// StudioSettings, the single row of studio rules (database/handoff.md §4.10). Settings → Studio
// edits the part Areli owns: how clients pay (Zelle / Cash App) and the deposit deadlines.
// The deposit percent also shows on the public website (shared/services.js POLICY), so it is
// read-only here until the landing reads it from the API.
import prisma from '../config/db.js';
import { PAYMENTS } from '../../shared/site.js';
import { withSettingsFallback } from '../services/booking-derive.js';
import { formatPhone } from '../utils/phone.js';

export const EDITABLE = ['zelleHandle', 'cashAppHandle', 'depositDueHours', 'depositReminderHours'];

const row = () => prisma.studioSettings.findUnique({ where: { id: 1 } });

/**
 * The payment accounts clients see (deposit emails, the portal's Payments page). Settings → Studio
 * wins; shared/site.js stays as the fallback for an empty column. A Zelle phone is stored in E.164
 * and shown "(480) 555-0100".
 */
export function paymentHandles(settings) {
  const zelle = settings?.zelleHandle || PAYMENTS.zelle || '';
  const cashApp = settings?.cashAppHandle || PAYMENTS.cashApp || '';
  return { zelle: zelle && !zelle.includes('@') ? formatPhone(zelle) : zelle, cashApp };
}

export default class StudioSettingsModel {
  static async get() {
    const s = withSettingsFallback(await row());
    return {
      zelleHandle: s.zelleHandle ?? '',
      cashAppHandle: s.cashAppHandle ?? '',
      depositDueHours: s.depositDueHours,
      depositReminderHours: s.depositReminderHours,
      depositPercent: s.depositPercent, // read-only (see the header)
    };
  }

  static async payments() {
    return paymentHandles(await row());
  }

  /** `data` = validated body (validators/studio.schemas.js); empty handles are stored as null. */
  static async update(data, actorId) {
    const patch = Object.fromEntries(EDITABLE.filter((k) => k in data).map((k) => [k, data[k] === '' ? null : data[k]]));
    await prisma.$transaction(async (tx) => {
      await tx.studioSettings.upsert({ where: { id: 1 }, create: { id: 1, ...patch }, update: patch });
      await tx.activityEvent.create({
        data: { type: 'settings.studio_updated', actorType: 'ADMIN', actorId, message: 'Studio settings updated', metadata: { fields: Object.keys(patch) } },
      });
    });
    return StudioSettingsModel.get();
  }
}
