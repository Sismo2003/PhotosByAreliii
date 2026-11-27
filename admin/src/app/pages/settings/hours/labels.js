// Shared words and formatters of Settings → Business hours. Times travel as "HH:mm" studio time.
import { DateTime, Info } from "luxon";

import { STUDIO_ZONE } from "utils/date";

/** 0 = Sunday … 6 = Saturday, like AvailabilitySlot.weekday. Luxon's list starts on Monday. */
export const weekdayName = (weekday, length = "long") => Info.weekdays(length)[(weekday + 6) % 7];

/** Sunday first, like the Bookings calendar and /book. */
export const WEEK_ORDER = [0, 1, 2, 3, 4, 5, 6];

/** "17:15" → "5:15 PM". */
export const timeLabel = (time) => DateTime.fromFormat(time, "HH:mm", { zone: STUDIO_ZONE }).toFormat("h:mm a");

/** "2026-12-05" → "Saturday, December 5". */
export const dayLabel = (iso) => DateTime.fromISO(iso, { zone: STUDIO_ZONE }).toFormat("cccc, LLLL d");

const minutesOf = (time) => time.split(":").map(Number).reduce((h, m) => h * 60 + m);
export const byTime = (a, b) => minutesOf(a.startTime ?? a) - minutesOf(b.startTime ?? b);

/** Day states sent by GET /admin/bookings/calendar (`schedule`). */
export const DAY_STATES = {
  OPEN: "Open",
  PARTIAL: "Some times closed",
  CLOSED: "Closed",
  OFF: "Not a work day",
};
