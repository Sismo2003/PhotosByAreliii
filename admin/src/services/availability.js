// Availability API — docs/api-availability.md. Under /api/admin/availability (requireAdmin).
// Times are "HH:mm" in studio time (America/Phoenix); days are "YYYY-MM-DD" studio days.
// The month view (state of each day + its bookings) comes from getCalendar in services/bookings.
import axios from "utils/axios";

const BASE = "/admin/availability";

/** The 7 weekdays (0 = Sunday): { weekday, open, times: [{ startTime, label }] }. */
export const getWeek = () => axios.get(`${BASE}/week`);

/** Replaces the whole week (same shape as getWeek). */
export const saveWeek = (days) => axios.put(`${BASE}/week`, { days });

/** One day: { closed, reason?, closedTimes? } → that day's new state. */
export const saveDay = (date, body) => axios.put(`${BASE}/days/${date}`, body);
