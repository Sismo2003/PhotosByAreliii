// 3 · When and where. Warns when another booking falls on the same studio day, shows the times
// open that day in Settings → Business hours (tap one to use it) and notes when Areli doesn't work that day.
// It never blocks: Areli can book any time by hand.
import PropTypes from "prop-types";
import { useEffect, useState } from "react";

import { getCalendar } from "services/bookings";
import { formatDate } from "utils/date";

import { timeLabel } from "../../settings/hours/labels";

import { ChoiceGroup, AlertNote } from "../parts";
import { Field, FormSection, inputClass } from "./fields";
import { LOCATION_KINDS } from "./options";
import { todayInput } from "./pricing";

function useSameDay(date) {
  const [items, setItems] = useState([]);
  const [schedule, setSchedule] = useState(null);
  useEffect(() => {
    if (!date) return undefined;
    let live = true;
    getCalendar(date.slice(0, 7))
      .then(({ data }) => {
        const day = (data.data?.days ?? []).find((d) => d.date === date);
        if (!live) return;
        setItems(day?.items ?? []);
        setSchedule((data.data?.schedule ?? []).find((d) => d.date === date) ?? null);
      })
      .catch(() => {
        if (!live) return;
        setItems([]);
        setSchedule(null);
      });
    return () => {
      live = false;
    };
  }, [date]);
  return date ? { items, schedule } : { items: [], schedule: null };
}

export function WhenWhereSection({ v, set, errors }) {
  const { items: sameDay, schedule } = useSameDay(v.date);
  const working = schedule && !["OFF", "CLOSED"].includes(schedule.state);
  const openTimes = working ? schedule.times.filter((t) => !schedule.closedTimes.includes(t)) : [];
  return (
    <FormSection n={3} title="When and where" hint="Times are Phoenix time." id="when">
      <Field label="Date" error={errors.date}>
        {(p) => <input {...p} type="date" min={todayInput()} value={v.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} />}
      </Field>
      <Field label="Start time" error={errors.time}>
        {(p) => <input {...p} type="time" step={900} value={v.time} onChange={(e) => set({ time: e.target.value })} className={inputClass} />}
      </Field>

      {schedule && (
        <div className="sm:col-span-2">
          {working ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-small text-ink-muted">Open that day:</span>
              {openTimes.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={v.time === t}
                  onClick={() => set({ time: t })}
                  className={
                    v.time === t
                      ? "inline-flex min-h-11 items-center border border-ink bg-ink px-3 text-small text-on-ink tabular-nums"
                      : "inline-flex min-h-11 items-center border border-line-strong px-3 text-small text-ink tabular-nums hover:border-ink"
                  }
                >
                  {timeLabel(t)}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-small text-ink-muted">
              {schedule.state === "CLOSED" ? "This day is closed" : "Not a work day"} in Business hours. You can still book it.
            </p>
          )}
        </div>
      )}

      {sameDay.length > 0 && (
        <AlertNote className="sm:col-span-2">
          Already that day:{" "}
          {sameDay.map((b) => `${b.client?.displayName ?? b.code} at ${formatDate(b.startsAt, "h:mm a")}`).join(" · ")}. Check
          travel time.
        </AlertNote>
      )}

      <div className="sm:col-span-2">
        <ChoiceGroup
          label="Location"
          options={LOCATION_KINDS}
          value={v.locationKind}
          onChange={(value) => set({ locationKind: value })}
        />
        {errors.locationKind && <p role="alert" className="mt-1 text-small text-alert">{errors.locationKind}</p>}
      </div>
      <Field label="Place" error={errors.locationName} hint="Lost Dutchman State Park, ASU Tempe campus…">
        {(p) => <input {...p} value={v.locationName} onChange={(e) => set({ locationName: e.target.value })} className={inputClass} />}
      </Field>
      <Field label="Address" optional>
        {(p) => <input {...p} value={v.locationAddress} onChange={(e) => set({ locationAddress: e.target.value })} className={inputClass} />}
      </Field>
      <Field label="Travel fee ($)" error={errors.travelFee} hint="Only if the place is farther than the free miles." optional>
        {(p) => <input {...p} inputMode="decimal" value={v.travelFee} onChange={(e) => set({ travelFee: e.target.value })} placeholder="0" className={inputClass} />}
      </Field>
    </FormSection>
  );
}

WhenWhereSection.propTypes = { v: PropTypes.object, set: PropTypes.func, errors: PropTypes.object };
