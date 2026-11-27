// Gmail's message list. Toolbar: select-all checkbox, Refresh (or, with a selection, Archive ·
// Report spam · Delete · Mark as read/unread), and "1–50 of 230" with Newer / Older on the right.
// Rows: checkbox · star · sender · subject — snippet · 📎 · date. Unread rows are bold on white,
// read rows sit on grey; hovering a row swaps the date for Archive / Delete / Mark as read.
// (Gmail's own layout on purpose, not the admin table shell — see docs/mail.md.)
import { ArrowPathIcon, ArrowUturnLeftIcon, ChevronLeftIcon, ChevronRightIcon, PaperClipIcon } from "@heroicons/react/24/outline";
import { StarIcon as StarSolid } from "@heroicons/react/24/solid";
import { StarIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";

import { Skeleton } from "components/ui";

import { selectionActions } from "./actions";
import { emptyText, initial, listDate, personName, subjectOrNone } from "./format";

export function MessageList({ folder, q, data, loading, refreshing, fresh = [], me, selected, onSelect, onOpen, onAction, onRefresh, onPage }) {
  const items = data?.items ?? [];
  const chosen = items.filter((m) => selected.includes(m.uid));
  const allChecked = items.length > 0 && chosen.length === items.length;
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0;
  const showTo = folder === "sent" || folder === "drafts";

  return (
    <div className="min-w-0 flex-1">
      <div className="flex min-h-12 items-center gap-1 border-b border-line">
        <label className="flex size-11 cursor-pointer items-center justify-center" title="Select">
          <input
            type="checkbox"
            checked={allChecked}
            ref={(el) => el && (el.indeterminate = chosen.length > 0 && !allChecked)}
            onChange={() => onSelect(allChecked ? [] : items.map((m) => m.uid))}
            aria-label="Select all"
            className="size-4 accent-current text-ink"
          />
        </label>
        {chosen.length > 0 ? (
          selectionActions(folder, chosen).map((a) => (
            <ToolButton key={a.action} label={a.label} Icon={a.Icon} text={a.text} onClick={() => onAction(a.action, chosen.map((m) => m.uid))} />
          ))
        ) : (
          <ToolButton label="Refresh" Icon={ArrowPathIcon} onClick={onRefresh} spin={refreshing} />
        )}
        <div className="ml-auto flex items-center gap-1 text-small text-ink-muted">
          {data && data.total > 0 && (
            <span className="hidden px-2 tabular-nums sm:inline">
              {from.toLocaleString()}–{to.toLocaleString()} of {data.total.toLocaleString()}
            </span>
          )}
          <ToolButton label="Newer" Icon={ChevronLeftIcon} disabled={!data || data.page <= 1} onClick={() => onPage(data.page - 1)} />
          <ToolButton label="Older" Icon={ChevronRightIcon} disabled={!data || to >= data.total} onClick={() => onPage(data.page + 1)} />
        </div>
      </div>

      {loading ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <p className="py-16 text-center text-ink-muted">{emptyText(folder, q)}</p>
      ) : (
        <ul>
          {items.map((m) => (
            <Row
              key={m.uid}
              m={m}
              me={me}
              showTo={showTo}
              folder={folder}
              arrived={fresh.includes(m.uid)}
              checked={selected.includes(m.uid)}
              onCheck={() => onSelect(selected.includes(m.uid) ? selected.filter((u) => u !== m.uid) : [...selected, m.uid])}
              onOpen={() => onOpen(m)}
              onAction={(action) => onAction(action, [m.uid])}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ m, me, showTo, folder, arrived, checked, onCheck, onOpen, onAction }) {
  const people = showTo ? `To: ${(m.to ?? []).map((p) => personName(p, me)).join(", ")}` : personName(m.from, me);
  const unread = !m.seen;
  const quick = selectionActions(folder, [m]).filter((a) => a.action !== "spam" && !a.text);
  return (
    <li
      className={clsx(
        "group relative border-b border-line transition-[background-color,box-shadow] duration-300 hover:z-10 hover:shadow-soft dark:hover:shadow-none",
        arrived && "mail-row-in",
        unread ? "bg-paper" : "bg-paper-alt",
        checked && "bg-line",
      )}
    >
      {/* Phone: Gmail's mobile row — avatar, sender + date, subject, snippet, star */}
      <div className="flex gap-3 px-2 py-3 sm:hidden">
        <button
          type="button"
          onClick={onCheck}
          aria-pressed={checked}
          aria-label={checked ? "Unselect" : "Select"}
          className={clsx("flex size-10 shrink-0 items-center justify-center rounded-full text-body", checked ? "bg-ink text-on-ink" : "bg-line text-ink")}
        >
          {checked ? "✓" : initial(showTo ? m.to?.[0] : m.from)}
        </button>
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <span className="flex items-baseline justify-between gap-2">
            <span className={clsx("truncate text-body", unread ? "font-semibold text-ink" : "text-ink")}>{people}</span>
            <span className={clsx("shrink-0 text-tiny", unread ? "font-semibold text-ink" : "text-ink-muted")}>{listDate(m.date)}</span>
          </span>
          <span className={clsx("block truncate text-small", unread ? "font-semibold text-ink" : "text-ink")}>{subjectOrNone(m.subject)}</span>
          <span className="block truncate text-small text-ink-muted">{m.snippet}</span>
        </button>
        <Star flagged={m.flagged} onToggle={() => onAction(m.flagged ? "unstar" : "star")} />
      </div>

      {/* Tablet / desktop: Gmail's one-line row */}
      <div className="hidden min-h-11 items-center sm:flex">
        <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center">
          <input type="checkbox" checked={checked} onChange={onCheck} aria-label="Select" className="size-4 accent-current text-ink" />
        </label>
        <Star flagged={m.flagged} onToggle={() => onAction(m.flagged ? "unstar" : "star")} />
        <button type="button" onClick={onOpen} className="flex min-h-11 min-w-0 flex-1 items-center gap-4 pr-3 text-left">
          <span className={clsx("w-40 shrink-0 truncate text-body lg:w-48", unread ? "font-semibold text-ink" : "text-ink")}>
            {people}
            {m.client && <span className="ml-1.5 text-tiny font-normal text-ink-muted">· Client</span>}
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-1 truncate text-body">
            {m.answered && <ArrowUturnLeftIcon className="size-4 shrink-0 text-ink-muted" aria-label="Replied" />}
            <span className={clsx("truncate", unread ? "font-semibold text-ink" : "text-ink")}>
              {subjectOrNone(m.subject)}
              {m.snippet && <span className="font-normal text-ink-muted"> - {m.snippet}</span>}
            </span>
          </span>
          {m.attachments && <PaperClipIcon className="size-4 shrink-0 text-ink-muted" aria-label="Has attachment" />}
          <span className={clsx("w-16 shrink-0 text-right text-small group-hover:invisible", unread ? "font-semibold text-ink" : "text-ink-muted")}>{listDate(m.date)}</span>
        </button>
        {/* Hover actions, where the date was */}
        <div className="invisible absolute right-2 flex items-center group-hover:visible">
          {quick.map((a) => (
            <ToolButton key={a.action} label={a.label} Icon={a.Icon} onClick={() => onAction(a.action)} small />
          ))}
        </div>
      </div>
    </li>
  );
}

function Star({ flagged, onToggle }) {
  const Icon = flagged ? StarSolid : StarIcon;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={flagged}
      aria-label={flagged ? "Starred" : "Not starred"}
      title={flagged ? "Starred" : "Not starred"}
      className="flex size-10 shrink-0 items-center justify-center text-ink-muted hover:text-ink"
    >
      <Icon className={clsx("size-5", flagged && "text-warning")} />
    </button>
  );
}

export function ToolButton({ label, Icon, onClick, disabled, text, spin, small }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex items-center justify-center text-ink-muted transition-colors hover:text-ink disabled:cursor-default disabled:opacity-30",
        text ? "min-h-11 gap-2 px-3 text-small" : small ? "size-9" : "size-11",
      )}
    >
      <Icon className={clsx("size-5", spin && "animate-spin")} aria-hidden="true" />
      {text && <span>{label}</span>}
    </button>
  );
}

function ListSkeleton() {
  return (
    <ul aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <li key={i} className="flex min-h-11 items-center gap-4 border-b border-line px-3 py-3">
          <Skeleton className="hidden size-4 sm:block" />
          <Skeleton className="size-10 rounded-full sm:hidden" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-12" />
        </li>
      ))}
    </ul>
  );
}

MessageList.propTypes = {
  folder: PropTypes.string.isRequired,
  q: PropTypes.string,
  data: PropTypes.object,
  loading: PropTypes.bool,
  refreshing: PropTypes.bool,
  fresh: PropTypes.array,
  me: PropTypes.string,
  selected: PropTypes.array.isRequired,
  onSelect: PropTypes.func.isRequired,
  onOpen: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
  onPage: PropTypes.func.isRequired,
};
Row.propTypes = {
  m: PropTypes.object,
  me: PropTypes.string,
  showTo: PropTypes.bool,
  folder: PropTypes.string,
  arrived: PropTypes.bool,
  checked: PropTypes.bool,
  onCheck: PropTypes.func,
  onOpen: PropTypes.func,
  onAction: PropTypes.func,
};
Star.propTypes = { flagged: PropTypes.bool, onToggle: PropTypes.func };
ToolButton.propTypes = {
  label: PropTypes.string,
  Icon: PropTypes.elementType,
  onClick: PropTypes.func,
  disabled: PropTypes.bool,
  text: PropTypes.bool,
  spin: PropTypes.bool,
  small: PropTypes.bool,
};
