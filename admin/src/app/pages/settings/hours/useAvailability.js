// Data of Settings → Business hours: the weekly hours and the month being looked at (state of each
// day + its bookings, from the Bookings calendar endpoint). Every change saves right away
// (like iOS Settings): the screen updates first and goes back if the server says no.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { saveDay, saveWeek, getWeek } from "services/availability";
import { getCalendar } from "services/bookings";
import { nowInStudio } from "utils/date";

const DONE = { CLOSED: "Day closed", PARTIAL: "Times closed", OPEN: "Day open" };

export function useWeek() {
  const [week, setWeek] = useState(null); // null = loading
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0); // bumps on every save, so the month reloads

  useEffect(() => {
    getWeek()
      .then(({ data }) => setWeek(data.data))
      .catch((e) => setError(e.message));
  }, []);

  /** Replaces one weekday ({ weekday, open, times }) and saves the week. */
  const update = useCallback(
    async (day, successText) => {
      const before = week;
      const next = week.map((d) => (d.weekday === day.weekday ? day : d));
      setWeek(next);
      setSaving(true);
      try {
        const { data } = await saveWeek(next);
        setWeek(data.data);
        setVersion((v) => v + 1);
        if (successText) toast.success(successText);
        return true;
      } catch (e) {
        setWeek(before);
        toast.error(e.message ?? "Could not save the hours");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [week],
  );

  return { week, error, saving, update, version };
}

export function useMonth(weekVersion) {
  const [month, setMonth] = useState(() => nowInStudio().toFormat("yyyy-LL"));
  const [data, setData] = useState(null); // { days: [...bookings by day], schedule: [...] }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (m) => {
    setLoading(true);
    setError(null);
    try {
      const { data: res } = await getCalendar(m);
      setData(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload when the month changes or the weekly hours were saved (open weekdays change).
  useEffect(() => {
    load(month);
  }, [month, weekVersion, load]);

  /** Saves one day and patches it into the month. Returns true when saved. */
  const updateDay = useCallback(async (date, body) => {
    try {
      const { data: res } = await saveDay(date, body);
      const day = res.data;
      setData((d) => d && { ...d, schedule: d.schedule.map((s) => (s.date === date ? { ...s, ...day } : s)) });
      toast.success(DONE[day.state] ?? "Day saved");
      return true;
    } catch (e) {
      toast.error(e.message ?? "Could not save the day");
      return false;
    }
  }, []);

  return { month, setMonth, data, loading, error, updateDay, reload: () => load(month) };
}
