// Cells of the Users table and the phone card. One row = one person who can sign in to the admin.
import clsx from "clsx";
import PropTypes from "prop-types";

import { formatDate, fromNow } from "utils/date";
import { formatPhone } from "utils/phone";

import { ToneTag } from "../../bookings/parts";
import { DOT_CLASS, accountLabel, presenceLabel } from "./labels";
import { useMinuteTick } from "./useMinuteTick";

const muted = (user) => user.status === "deactivated" && "opacity-60";

export function UserCell({ row }) {
  const u = row.original;
  return (
    <div className={clsx("min-w-0 max-w-sm", muted(u))}>
      <p className="text-body text-ink">
        {u.name || u.email}
        {u.isMe && <span className="ml-2 caps text-ink-muted">· You</span>}
      </p>
      <p className="mt-0.5 truncate text-small text-ink-muted">
        {u.email}
        {u.phone && ` · ${formatPhone(u.phone)}`}
      </p>
    </div>
  );
}

/** ● Online · ◐ Away · 12 min · ○ Last seen 2 hours ago — live (utils/presence.js). */
export function Presence({ user, className }) {
  useMinuteTick(); // "2 minutes ago" keeps moving
  const p = presenceLabel(user.presence);
  return (
    <span className={clsx("inline-flex items-center gap-2 text-small whitespace-nowrap text-ink", className)} title={p.title}>
      <span aria-hidden="true" className={clsx("size-2 shrink-0 rounded-full border", DOT_CLASS[p.dot])} />
      <span className={p.dot === "offline" ? "text-ink-muted" : undefined}>
        {p.label}
        {p.detail && <span className="text-ink-muted"> · {p.detail}</span>}
      </span>
    </span>
  );
}

export function PresenceCell({ row }) {
  return <Presence user={row.original} className={muted(row.original)} />;
}

export function AccountCell({ row }) {
  const a = accountLabel(row.original);
  return <ToneTag tone={a.tone}>{a.label}</ToneTag>;
}

export function LastLoginCell({ row }) {
  const at = row.original.lastLoginAt;
  if (!at) return <span className="text-small text-ink-muted">—</span>;
  return (
    <span className={clsx("text-small whitespace-nowrap text-ink", muted(row.original))} title={formatDate(at, "cccc, LLL d, yyyy · h:mm a")}>
      {fromNow(at)}
    </span>
  );
}

/** "Activity" opens the log modal without opening the row. */
export function ActionsCell({ row, table }) {
  const openActivity = table.options.meta?.openActivity;
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openActivity?.(row.original.id);
        }}
        className="caps min-h-11 px-2 text-ink-muted hover:text-ink"
      >
        Activity
      </button>
    </div>
  );
}

/** Phone: one stacked card per user. */
export function UserCard({ booking: u }) {
  const a = accountLabel(u);
  return (
    <div className={clsx("flex w-full flex-col gap-1.5", muted(u))}>
      <div className="flex items-center justify-between gap-3">
        <Presence user={u} />
        {u.status !== "active" && <ToneTag tone={a.tone}>{a.label}</ToneTag>}
      </div>
      <p className="text-body text-ink">
        {u.name || u.email}
        {u.isMe && <span className="ml-2 caps text-ink-muted">· You</span>}
      </p>
      <p className="truncate text-small text-ink-muted">{u.email}</p>
    </div>
  );
}

const rowProp = { row: PropTypes.shape({ original: PropTypes.object }) };
UserCell.propTypes = rowProp;
PresenceCell.propTypes = rowProp;
AccountCell.propTypes = rowProp;
LastLoginCell.propTypes = rowProp;
ActionsCell.propTypes = { ...rowProp, table: PropTypes.object };
Presence.propTypes = { user: PropTypes.object.isRequired, className: PropTypes.string };
UserCard.propTypes = { booking: PropTypes.object };
