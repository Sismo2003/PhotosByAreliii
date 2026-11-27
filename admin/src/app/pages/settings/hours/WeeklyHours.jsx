// Weekly hours: one row per weekday — switch to open or close it, its times as chips.
// Tap a chip to rename or remove it; "+ Add time" adds one. Closing a day keeps its times, so
// turning it back on brings them back. Turning on a day with no times asks for the first one.
import { PlusIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";
import { useState } from "react";

import { Skeleton } from "components/ui";

import { Toggle } from "../../galleries/parts";
import { byTime, timeLabel, WEEK_ORDER, weekdayName } from "./labels";
import { TimeDialog } from "./TimeDialog";

export function WeeklyHours({ week, saving, onChange }) {
  const [sheet, setSheet] = useState(null); // { weekday, editing: "HH:mm" | null, openOnSave }

  if (!week) return <WeeklyHoursSkeleton />;

  const dayOf = (weekday) => week.find((d) => d.weekday === weekday);
  const sheetDay = sheet && dayOf(sheet.weekday);
  const plural = (weekday) => `${weekdayName(weekday)}s`;

  const toggleDay = (day, open) => {
    if (open && day.times.length === 0) return setSheet({ weekday: day.weekday, editing: null, openOnSave: true });
    return onChange({ ...day, open }, open ? `${plural(day.weekday)} are open` : `${plural(day.weekday)} are closed`);
  };

  const saveTime = (time, previous) => {
    const others = sheetDay.times.filter((t) => t.startTime !== previous);
    const times = [...others, time].sort(byTime);
    const open = sheet.openOnSave ? true : sheetDay.open;
    const text = previous ? "Time saved" : `${timeLabel(time.startTime)} added to ${plural(sheetDay.weekday)}`;
    return onChange({ ...sheetDay, open, times }, text);
  };

  const removeTime = (startTime) => {
    const times = sheetDay.times.filter((t) => t.startTime !== startTime);
    return onChange({ ...sheetDay, times, open: times.length > 0 && sheetDay.open }, `${timeLabel(startTime)} removed`);
  };

  return (
    <>
      <ul className="border-t border-line">
        {WEEK_ORDER.map((weekday) => {
          const day = dayOf(weekday);
          return (
            <li key={weekday} className="flex items-start gap-4 border-b border-line py-3">
              <div className="flex min-h-11 w-28 shrink-0 items-center sm:w-32">
                <span className={clsx("text-body-l", day.open ? "text-ink" : "text-ink-muted")}>{weekdayName(weekday)}</span>
              </div>

              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {day.open ? (
                  <>
                    {day.times.map((t) => (
                      <button
                        key={t.startTime}
                        type="button"
                        onClick={() => setSheet({ weekday, editing: t.startTime })}
                        aria-label={`${timeLabel(t.startTime)}${t.label ? `, ${t.label}` : ""}. Edit`}
                        className="inline-flex min-h-11 items-center gap-2 border border-line-strong px-3 text-body text-ink transition-colors hover:border-ink"
                      >
                        <span className="tabular-nums">{timeLabel(t.startTime)}</span>
                        {t.label && <span className="text-small text-ink-muted italic">{t.label}</span>}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSheet({ weekday, editing: null })}
                      aria-label={`Add a time to ${plural(weekday)}`}
                      className="inline-flex min-h-11 items-center gap-1.5 border border-dashed border-line-strong px-3 caps text-ink-muted transition-colors hover:border-ink hover:text-ink"
                    >
                      <PlusIcon className="size-4" aria-hidden="true" />
                      Add time
                    </button>
                  </>
                ) : (
                  <span className="flex min-h-11 items-center text-ink-muted">Closed</span>
                )}
              </div>

              <div className="flex min-h-11 items-center">
                <Toggle
                  checked={day.open}
                  disabled={saving}
                  label={`Open on ${plural(weekday)}`}
                  onChange={(open) => toggleDay(day, open)}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <TimeDialog
        show={Boolean(sheet)}
        day={sheetDay}
        editing={sheet?.editing ?? null}
        busy={saving}
        onClose={() => setSheet(null)}
        onSave={saveTime}
        onRemove={removeTime}
      />
    </>
  );
}

function WeeklyHoursSkeleton() {
  return (
    <ul className="border-t border-line" aria-hidden="true">
      {WEEK_ORDER.map((w) => (
        <li key={w} className="flex items-center gap-4 border-b border-line py-3">
          <Skeleton className="h-5 w-24" />
          <div className="flex flex-1 gap-2">
            <Skeleton className="h-11 w-24" />
            <Skeleton className="h-11 w-24" />
          </div>
          <Skeleton className="h-7 w-12 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

WeeklyHours.propTypes = {
  week: PropTypes.array,
  saving: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
};
