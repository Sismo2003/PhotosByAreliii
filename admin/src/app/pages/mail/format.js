// Gmail's words and formats, so Areli finds everything where she expects it.
import {
  ArchiveBoxIcon,
  DocumentIcon,
  ExclamationCircleIcon,
  FolderIcon,
  InboxIcon,
  PaperAirplaneIcon,
  StarIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";

import { nowInStudio, toStudio } from "utils/date";

export const FOLDER_ICONS = {
  inbox: InboxIcon,
  starred: StarIcon,
  sent: PaperAirplaneIcon,
  drafts: DocumentIcon,
  spam: ExclamationCircleIcon,
  trash: TrashIcon,
  archive: ArchiveBoxIcon,
};
export const folderIcon = (id) => FOLDER_ICONS[id] ?? FolderIcon;

/** Gmail's empty folders. */
export const EMPTY_TEXT = {
  inbox: "Your Inbox is empty.",
  starred: "No starred messages. Stars let you give messages a special status to make them easier to find.",
  sent: "No sent messages! Send one now!",
  drafts: "You don't have any saved drafts.",
  spam: "Hooray, no spam here!",
  trash: "No conversations in Trash.",
  archive: "No archived messages.",
};
export const emptyText = (folder, q) => (q ? "No messages matched your search." : (EMPTY_TEXT[folder] ?? "There are no conversations with this label."));

/** List column: "3:04 PM" today, "Nov 20" this year, "11/20/25" before. */
export function listDate(iso) {
  const dt = toStudio(iso);
  if (!dt) return "";
  const now = nowInStudio();
  if (dt.hasSame(now, "day")) return dt.toFormat("h:mm a");
  if (dt.hasSame(now, "year")) return dt.toFormat("LLL d");
  return dt.toFormat("M/d/yy");
}

/** Message header: "Nov 20, 2026, 3:04 PM (2 days ago)". */
export function fullDate(iso) {
  const dt = toStudio(iso);
  if (!dt) return "";
  return `${dt.toFormat("LLL d, yyyy, h:mm a")} (${dt.toRelative()})`;
}

/** "me" for Areli's own address, like Gmail. */
export const personName = (p, me) => {
  if (!p) return "(unknown sender)";
  if (me && p.address === me) return "me";
  return p.name || p.address;
};

export const initial = (p) => (p?.name || p?.address || "?").trim().charAt(0).toUpperCase();

/** "Ana <ana@x.com>" for the To field of a reply. */
export const formatAddress = (p) => (p?.name ? `${p.name} <${p.address}>` : (p?.address ?? ""));

export const subjectOrNone = (s) => s || "(no subject)";

export function fileSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const mailPath = (folder, uid) => `/mail/${encodeURIComponent(folder)}${uid ? `/${uid}` : ""}`;
