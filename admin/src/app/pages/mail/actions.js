// Gmail's toolbar buttons for the selected messages, per folder (list and open message).
import {
  ArchiveBoxIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  ExclamationCircleIcon,
  InboxArrowDownIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";

/** The buttons Gmail shows for a selection, per folder. */
export function selectionActions(folder, selected) {
  const allRead = selected.length > 0 && selected.every((m) => m.seen);
  const list = [];
  if (folder === "spam") list.push({ action: "notSpam", label: "Not spam", Icon: InboxArrowDownIcon, text: true });
  else if (folder === "trash" || folder === "archive") list.push({ action: "moveToInbox", label: "Move to Inbox", Icon: InboxArrowDownIcon });
  else list.push({ action: "archive", label: "Archive", Icon: ArchiveBoxIcon });
  if (folder !== "spam" && folder !== "sent" && folder !== "drafts") list.push({ action: "spam", label: "Report spam", Icon: ExclamationCircleIcon });
  if (folder === "trash" || folder === "spam") list.push({ action: "deleteForever", label: "Delete forever", Icon: TrashIcon, text: true });
  else list.push({ action: "trash", label: "Delete", Icon: TrashIcon });
  list.push(allRead ? { action: "unread", label: "Mark as unread", Icon: EnvelopeIcon } : { action: "read", label: "Mark as read", Icon: EnvelopeOpenIcon });
  return list;
}
