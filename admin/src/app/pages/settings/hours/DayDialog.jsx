// Sheet of one day of the Days off calendar: open or close the whole day, or close single times.
// Closing never cancels a booking: the sheet lists the sessions already on that day.
import PropTypes from "prop-types";
import { useEffect, useState } from "react";

import { formatDate } from "utils/date";

import { Modal } from "../../services/Modal";
import { Field, inputClass } from "../../bookings/new/fields";
import { ActionButton, AlertNote } from "../../bookings/parts";
import { Toggle } from "../../galleries/parts";
import { dayLabel, timeLabel } from "./labels";

const MAX_REASON = 120;

/**
 * @param day      schedule entry { date, state, times, closedTimes, dayOff, reason }
 * @param bookings items of that day (GET /admin/bookings/calendar)
 * @param onSave   (date, { closed, reason, closedTimes }) → Promise<boolean>
 */
export function DayDialog({ day, bookings, onClose, onSave }) {
  const [open, setOpen] = useState(true);
  const [closedTimes, setClosedTimes] = useState([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!day) return;
    setOpen(!day.dayOff);
    setClosedTimes(day.closedTimes ?? []);
    setReason(day.reason ?? "");
  }, [day]);

  const show = Boolean(day);
  const times = day?.times ?? [];
  const everyTimeClosed = open && times.length > 0 && closedTimes.length === times.length;

  const toggleTime = (time, isOpen) =>
    setClosedTimes((list) => (isOpen ? list.filter((t) => t !== time) : [...list, time].sort()));

  const save = async () => {
    setBusy(true);
    const closed = !open || everyTimeClosed;
    const ok = await onSave(day.date, closed ? { closed: true, reason: reason.trim() || null } : { closed: false, closedTimes });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal show={show} onClose={onClose} busy={busy} title={day ? dayLabel(day.date) : ""} subtitle="Phoenix time">
      {day && (
        <div className="mt-6 space-y-5">
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 border-b border-line pb-3">
            <span className="text-body-l text-ink">Open this day</span>
            <Toggle checked={open} onChange={setOpen} label="Open this day" disabled={busy} />
          </label>

          {open ? (
            <div>
              <p className="field-label">Times</p>
              <ul className="mt-1 divide-y divide-line">
                {times.map((t) => {
                  const isOpen = !closedTimes.includes(t);
                  return (
                    <li key={t}>
                      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
                        <span className={isOpen ? "text-ink tabular-nums" : "text-ink-muted line-through tabular-nums"}>{timeLabel(t)}</span>
                        <Toggle checked={isOpen} onChange={(next) => toggleTime(t, next)} label={`Open at ${timeLabel(t)}`} disabled={busy} />
                      </label>
                    </li>
                  );
                })}
              </ul>
              {everyTimeClosed && <p className="mt-2 text-small text-ink-muted">With every time off, the whole day closes.</p>}
            </div>
          ) : (
            <Field label="Note" optional hint="Only you see it.">
              {(p) => (
                <input
                  {...p}
                  value={reason}
                  maxLength={MAX_REASON}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Vacation"
                  autoComplete="off"
                  className={inputClass}
                />
              )}
            </Field>
          )}

          {bookings.length > 0 && (
            <AlertNote>
              Already booked: {bookings.map((b) => `${b.client?.displayName ?? b.code} at ${formatDate(b.startsAt, "h:mm a")}`).join(" · ")}. Closing
              doesn’t cancel them.
            </AlertNote>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <ActionButton onClick={onClose} disabled={busy}>
              Cancel
            </ActionButton>
            <ActionButton solid onClick={save} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </ActionButton>
          </div>
        </div>
      )}
    </Modal>
  );
}

DayDialog.propTypes = {
  day: PropTypes.object,
  bookings: PropTypes.array,
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};
