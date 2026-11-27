// Sheet to add a weekly time to a day, or to rename / remove one (Weekly hours).
// Native time picker (wheel on iPad/iPhone), 15-minute steps like New booking.
import PropTypes from "prop-types";
import { useEffect, useState } from "react";

import { Modal } from "../../services/Modal";
import { Field, inputClass } from "../../bookings/new/fields";
import { ActionButton, AlertNote } from "../../bookings/parts";
import { timeLabel, weekdayName } from "./labels";

const MAX_LABEL = 40;

/**
 * @param day     { weekday, open, times } being edited
 * @param editing "HH:mm" of the time being edited, or null to add one
 * @param onSave  ({ startTime, label }, previousStartTime | null) → Promise<boolean>
 * @param onRemove (startTime) → Promise<boolean>
 */
export function TimeDialog({ show, day, editing, busy, onClose, onSave, onRemove }) {
  const current = day?.times.find((t) => t.startTime === editing);
  const [time, setTime] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!show) return;
    setTime(current?.startTime ?? "");
    setLabel(current?.label ?? "");
    setError(null);
  }, [show, current]);

  if (!day) return null;
  const plural = `${weekdayName(day.weekday)}s`;

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{2}:\d{2}$/.test(time)) return setError("Choose a time");
    if (time !== editing && day.times.some((t) => t.startTime === time)) {
      return setError(`${timeLabel(time)} is already on ${plural}`);
    }
    if (await onSave({ startTime: time, label: label.trim() || null }, editing)) onClose();
  };

  return (
    <Modal
      show={show}
      onClose={onClose}
      busy={busy}
      title={editing ? timeLabel(editing) : "Add a time"}
      subtitle={`Every ${weekdayName(day.weekday)} · Phoenix time`}
    >
      <form noValidate onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Start time" error={error}>
          {(p) => (
            <input
              {...p}
              type="time"
              step={900}
              value={time}
              autoFocus={!editing}
              onChange={(e) => {
                setTime(e.target.value);
                setError(null);
              }}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Label" optional hint="Clients see it next to the time, like “golden hour”.">
          {(p) => (
            <input
              {...p}
              value={label}
              maxLength={MAX_LABEL}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="golden hour"
              autoComplete="off"
              className={inputClass}
            />
          )}
        </Field>
        {editing && day.open && day.times.length === 1 && (
          <AlertNote>This is the only time on {plural}. Removing it closes {plural}.</AlertNote>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {editing ? (
            <ActionButton
              danger
              disabled={busy}
              onClick={async () => {
                if (await onRemove(editing)) onClose();
              }}
            >
              Remove time
            </ActionButton>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <ActionButton onClick={onClose} disabled={busy}>
              Cancel
            </ActionButton>
            <ActionButton solid type="submit" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save" : "Add"}
            </ActionButton>
          </div>
        </div>
      </form>
    </Modal>
  );
}

TimeDialog.propTypes = {
  show: PropTypes.bool.isRequired,
  day: PropTypes.object,
  editing: PropTypes.string,
  busy: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
};
