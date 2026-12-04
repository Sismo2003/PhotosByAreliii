// Words and tones of Settings → Users (account status and online status).
import { formatDate, fromNow, nowInStudio, toStudio } from "utils/date";

/** Account status → label + ToneTag tone (bookings/labels TONE_*). "Invited" with no live link = expired. */
export function accountLabel(user) {
  if (user.status === "deactivated") return { label: "Deactivated", tone: "muted" };
  if (user.status === "invited") return user.inviteExpiresAt ? { label: "Invited", tone: "pending" } : { label: "Invite expired", tone: "alert" };
  return { label: "Active", tone: "done" };
}

export const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "invited", label: "Invited" },
  { value: "deactivated", label: "Deactivated" },
];

/**
 * Online status → { label, detail, title, dot }.
 *   Online · Away · 12 min · Last seen 2 hours ago · Never signed in
 * `title` = the exact moment, in studio time, for the hover.
 */
export function presenceLabel(presence, { neverSeen = "Not signed in yet" } = {}) {
  const p = presence ?? { status: "offline" };
  if (p.status === "online") return { label: "Online", dot: "online", title: p.since ? `Online since ${formatDate(p.since, "LLL d, h:mm a")}` : undefined };
  if (p.status === "away") {
    return { label: "Away", detail: p.since ? shortSince(p.since) : null, dot: "away", title: p.since ? `Away since ${formatDate(p.since, "LLL d, h:mm a")}` : undefined };
  }
  if (!p.lastSeenAt) return { label: neverSeen, dot: "offline" };
  return { label: `Last seen ${fromNow(p.lastSeenAt)}`, dot: "offline", title: formatDate(p.lastSeenAt, "cccc, LLL d, yyyy · h:mm a") };
}

/** "12 min" / "3 h" / "2 d" — compact, for "Away · 12 min". */
function shortSince(iso) {
  const from = toStudio(iso);
  if (!from) return null;
  const minutes = Math.max(1, Math.floor(nowInStudio().diff(from, "minutes").minutes));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (24 * 60))} d`;
}

export const DOT_CLASS = {
  online: "border-success bg-success dark:border-success-lighter dark:bg-success-lighter",
  away: "border-warning bg-warning",
  offline: "border-line-strong bg-transparent",
};
