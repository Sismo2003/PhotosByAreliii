// Keeps the Users list state in the URL (?q=sofia&status=invited,deactivated) so a reload lands on
// the same list. Same idea as email-templates/useTemplatesUrlState: URL → store on first render,
// store → URL afterwards with `replace`. Defaults are left out.
import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router";

import { useUsersStore } from "slices";

const list = (value) => (value ? value.split(",").filter(Boolean) : []);

export function useUsersUrlState() {
  const [params, setParams] = useSearchParams();
  const hydrated = useRef(false);
  if (!hydrated.current) {
    hydrated.current = true;
    if ([...params.keys()].length) {
      const status = list(params.get("status"));
      useUsersStore.setState({
        table: { globalFilter: params.get("q") ?? "", columnFilters: status.length ? [{ id: "status", value: status }] : [] },
        page: 1,
      });
    }
  }

  const { globalFilter, columnFilters } = useUsersStore((s) => s.table);

  useEffect(() => {
    const next = new URLSearchParams();
    if (globalFilter) next.set("q", globalFilter);
    const status = columnFilters.find((f) => f.id === "status")?.value;
    if (status?.length) next.set("status", status.join(","));
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [globalFilter, columnFilters, params, setParams]);
}
