// TanStack table of Settings → Users (client-side: a studio has a handful of admins). Search and the
// Account filter live in the store and in the URL (useUsersUrlState.js).
import {
  getCoreRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";

import { useUsersStore } from "slices";
import { fuzzyFilter } from "utils/react-table/fuzzyFilter";

import { columns } from "./columns";

export function useUsersTable(rows, { openActivity }) {
  const { globalFilter, columnFilters } = useUsersStore((s) => s.table);
  const setTable = useUsersStore((s) => s.setTable);
  const page = useUsersStore((s) => s.page);
  const pageSize = useUsersStore((s) => s.pageSize);
  const setPage = useUsersStore((s) => s.setPage);
  const setPageSize = useUsersStore((s) => s.setPageSize);
  const [sorting, setSorting] = useState([]);
  const pagination = useMemo(() => ({ pageIndex: page - 1, pageSize }), [page, pageSize]);

  return useReactTable({
    data: rows,
    columns,
    getRowId: (row) => String(row.id),
    state: { globalFilter, columnFilters, pagination, sorting },
    meta: { openActivity },
    filterFns: { fuzzy: fuzzyFilter },
    globalFilterFn: fuzzyFilter,
    onGlobalFilterChange: (u) => setTable("globalFilter", u),
    onColumnFiltersChange: (u) => setTable("columnFilters", u),
    onSortingChange: setSorting,
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(pagination) : updater;
      if (next.pageSize !== pageSize) setPageSize(next.pageSize);
      else setPage(next.pageIndex + 1);
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    autoResetPageIndex: false,
  });
}
