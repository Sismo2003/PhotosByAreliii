// Days off: month calendar of the days Areli works. Tap a day to close it, or to close some of
// its times. Days with no weekly hours are greyed out (change them in Weekly hours); past days
// can't be changed. Same calendar look as Bookings and /book (closed = struck through).
import clsx from "clsx";
import { DateTime } from "luxon";
import PropTypes from "prop-types";
import { useMemo, useState } from "react";

import { Skeleton } from "components/ui";
import { STUDIO_ZONE, nowInStudio } from "utils/date";

import { DayDialog } from "./DayDialog";
import { DAY_STATES, weekdayName, WEEK_ORDER } from "./labels";

const monthStart = (month) => DateTime.fromISO(`${month}-01`, { zone: STUDIO_ZONE });

export function DaysOff({ month, onMonthChange, data, loading, error, onSaveDay, onRetry }) {
  const [picked, setPicked] = useState(null); // "YYYY-MM-DD"
  const first = monthStart(month);
  const today = nowInStudio();
  const todayIso = today.toISODate();
  const canGoBack = first > today.startOf("month");

  const schedule = useMemo(() => new Map((data?.schedule ?? []).map((d) => [d.date, d])), [data]);
  const bookingsOn = (date) => (data?.days ?? []).find((d) => d.date === date)?.items ?? [];
  const lead = first.weekday % 7; // Sunday first

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-title text-ink">{first.toFormat("LLLL yyyy")}</h3>
        <div className="flex items-center gap-1">
          <NavButton label="Previous month" disabled={!canGoBack} onClick={() => onMonthChange(first.minus({ months: 1 }).toFormat("yyyy-LL"))}>
            ←
          </NavButton>
          <NavButton label="Next month" onClick={() => onMonthChange(first.plus({ months: 1 }).toFormat("yyyy-LL"))}>
            →
          </NavButton>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 border-b border-line">
        {WEEK_ORDER.map((w) => (
          <span key={w} className="py-2 text-center caps text-ink-muted">
            {weekdayName(w, "short")}
          </span>
        ))}
      </div>

      {error ? (
        <p className="py-10 text-center text-ink-muted">
          {error}{" "}
          <button type="button" onClick={onRetry} className="underline underline-offset-4 hover:text-ink">
            Try again
          </button>
        </p>
      ) : (
        <div className="mt-2 grid grid-cols-7 gap-1" aria-busy={loading}>
          {Array.from({ length: lead }, (_, i) => (
            <span key={`lead-${i}`} aria-hidden="true" />
          ))}
          {Array.from({ length: first.daysInMonth }, (_, i) => {
            const dt = first.plus({ days: i });
            const iso = dt.toISODate();
            if (loading && !schedule.has(iso)) return <Skeleton key={iso} className="h-12 sm:h-14" />;
            const day = schedule.get(iso);
            return (
              <DayButton
                key={iso}
                dt={dt}
                state={day?.state ?? "OFF"}
                isToday={iso === todayIso}
                isPast={iso < todayIso}
                booked={bookingsOn(iso).length}
                onPick={() => setPicked(iso)}
              />
            );
          })}
        </div>
      )}

      <Legend />

      <DayDialog
        day={picked ? schedule.get(picked) : null}
        bookings={picked ? bookingsOn(picked) : []}
        onClose={() => setPicked(null)}
        onSave={onSaveDay}
      />
    </div>
  );
}

function DayButton({ dt, state, isToday, isPast, booked, onPick }) {
  const off = state === "OFF";
  const closed = state === "CLOSED";
  const disabled = off || isPast;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-label={`${dt.toFormat("cccc, LLLL d")}: ${DAY_STATES[state]}${booked ? `, ${booked} booked` : ""}`}
      className={clsx(
        "relative flex h-12 flex-col items-center justify-center text-body transition-colors sm:h-14",
        off && "text-line-strong",
        !off && closed && "bg-paper-alt text-ink-muted line-through",
        !off && !closed && "border border-line text-ink",
        !disabled && "hover:border-ink",
        !disabled && closed && "border border-transparent",
        isPast && !off && "opacity-40",
        disabled && "cursor-default",
      )}
    >
      <span className={clsx("tabular-nums", isToday && "underline decoration-1 underline-offset-4")}>{dt.day}</span>
      {state === "PARTIAL" && <span aria-hidden="true" className="absolute bottom-1.5 h-px w-4 bg-ink" />}
    </button>
  );
}

function Legend() {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-small text-ink-muted">
      <li className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="inline-block size-4 border border-line" />
        {DAY_STATES.OPEN}
      </li>
      <li className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="relative inline-block size-4 border border-line">
          <span className="absolute inset-x-1 bottom-0.5 h-px bg-ink" />
        </span>
        {DAY_STATES.PARTIAL}
      </li>
      <li className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="inline-block size-4 bg-paper-alt" />
        {DAY_STATES.CLOSED}
      </li>
    </ul>
  );
}

function NavButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 min-w-11 px-2 caps text-ink-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}

DaysOff.propTypes = {
  month: PropTypes.string.isRequired,
  onMonthChange: PropTypes.func.isRequired,
  data: PropTypes.object,
  loading: PropTypes.bool,
  error: PropTypes.string,
  onSaveDay: PropTypes.func.isRequired,
  onRetry: PropTypes.func,
};
DayButton.propTypes = {
  dt: PropTypes.object,
  state: PropTypes.string,
  isToday: PropTypes.bool,
  isPast: PropTypes.bool,
  booked: PropTypes.number,
  onPick: PropTypes.func,
};
NavButton.propTypes = { label: PropTypes.string, disabled: PropTypes.bool, onClick: PropTypes.func, children: PropTypes.node };
