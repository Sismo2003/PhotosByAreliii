// Import Dependencies
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

// Local Imports
import axios from "utils/axios";

// ----------------------------------------------------------------------

// Small counters next to nav items: requests to confirm (Bookings) and unread mail in the
// Hostinger Inbox (Mail, read live — docs/mail.md). GET /api/admin/summary → { requests, unreadMail }.
// Refreshed on every page change and once a minute while the tab is visible; when unread mail goes
// up (a client replied), a toast says so wherever Areli is in the admin.

const POLL_MS = 60_000;

export function useSidebarCounters() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [counters, setCounters] = useState(null);
  const lastUnread = useRef(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      axios
        .get("/admin/summary")
        .then(({ data }) => {
          if (!alive) return;
          const next = data.data;
          const before = lastUnread.current;
          if (before !== null && next.unreadMail != null && next.unreadMail > before && !pathname.startsWith("/mail")) {
            toast("You have new mail", { action: { label: "View", onClick: () => navigate("/mail") } });
          }
          if (next.unreadMail != null) lastUnread.current = next.unreadMail;
          setCounters(next);
        })
        .catch(() => alive && setCounters(null));

    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [pathname, navigate]);

  return counters;
}
