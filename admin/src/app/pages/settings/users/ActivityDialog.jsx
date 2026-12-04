// The activity log of one user (Settings → Users → Activity): everything they did in the admin,
// newest first, grouped by day in studio time. Sign-ins show the device and IP. 25 at a time.
import clsx from "clsx";
import PropTypes from "prop-types";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Link } from "react-router";

import { Skeleton } from "components/ui";
import { getUserActivity } from "services/users";
import { formatDate, nowInStudio, toStudio } from "utils/date";

import { ActionButton, AlertNote } from "../../bookings/parts";
import { Presence } from "./cells";
import { Modal } from "./Modal";

const PAGE_SIZE = 25;
const TARGET_PATH = { booking: (id) => `/bookings/${id}`, client: (id) => `/clients/${id}`, gallery: (id) => `/galleries/${id}` };

/** "Today" · "Yesterday" · "Monday, November 30". */
function dayLabel(iso) {
  const day = toStudio(iso)?.startOf("day");
  const today = nowInStudio().startOf("day");
  if (!day) return "";
  if (+day === +today) return "Today";
  if (+day === +today.minus({ days: 1 })) return "Yesterday";
  return day.toFormat(day.year === today.year ? "cccc, LLLL d" : "cccc, LLLL d, yyyy");
}

export function ActivityDialog({ user, onClose }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(
    async (nextPage) => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await getUserActivity(user.id, { page: nextPage, pageSize: PAGE_SIZE });
        setRows((prev) => (nextPage === 1 ? data.data.rows : [...prev, ...data.data.rows]));
        setTotal(data.data.total);
        setPage(nextPage);
      } catch (err) {
        setError(err.message ?? "Could not load the activity");
      } finally {
        setLoading(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    if (!user) return;
    setRows([]);
    setTotal(null);
    load(1);
  }, [user, load]);

  const first = loading && rows.length === 0;

  return (
    <Modal
      show={Boolean(user)}
      onClose={onClose}
      wide
      title={user ? `Activity · ${user.name || user.email}` : "Activity"}
      subtitle={user && <Presence user={user} />}
    >
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto" aria-busy={first || undefined}>
        {error && <AlertNote className="mb-4">{error}</AlertNote>}

        {first && (
          <ul className="space-y-0">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex gap-4 border-t border-line py-3">
                <Skeleton className="h-4 w-16 shrink-0 rounded" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-3/4 rounded" />
                  <Skeleton className="mt-1.5 h-3 w-1/3 rounded" />
                </div>
              </li>
            ))}
          </ul>
        )}

        {!first && total === 0 && <p className="border-t border-line py-10 text-center text-ink-muted">Nothing yet.</p>}

        {rows.length > 0 && (
          <ol>
            {rows.map((e, i) => {
              const newDay = i === 0 || dayLabel(e.createdAt) !== dayLabel(rows[i - 1].createdAt);
              return (
                <Fragment key={e.id}>
                  {newDay && <li className="caps sticky top-0 z-10 bg-paper pt-4 pb-2 text-ink-muted first:pt-0">{dayLabel(e.createdAt)}</li>}
                  <li className={clsx("flex gap-4 border-t border-line py-3")}>
                    <time dateTime={e.createdAt} title={formatDate(e.createdAt, "cccc, LLL d, yyyy · h:mm:ss a")} className="w-16 shrink-0 text-small whitespace-nowrap text-ink-muted">
                      {formatDate(e.createdAt, "h:mm a")}
                    </time>
                    <div className="min-w-0">
                      <p className="text-body text-ink">{e.message}</p>
                      {(e.device || e.ip || e.target) && (
                        <p className="mt-0.5 text-small text-ink-muted">
                          {[e.device, e.ip].filter(Boolean).join(" · ")}
                          {e.target && (
                            <Link to={TARGET_PATH[e.target.kind](e.target.id)} onClick={onClose} className="underline decoration-line-strong underline-offset-2 hover:text-ink">
                              {e.target.label}
                            </Link>
                          )}
                        </p>
                      )}
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}

        {total !== null && rows.length < total && (
          <div className="border-t border-line pt-4">
            <ActionButton disabled={loading} onClick={() => load(page + 1)}>
              {loading ? "Loading…" : `Show more (${total - rows.length})`}
            </ActionButton>
          </div>
        )}
      </div>
    </Modal>
  );
}

ActivityDialog.propTypes = { user: PropTypes.object, onClose: PropTypes.func.isRequired };
