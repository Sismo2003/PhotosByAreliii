// Users rows with the live presence merged in: the stream (utils/presence.js) is newer than the list.
import { useMemo } from "react";

import { useUsersStore } from "slices";

export function useRowsWithPresence(users) {
  const presence = useUsersStore((s) => s.presence);
  return useMemo(
    () => (users ?? []).map((u) => (u.status === "deactivated" || !presence[u.id] ? u : { ...u, presence: presence[u.id] })),
    [users, presence],
  );
}
