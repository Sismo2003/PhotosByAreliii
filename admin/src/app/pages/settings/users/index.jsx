// Settings → Users: the people who can sign in to the admin (clients never appear here). Who is
// online right now (utils/presence.js), add someone (they get an invite email), edit, deactivate, and
// each person's activity log. Table structure: skill admin-tables (Bookings shell, filters, island,
// phone cards, Skeleton). docs/api-users.md · docs/presencia.md
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";

import { Section } from "components/shared/layout/Section";
import { FacedtedFilter } from "components/shared/table/FacedtedFilter";
import { Button, Input } from "components/ui";
import { loadUsersThunk, useUsersStore } from "slices";

import { BookingsTable } from "../../bookings/BookingsTable";
import { ActionButton, AlertNote } from "../../bookings/parts";
import { ActivityDialog } from "./ActivityDialog";
import { UserCard } from "./cells";
import { STATUS_OPTIONS } from "./labels";
import { useRowsWithPresence } from "./useRowsWithPresence";
import { useUsersTable } from "./useUsersTable";
import { useUsersUrlState } from "./useUsersUrlState";
import { UserDialog } from "./UserDialog";

export default function Users() {
  useUsersUrlState();
  const { data, loading, error } = useUsersStore((s) => s.list);
  const rows = useRowsWithPresence(data);
  // `null` closed · "new" · a user id
  const [editing, setEditing] = useState(null);
  const [activityId, setActivityId] = useState(null);

  useEffect(() => {
    loadUsersThunk();
  }, []);

  const table = useUsersTable(rows, { openActivity: setActivityId });
  const filtered = table.getFilteredRowModel().rows.length;
  const isFiltered = table.getState().columnFilters.length > 0 || Boolean(table.getState().globalFilter);
  const byId = useMemo(() => Object.fromEntries(rows.map((u) => [u.id, u])), [rows]);
  const editingUser = editing && editing !== "new" ? byId[editing] : null;

  return (
    <div className="pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-xl text-small text-ink-muted">Everyone who can sign in to this admin.</p>
        <ActionButton solid onClick={() => setEditing("new")}>
          Add user
        </ActionButton>
      </div>

      {error && <AlertNote className="mt-4">{error}</AlertNote>}

      <Section className="mt-4">
        <div className="flex flex-wrap items-center gap-2 pt-2 pb-1 md:flex-nowrap">
          <Input
            value={table.getState().globalFilter ?? ""}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            prefix={<MagnifyingGlassIcon className="size-4 text-ink-muted" />}
            placeholder="Search users…"
            aria-label="Search users"
            classNames={{
              root: "shrink-0",
              input: "h-8 w-56 rounded-none border-0 border-b border-line bg-transparent px-0 text-small text-ink placeholder:text-ink-muted focus:border-ink focus:ring-0",
            }}
          />
          <FacedtedFilter column={table.getColumn("status")} title="Account" options={STATUS_OPTIONS} compact />
          <Button
            variant="flat"
            className={clsx("h-8 shrink-0 border border-line px-3 text-small text-ink-muted hover:text-ink", !isFiltered && "invisible")}
            onClick={() => {
              table.resetColumnFilters();
              table.setGlobalFilter("");
            }}
          >
            Reset filters
          </Button>
        </div>

        <BookingsTable
          table={table}
          onOpen={(id) => setEditing(id)}
          Card={UserCard}
          emptyText={isFiltered ? "No user matches." : "No users."}
          total={filtered}
          loading={loading}
        />
      </Section>

      <UserDialog
        show={editing !== null && (editing === "new" || Boolean(editingUser))}
        user={editingUser}
        onClose={() => setEditing(null)}
        onActivity={(id) => {
          setEditing(null);
          setActivityId(id);
        }}
      />
      <ActivityDialog user={activityId ? byId[activityId] ?? null : null} onClose={() => setActivityId(null)} />
    </div>
  );
}
