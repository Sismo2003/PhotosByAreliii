// Import Dependencies
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

// Local Imports
import { useAutoRefresh } from "hooks/useAutoRefresh";
import axios from "utils/axios";

// ----------------------------------------------------------------------

// Small counters next to nav items: requests to confirm (Bookings) and unread mail in the
// Hostinger Inbox (Mail, read live — docs/mail.md). GET /api/admin/summary → { requests, unreadMail }.
// Refreshed on every page change, once a minute while the tab is visible and on coming back to it;
// when unread mail goes up (a client replied), a toast says so wherever Areli is in the admin.

const POLL_MS = 60_000;

export function useSidebarCounters() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [counters, setCounters] = useState(null);
  const lastUnread = useRef(null);

  const load = useCallback(
    () =>
      axios
        .get("/admin/summary")
        .then(({ data }) => {
          const next = data.data;
          const before = lastUnread.current;
          if (before !== null && next.unreadMail != null && next.unreadMail > before && !pathname.startsWith("/mail")) {
            toast("You have new mail", { action: { label: "View", onClick: () => navigate("/mail") } });
          }
          if (next.unreadMail != null) lastUnread.current = next.unreadMail;
          setCounters(next);
        })
        .catch(() => setCounters(null)),
    [pathname, navigate],
  );

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, POLL_MS);

  return counters;
}
