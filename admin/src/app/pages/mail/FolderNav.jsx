// Gmail's left column: Compose, then the folders with their unread count (bold when there's mail).
// Phones get the same list in a menu above the messages; Compose becomes a floating button.
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ChevronDownIcon, PencilIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";
import { Link } from "react-router";

import { LEVEL_STYLES, formatSize, storageLevel } from "components/shared/storage/storageLevel";
import { Skeleton } from "components/ui";

import { folderIcon, mailPath } from "./format";

// Gmail shows the unread count on Inbox and Spam, and the total on Drafts.
const countOf = (f) => (f.id === "drafts" ? f.total : f.id === "starred" || f.id === "sent" || f.id === "trash" ? 0 : f.unread);

export function FolderNav({ folders, quota, current, onCompose }) {
  return (
    <nav aria-label="Mail folders" className="hidden w-56 shrink-0 md:block">
      <button
        type="button"
        onClick={onCompose}
        className="inline-flex min-h-14 items-center gap-3 border border-ink bg-ink px-6 text-body text-on-ink shadow-soft transition-colors hover:bg-ink/85 dark:shadow-none"
      >
        <PencilIcon className="size-5" aria-hidden="true" />
        Compose
      </button>
      <ul className="mt-4">
        {folders
          ? folders.map((f) => <FolderLink key={f.id} folder={f} active={f.id === current} />)
          : Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="py-2">
                <Skeleton className="h-6 w-40" />
              </li>
            ))}
      </ul>
      {quota && <MailboxQuota quota={quota} />}
    </nav>
  );
}

/**
 * Gmail's meter under the folders: how full Areli's Hostinger mailbox is (IMAP QUOTA). Same bar and
 * colors as the photo storage in the sidebar (components/shared/storage).
 */
function MailboxQuota({ quota }) {
  const { usedBytes, limitBytes, messages, messagesLimit } = quota;
  const freeBytes = Math.max(0, limitBytes - usedBytes);
  const level = storageLevel(freeBytes, limitBytes, 0);
  const usedPct = Math.min(100, (usedBytes / limitBytes) * 100);
  // The message cap only matters when it's the closer of the two limits.
  const messagesNear = messagesLimit && messages / messagesLimit > usedBytes / limitBytes && messages / messagesLimit >= 0.4;
  return (
    <div className="mt-6 flex flex-col gap-2 border-t border-line pt-4 pr-4 pl-3">
      <span className="field-label" id="mailbox-quota-label">
        Mailbox storage
      </span>
      <div
        role="progressbar"
        aria-labelledby="mailbox-quota-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(usedPct)}
        aria-valuetext={`${formatSize(usedBytes)} of ${formatSize(limitBytes)} used`}
        className="h-1.5 w-full bg-line"
      >
        <div className={clsx("h-full transition-[width] duration-300", LEVEL_STYLES[level].bar)} style={{ width: `${Math.max(usedPct, usedBytes ? 1 : 0)}%` }} />
      </div>
      <span className={clsx("text-small", LEVEL_STYLES[level].text)}>
        {formatSize(usedBytes)} of {formatSize(limitBytes)} used
      </span>
      {messagesNear && (
        <span className="text-small text-ink-muted">
          {messages.toLocaleString()} of {messagesLimit.toLocaleString()} emails
        </span>
      )}
    </div>
  );
}

function FolderLink({ folder, active }) {
  const Icon = folderIcon(folder.id);
  const count = countOf(folder);
  const bold = count > 0 && folder.id !== "drafts";
  return (
    <li>
      <Link
        to={mailPath(folder.id)}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "flex min-h-10 items-center gap-4 rounded-r-full pr-4 pl-3 text-body transition-colors",
          active ? "bg-ink text-on-ink" : "text-ink hover:bg-paper-alt",
          bold && "font-semibold",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{folder.name}</span>
        {count > 0 && <span className="text-small tabular-nums">{count.toLocaleString()}</span>}
      </Link>
    </li>
  );
}

/** Phones and small tablets: the folder list as a menu. */
export function FolderMenu({ folders, current }) {
  const active = folders?.find((f) => f.id === current);
  const Icon = folderIcon(current);
  return (
    <Menu as="div" className="relative md:hidden">
      <MenuButton className="inline-flex min-h-11 items-center gap-2 text-body-l text-ink">
        <Icon className="size-5" aria-hidden="true" />
        {active?.name ?? "Inbox"}
        <ChevronDownIcon className="size-4 text-ink-muted" aria-hidden="true" />
      </MenuButton>
      <MenuItems anchor="bottom start" className="z-30 mt-1 w-64 border border-line-strong bg-paper py-1 shadow-soft outline-hidden dark:shadow-none">
        {(folders ?? []).map((f) => {
          const FIcon = folderIcon(f.id);
          const count = countOf(f);
          return (
            <MenuItem key={f.id}>
              <Link to={mailPath(f.id)} className={clsx("flex min-h-11 items-center gap-3 px-4 text-body data-focus:bg-paper-alt", f.id === current ? "font-semibold text-ink" : "text-ink")}>
                <FIcon className="size-5" aria-hidden="true" />
                <span className="flex-1">{f.name}</span>
                {count > 0 && <span className="text-small tabular-nums">{count}</span>}
              </Link>
            </MenuItem>
          );
        })}
      </MenuItems>
    </Menu>
  );
}

/** Gmail's floating Compose on phones. */
export function ComposeFab({ onCompose }) {
  return (
    <button
      type="button"
      onClick={onCompose}
      className="fixed right-5 bottom-5 z-40 inline-flex min-h-14 items-center gap-2 border border-ink bg-ink px-5 text-body text-on-ink shadow-soft md:hidden dark:shadow-none"
    >
      <PencilIcon className="size-5" aria-hidden="true" />
      Compose
    </button>
  );
}

MailboxQuota.propTypes = {
  quota: PropTypes.shape({ usedBytes: PropTypes.number, limitBytes: PropTypes.number, messages: PropTypes.number, messagesLimit: PropTypes.number }).isRequired,
};

FolderNav.propTypes = { folders: PropTypes.array, quota: PropTypes.object, current: PropTypes.string, onCompose: PropTypes.func.isRequired };
FolderLink.propTypes = { folder: PropTypes.object, active: PropTypes.bool };
FolderMenu.propTypes = { folders: PropTypes.array, current: PropTypes.string };
ComposeFab.propTypes = { onCompose: PropTypes.func.isRequired };
