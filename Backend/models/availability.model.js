// Admin · Availability (docs/api-availability.md): the weekly times Areli opens and the days or
// single times she closes. /book (public-booking.model.js) and the Bookings calendar read the same
// rows through `closuresBetween`, so a change here shows on the landing right away.
//
// Rows:
//   AvailabilitySlot — weekday (0 = Sunday) + "HH:mm" (Phoenix). `active: false` keeps the time
//                      while its weekday is closed, so reopening the day brings the same times back.
//   BlockedDate      — a whole studio day closed.
//   BlockedTime      — one weekly time closed on one day only.
import { DateTime } from 'luxon';
import prisma from '../config/db.js';
import { STUDIO_ZONE } from '../utils/date.js';
import { HttpError } from '../utils/http.js';
import { monthSchedule, timeKey } from '../services/availability.js';

// @db.Date columns travel as UTC midnight of that calendar day.
export const dayToDb = (iso) => DateTime.fromISO(iso, { zone: 'utc' }).toJSDate();
const dayFromDb = (date) => DateTime.fromJSDate(date, { zone: 'utc' }).toISODate();

const minutesOf = (time) => time.split(':').map(Number).reduce((h, m) => h * 60 + m);
const byTime = (a, b) => minutesOf(a.startTime) - minutesOf(b.startTime);

/** BlockedDate + BlockedTime between two studio days ("YYYY-MM-DD"), as the Sets availability.js reads. */
export async function closuresBetween(db, fromIso, toIso) {
  const where = { date: { gte: dayToDb(fromIso), lte: dayToDb(toIso) } };
  const [days, times] = await Promise.all([
    db.blockedDate.findMany({ where, select: { date: true, reason: true } }),
    db.blockedTime.findMany({ where, select: { date: true, startTime: true } }),
  ]);
  return {
    blocked: new Set(days.map((r) => dayFromDb(r.date))),
    reasons: new Map(days.map((r) => [dayFromDb(r.date), r.reason ?? null])),
    blockedTimes: new Set(times.map((r) => timeKey(dayFromDb(r.date), r.startTime))),
  };
}

const activeSlots = (db) =>
  db.availabilitySlot.findMany({ where: { active: true }, select: { weekday: true, startTime: true, label: true } });

/** Month view for the admin: state of each day (OPEN / PARTIAL / CLOSED / OFF). */
export async function scheduleOfMonth(db, month /* "YYYY-MM" */) {
  const start = DateTime.fromFormat(String(month ?? ''), 'yyyy-MM', { zone: STUDIO_ZONE });
  if (!start.isValid) throw new HttpError(400, 'month must look like 2026-12');
  const [slots, closures] = await Promise.all([
    activeSlots(db),
    closuresBetween(db, start.startOf('month').toISODate(), start.endOf('month').toISODate()),
  ]);
  return monthSchedule({ month: start, slots, ...closures }).map((d) => ({ ...d, reason: closures.reasons.get(d.date) ?? null }));
}

class AvailabilityModel {
  /** The 7 weekdays (0 = Sunday) with their times, open or not. */
  static async week() {
    const slots = await prisma.availabilitySlot.findMany({ select: { weekday: true, startTime: true, label: true, active: true } });
    return Array.from({ length: 7 }, (_, weekday) => {
      const times = slots.filter((s) => s.weekday === weekday).sort(byTime);
      return {
        weekday,
        open: times.some((t) => t.active),
        times: times.map(({ startTime, label }) => ({ startTime, label: label ?? null })),
      };
    });
  }

  /**
   * Replaces the whole week: [{ weekday, open, times: [{ startTime, label }] }].
   * Times that disappear are deleted; a closed weekday keeps its times with active = false.
   */
  static async saveWeek(days) {
    await prisma.$transaction(async (tx) => {
      for (const day of days) {
        const keep = day.times.map((t) => t.startTime);
        await tx.availabilitySlot.deleteMany({ where: { weekday: day.weekday, startTime: { notIn: keep } } });
        for (const t of day.times) {
          const data = { label: t.label || null, active: day.open };
          await tx.availabilitySlot.upsert({
            where: { weekday_startTime: { weekday: day.weekday, startTime: t.startTime } },
            update: data,
            create: { weekday: day.weekday, startTime: t.startTime, ...data },
          });
        }
      }
    });
    return this.week();
  }

  /**
   * Sets one day: closed all day (reason optional), or open with some of its times closed.
   * Body: { closed: boolean, reason?: string, closedTimes?: ["08:00"] }.
   */
  static async saveDay(date, { closed, reason, closedTimes = [] }) {
    const day = DateTime.fromISO(date, { zone: STUDIO_ZONE });
    if (!day.isValid || day.toISODate() !== date) throw new HttpError(400, 'date must look like 2026-12-06');
    const dbDate = dayToDb(date);
    await prisma.$transaction(async (tx) => {
      if (closed) {
        await tx.blockedDate.upsert({ where: { date: dbDate }, update: { reason: reason || null }, create: { date: dbDate, reason: reason || null } });
        await tx.blockedTime.deleteMany({ where: { date: dbDate } }); // the whole day covers them
      } else {
        await tx.blockedDate.deleteMany({ where: { date: dbDate } });
        await tx.blockedTime.deleteMany({ where: { date: dbDate, startTime: { notIn: closedTimes } } });
        if (closedTimes.length) {
          await tx.blockedTime.createMany({ data: closedTimes.map((startTime) => ({ date: dbDate, startTime })), skipDuplicates: true });
        }
      }
    });
    const days = await scheduleOfMonth(prisma, day.toFormat('yyyy-MM'));
    return days.find((d) => d.date === date);
  }
}

export default AvailabilityModel;
