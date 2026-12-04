// Columns of the Users table. Cells live in cells.jsx. Client-side: a studio has a handful of admins.
import { createColumnHelper } from "@tanstack/react-table";

import { AccountCell, ActionsCell, LastLoginCell, PresenceCell, UserCell } from "./cells";

const columnHelper = createColumnHelper();

// Multi-select filter for FacedtedFilter (stores [value, …]).
const arrIncludesSome = (row, columnId, value) => !value?.length || value.includes(String(row.getValue(columnId)));

const PRESENCE_ORDER = { online: 0, away: 1, offline: 2 };

export const columns = [
  columnHelper.accessor((row) => [row.name, row.email, row.username, row.phone].filter(Boolean).join(" "), {
    id: "user",
    header: "User",
    cell: UserCell,
    sortingFn: (a, b) => (a.original.name ?? a.original.email).localeCompare(b.original.name ?? b.original.email),
  }),
  columnHelper.accessor((row) => row.presence?.status ?? "offline", {
    id: "presence",
    header: "Online",
    cell: PresenceCell,
    enableGlobalFilter: false,
    // Online first, then away, then the most recently seen.
    sortingFn: (a, b) =>
      PRESENCE_ORDER[a.getValue("presence")] - PRESENCE_ORDER[b.getValue("presence")] ||
      String(b.original.presence?.lastSeenAt ?? "").localeCompare(String(a.original.presence?.lastSeenAt ?? "")),
  }),
  columnHelper.accessor("status", {
    id: "status",
    header: "Account",
    cell: AccountCell,
    filterFn: arrIncludesSome,
    enableGlobalFilter: false,
    enableSorting: false,
  }),
  columnHelper.accessor((row) => row.lastLoginAt ?? "", {
    id: "lastLogin",
    header: "Last sign-in",
    cell: LastLoginCell,
    enableGlobalFilter: false,
  }),
  columnHelper.display({ id: "actions", header: "", cell: ActionsCell }),
];
