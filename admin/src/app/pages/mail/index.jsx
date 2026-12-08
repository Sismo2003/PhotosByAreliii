// Admin · Mail — Areli's Hostinger mailbox, live (docs/mail.md). Laid out like Gmail so it works
// from memory: "Search mail" on top, Compose and the folders on the left, the list (or the open
// message) on the right. Nothing is downloaded to the server's disk.
//
// Feels instant (utils/mailCache.js): only a first visit shows skeletons. After that the last known
// list paints right away and refreshes quietly; new mail slides into place. Toolbar actions change
// the screen first and roll back if Hostinger says no. An opened message reopens without asking.
// URL: /mail/:folder[/:uid]?q=&page= — Back, links and refresh behave like Gmail's.
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

import { Page } from "components/shared/Page";
import { useAutoRefresh } from "hooks/useAutoRefresh";
import { getFolders, getMessage, listMessages, mailAction } from "services/mail";
import {
  cacheFolders,
  cacheList,
  cacheMessage,
  cacheQuota,
  cachedFolders,
  cachedList,
  cachedMessage,
  cachedOwner,
  cachedQuota,
  forgetMessages,
  patchCachedLists,
  setMailboxOwner,
} from "utils/mailCache";

import { Composer } from "./Composer";
import { ComposeFab, FolderMenu, FolderNav } from "./FolderNav";
import { mailPath } from "./format";
import { MessageList } from "./MessageList";
import { MessageView } from "./MessageView";

// What Gmail says after each action ("Conversation archived.").
const DONE = {
  archive: (n) => (n === 1 ? "Conversation archived." : `${n} conversations archived.`),
  trash: (n) => (n === 1 ? "Conversation moved to Trash." : `${n} conversations moved to Trash.`),
  spam: (n) => (n === 1 ? "Conversation marked as spam." : `${n} conversations marked as spam.`),
  notSpam: (n) => (n === 1 ? "Conversation moved to Inbox." : `${n} conversations moved to Inbox.`),
  moveToInbox: (n) => (n === 1 ? "Conversation moved to Inbox." : `${n} conversations moved to Inbox.`),
  deleteForever: (n) => (n === 1 ? "Conversation deleted forever." : `${n} conversations deleted forever.`),
  read: (n) => (n === 1 ? "Conversation marked as read." : `${n} conversations marked as read.`),
  unread: (n) => (n === 1 ? "Conversation marked as unread." : `${n} conversations marked as unread.`),
};
const LEAVES_FOLDER = new Set(["archive", "trash", "spam", "notSpam", "moveToInbox", "deleteForever"]);
const PATCH = {
  read: { seen: true },
  unread: { seen: false },
  star: { flagged: true },
  unstar: { flagged: false },
};
const POLL_MS = 20_000;
const FRESH_MS = 1200; // how long a newly arrived row keeps its "just arrived" animation class

/** The list after an action, before Hostinger answers. */
function optimistic(items, uids, action) {
  if (LEAVES_FOLDER.has(action)) return items.filter((m) => !uids.includes(m.uid));
  const patch = PATCH[action];
  return patch ? items.map((m) => (uids.includes(m.uid) ? { ...m, ...patch } : m)) : items;
}

export default function Mail() {
  const params = useParams();
  const folder = params.folder ? decodeURIComponent(params.folder) : "inbox";
  const uid = params.uid ? Number(params.uid) : null;
  const [search, setSearch] = useSearchParams();
  const q = search.get("q") ?? "";
  const page = Math.max(1, Number(search.get("page")) || 1);
  const navigate = useNavigate();

  const [folders, setFolders] = useState(() => cachedFolders());
  const [me, setMe] = useState(() => cachedOwner());
  const [quota, setQuota] = useState(() => cachedQuota());
  const [setupError, setSetupError] = useState(null); // mailbox not connected / unreachable
  const [list, setList] = useState(() => cachedList(folder, page, q));
  const [refreshing, setRefreshing] = useState(false);
  const [fresh, setFresh] = useState([]); // uids that just arrived → slide in
  const [selected, setSelected] = useState([]);
  const [message, setMessage] = useState(null);
  const [messageError, setMessageError] = useState(null);
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState(q);
  const listRef = useRef(list);
  listRef.current = list;

  useEffect(() => setQuery(q), [q]);

  const loadFolders = useCallback(async () => {
    try {
      const { data } = await getFolders();
      setMailboxOwner(data.data.me);
      cacheFolders(data.data.folders);
      setFolders(data.data.folders);
      setMe(data.data.me);
      cacheQuota(data.data.quota ?? null);
      setQuota(data.data.quota ?? null);
      setSetupError(null);
    } catch (e) {
      // With something on screen, a failed refresh stays quiet; with nothing, explain why.
      if (!cachedFolders()) setSetupError(e);
    }
  }, []);

  // `manual`: Areli tapped Refresh — only then the icon spins. Background refreshes stay invisible.
  const loadList = useCallback(async ({ manual = false } = {}) => {
    if (manual) setRefreshing(true);
    try {
      const { data } = await listMessages({ folder, page, q });
      const next = data.data;
      const before = cachedList(folder, page, q);
      if (before) {
        const known = new Set(before.items.map((m) => m.uid));
        const arrived = next.items.filter((m) => !known.has(m.uid)).map((m) => m.uid);
        if (arrived.length) {
          setFresh(arrived);
          setTimeout(() => setFresh([]), FRESH_MS);
        }
      }
      cacheList(folder, page, q, next);
      setList(next);
      setSetupError(null);
    } catch (e) {
      if (!cachedList(folder, page, q)) setSetupError(e);
    } finally {
      setRefreshing(false);
    }
  }, [folder, page, q]);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  // Another folder / page / search: paint its cached copy at once (or nothing → skeleton), then refresh.
  useEffect(() => {
    setSelected([]);
    setFresh([]);
    setList(cachedList(folder, page, q));
    loadList();
  }, [loadList, folder, page, q]);

  // New mail shows up on its own, like Gmail: list and counts refresh while the tab is on screen.
  useAutoRefresh(() => {
    loadFolders();
    if (!uid) loadList();
  }, POLL_MS);

  /** Marks rows read in the screen and the cache (opening a message reads it, like Gmail). */
  const markReadLocally = useCallback(
    (uids) => {
      const wereUnread = (listRef.current?.items ?? []).filter((m) => uids.includes(m.uid) && !m.seen).length;
      patchCachedLists(folder, (items) => optimistic(items, uids, "read"));
      setList((l) => l && { ...l, items: optimistic(l.items, uids, "read") });
      if (!wereUnread) return;
      setFolders((fs) => {
        if (!fs) return fs;
        const next = fs.map((f) => (f.id === folder ? { ...f, unread: Math.max(0, f.unread - wereUnread) } : f));
        cacheFolders(next);
        return next;
      });
    },
    [folder],
  );

  const openMessage = useCallback(
    async (images = false) => {
      if (!uid) return;
      setMessageError(null);
      const cached = !images && cachedMessage(folder, uid);
      const row = listRef.current?.items.find((m) => m.uid === uid);
      if (cached) {
        setMessage(cached);
        if (row && !row.seen) {
          markReadLocally([uid]);
          mailAction(folder, [uid], "read").catch(() => {});
        }
        return;
      }
      if (!images) setMessage(null);
      try {
        const { data } = await getMessage(folder, uid, { images });
        cacheMessage(folder, uid, data.data);
        setMessage(data.data);
        markReadLocally([uid]);
      } catch (e) {
        setMessageError(e.message ?? "Couldn’t open this message.");
      }
    },
    [folder, uid, markReadLocally],
  );

  useEffect(() => {
    if (uid) openMessage(false);
    else setMessage(null);
  }, [uid, openMessage]);

  const backToList = () => navigate({ pathname: mailPath(folder), search: search.toString() });

  const act = async (action, uids) => {
    // Screen first, Hostinger after; a failure puts the real list back.
    const before = listRef.current;
    setList((l) => l && { ...l, items: optimistic(l.items, uids, action), total: LEAVES_FOLDER.has(action) ? Math.max(0, l.total - uids.length) : l.total });
    patchCachedLists(folder, (items) => optimistic(items, uids, action));
    if (LEAVES_FOLDER.has(action)) forgetMessages(folder, uids);
    if (uid && PATCH[action]?.flagged !== undefined) {
      setMessage((m) => {
        const next = m && { ...m, flagged: PATCH[action].flagged };
        if (next) cacheMessage(folder, uid, next);
        return next;
      });
    }
    setSelected([]);
    if (DONE[action]) toast(DONE[action](uids.length));
    if (uid && (LEAVES_FOLDER.has(action) || action === "unread")) backToList();

    try {
      await mailAction(folder, uids, action);
      loadFolders();
    } catch (e) {
      toast.error(e.message ?? "Couldn’t update the messages");
      if (before) {
        setList(before);
        cacheList(folder, page, q, before);
      }
      loadList();
    }
  };

  const submitSearch = (e) => {
    e.preventDefault();
    const next = query.trim();
    navigate({ pathname: mailPath(folder), search: next ? `?q=${encodeURIComponent(next)}` : "" });
  };

  const folderName = folders?.find((f) => f.id === folder)?.name ?? "Inbox";
  const unread = folders?.find((f) => f.id === "inbox")?.unread ?? 0;
  const title = q ? `Search results` : unread > 0 && folder === "inbox" ? `Inbox (${unread})` : folderName;

  return (
    <Page title={`${title} - Mail`}>
      <div className="px-(--margin-x) pt-4 pb-12 lg:pt-6">
        {/* Gmail's search bar */}
        <form role="search" onSubmit={submitSearch} className="flex max-w-3xl items-center gap-2 rounded-full bg-paper-alt px-2 focus-within:bg-paper focus-within:shadow-soft focus-within:ring-1 focus-within:ring-line">
          <button type="submit" aria-label="Search mail" className="flex size-11 items-center justify-center text-ink-muted hover:text-ink">
            <MagnifyingGlassIcon className="size-5" />
          </button>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mail"
            aria-label="Search mail"
            className="h-12 min-w-0 flex-1 border-0 bg-transparent px-0 text-body text-ink placeholder:text-ink-muted focus:ring-0 focus:outline-none"
          />
          {q && (
            <Link to={mailPath(folder)} aria-label="Clear search" className="flex size-11 items-center justify-center text-ink-muted hover:text-ink">
              <XMarkIcon className="size-5" />
            </Link>
          )}
        </form>

        <div className="mt-4 flex gap-6">
          <FolderNav folders={folders} quota={setupError ? null : quota} current={folder} onCompose={() => setComposing(true)} />

          <div className="min-w-0 flex-1">
            <div className="mb-2 md:hidden">
              <FolderMenu folders={folders} current={folder} />
            </div>

            {setupError && !list ? (
              <SetupNotice error={setupError} onRetry={() => (loadFolders(), loadList())} />
            ) : uid ? (
              <MessageView
                folder={folder}
                folderName={folderName}
                message={message}
                loading={!message && !messageError}
                error={messageError}
                me={me}
                onBack={backToList}
                onAction={(action) => act(action, [uid])}
                onShowImages={() => openMessage(true)}
                onSent={() => loadFolders()}
              />
            ) : (
              <MessageList
                folder={folder}
                q={q}
                data={list}
                loading={!list}
                refreshing={refreshing}
                fresh={fresh}
                me={me}
                selected={selected}
                onSelect={setSelected}
                onOpen={(m) => navigate({ pathname: mailPath(folder, m.uid), search: search.toString() })}
                onAction={act}
                onRefresh={() => (loadFolders(), loadList({ manual: true }))}
                onPage={(p) => setSearch((s) => (s.set("page", String(p)), s))}
              />
            )}
          </div>
        </div>
      </div>

      <ComposeFab onCompose={() => setComposing(true)} />
      {composing && <Composer onClose={() => setComposing(false)} onSent={() => loadFolders()} />}
    </Page>
  );
}

function SetupNotice({ error, onRetry }) {
  const notSetUp = error?.code === "MAIL_NOT_SET_UP" || error?.details?.code === "MAIL_NOT_SET_UP" || error?.status === 409;
  return (
    <div className="max-w-lg py-16">
      <p className="text-body-l text-ink">{notSetUp ? "Your mailbox isn’t connected yet" : "Couldn’t load your mail"}</p>
      <p className="mt-2 text-ink-muted">{error?.message}</p>
      <div className="mt-6 flex gap-4">
        {notSetUp ? (
          <Link to="/settings/email" className="inline-flex min-h-11 items-center border border-ink bg-ink px-5 caps text-on-ink hover:bg-ink/85">
            Go to Settings → Email
          </Link>
        ) : (
          <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center border border-line-strong px-5 caps text-ink hover:border-ink">
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

SetupNotice.propTypes = {};
