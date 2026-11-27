// Gmail's open message: toolbar (← Back to Inbox · Archive · Report spam · Delete · Mark as unread),
// subject with its folder, the sender with avatar, "to me", date, star and Reply, the "images
// are hidden" bar, the body, attachments and the Reply / Reply all / Forward buttons.
// The body is sanitized by the server and shown in a sandboxed iframe that can't run scripts.
import {
  ArrowLeftIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  ArrowDownTrayIcon,
  PaperClipIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarSolid } from "@heroicons/react/24/solid";
import { StarIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { Skeleton } from "components/ui";
import { attachmentUrl } from "services/mail";

import { Composer } from "./Composer";
import { fileSize, formatAddress, fullDate, initial, personName, subjectOrNone } from "./format";
import { selectionActions } from "./actions";
import { ToolButton } from "./MessageList";

export function MessageView({ folder, folderName, message, loading, error, me, onBack, onAction, onShowImages, onSent }) {
  const [reply, setReply] = useState(null); // "reply" | "replyAll" | "forward"
  const [showTo, setShowTo] = useState(false);
  useEffect(() => setReply(null), [message?.uid]);

  const toolbar = (
    <div className="flex min-h-12 items-center gap-1 border-b border-line">
      <ToolButton label={`Back to ${folderName}`} Icon={ArrowLeftIcon} onClick={onBack} />
      {message &&
        selectionActions(folder, [{ seen: true }]).map((a) => (
          <ToolButton key={a.action} label={a.label} Icon={a.Icon} text={a.text} onClick={() => onAction(a.action)} />
        ))}
    </div>
  );

  if (error) {
    return (
      <div className="min-w-0 flex-1">
        {toolbar}
        <p className="py-16 text-center text-ink-muted">{error}</p>
      </div>
    );
  }
  if (loading || !message) {
    return (
      <div className="min-w-0 flex-1">
        {toolbar}
        <div className="space-y-4 py-6" aria-hidden="true">
          <Skeleton className="h-8 w-2/3" />
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-5 w-64" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const m = message;
  const replyTo = m.replyTo?.[0] ?? m.from;
  const others = [...(m.to ?? []), ...(m.cc ?? [])].filter((p) => p.address !== me && p.address !== replyTo?.address);
  const canReplyAll = others.length > 0;
  const recipients = [...(m.to ?? []), ...(m.cc ?? [])];
  const toMe = recipients.length > 0 && recipients.every((p) => p.address === me);
  const Star = m.flagged ? StarSolid : StarIcon;

  const composerInitial = {
    reply: { to: formatAddress(replyTo) },
    replyAll: { to: formatAddress(replyTo), cc: others.map(formatAddress).join(", ") },
    forward: { to: "", subject: /^fwd:/i.test(m.subject) ? m.subject : `Fwd: ${m.subject}` },
  };

  return (
    <div className="min-w-0 flex-1 pb-24">
      {toolbar}

      <div className="flex flex-wrap items-center gap-3 pt-6 pl-1 sm:pl-14">
        <h1 className="text-[1.5rem] leading-tight text-ink sm:text-[1.75rem]">{subjectOrNone(m.subject)}</h1>
        <span className="border border-line px-2 py-0.5 text-tiny text-ink-muted">{folderName}</span>
      </div>

      <div className="mt-5 flex items-start gap-3">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-line text-body text-ink">
          {initial(m.from)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="min-w-0 text-body">
              <span className="font-semibold text-ink">{personName(m.from, me)}</span>{" "}
              {m.from?.name && <span className="text-small text-ink-muted">&lt;{m.from.address}&gt;</span>}
              {m.client && (
                <Link to={`/clients/${m.client.id}`} className="ml-2 text-small text-ink underline underline-offset-4">
                  Client: {m.client.displayName}
                </Link>
              )}
            </p>
            <div className="flex items-center text-small text-ink-muted">
              <span className="whitespace-nowrap">{fullDate(m.date)}</span>
              <button
                type="button"
                onClick={() => onAction(m.flagged ? "unstar" : "star")}
                aria-pressed={m.flagged}
                aria-label={m.flagged ? "Starred" : "Not starred"}
                title={m.flagged ? "Starred" : "Not starred"}
                className="flex size-10 items-center justify-center hover:text-ink"
              >
                <Star className={clsx("size-5", m.flagged && "text-warning")} />
              </button>
              <button type="button" onClick={() => setReply("reply")} aria-label="Reply" title="Reply" className="flex size-10 items-center justify-center hover:text-ink">
                <ArrowUturnLeftIcon className="size-5" />
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setShowTo((v) => !v)} className="text-small text-ink-muted hover:text-ink">
            {toMe ? "to me" : `to ${recipients.map((p) => personName(p, me)).join(", ") || "undisclosed recipients"}`} ▾
          </button>
          {showTo && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border border-line p-3 text-small">
              <dt className="text-ink-muted">from:</dt>
              <dd className="text-ink">{formatAddress(m.from)}</dd>
              {m.to?.length > 0 && (
                <>
                  <dt className="text-ink-muted">to:</dt>
                  <dd className="text-ink">{m.to.map(formatAddress).join(", ")}</dd>
                </>
              )}
              {m.cc?.length > 0 && (
                <>
                  <dt className="text-ink-muted">cc:</dt>
                  <dd className="text-ink">{m.cc.map(formatAddress).join(", ")}</dd>
                </>
              )}
              <dt className="text-ink-muted">date:</dt>
              <dd className="text-ink">{fullDate(m.date)}</dd>
              <dt className="text-ink-muted">subject:</dt>
              <dd className="text-ink">{subjectOrNone(m.subject)}</dd>
            </dl>
          )}
        </div>
      </div>

      <div className="mt-4 sm:pl-14">
        {m.blockedImages && (
          <p className="mb-4 border border-line bg-paper-alt px-4 py-3 text-small text-ink">
            Images in this message are hidden.{" "}
            <button type="button" onClick={onShowImages} className="underline underline-offset-4 hover:text-ink">
              Display images below
            </button>
          </p>
        )}

        <EmailBody html={m.html} />

        {m.attachments?.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <p className="text-small text-ink-muted">
              {m.attachments.length === 1 ? "One attachment" : `${m.attachments.length} attachments`}
            </p>
            <ul className="mt-3 flex flex-wrap gap-3">
              {m.attachments.map((a) => (
                <li key={a.index}>
                  <a
                    href={attachmentUrl(folder, m.uid, a.index)}
                    download={a.filename}
                    className="flex min-h-14 w-56 items-center gap-3 border border-line px-3 py-2 transition-colors hover:border-ink"
                  >
                    <PaperClipIcon className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-small text-ink">{a.filename}</span>
                      <span className="block text-tiny text-ink-muted">{fileSize(a.size)}</span>
                    </span>
                    <ArrowDownTrayIcon className="size-5 shrink-0 text-ink-muted" aria-label="Download" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {reply ? (
          <Composer
            key={reply}
            variant="inline"
            mode={reply}
            original={{ folder, uid: m.uid }}
            initial={composerInitial[reply]}
            onClose={() => setReply(null)}
            onSent={onSent}
          />
        ) : (
          <div className="mt-8 flex flex-wrap gap-3">
            <PillButton Icon={ArrowUturnLeftIcon} onClick={() => setReply("reply")}>
              Reply
            </PillButton>
            {canReplyAll && (
              <PillButton Icon={ArrowUturnLeftIcon} onClick={() => setReply("replyAll")}>
                Reply all
              </PillButton>
            )}
            <PillButton Icon={ArrowUturnRightIcon} onClick={() => setReply("forward")}>
              Forward
            </PillButton>
          </div>
        )}
      </div>
    </div>
  );
}

function PillButton({ Icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-body text-ink transition-colors hover:border-ink hover:bg-paper-alt"
    >
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </button>
  );
}

// Sandboxed: no scripts, no forms; links open in a new tab. allow-same-origin only lets the admin
// read the height to fit the frame (scripts stay blocked, so the email can't use it).
function EmailBody({ html }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(200);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;color:#151515;word-wrap:break-word;overflow-wrap:anywhere}img{max-width:100%;height:auto}img[data-blocked-src]{display:none}blockquote{margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex}pre{white-space:pre-wrap}</style></head><body>${html}</body></html>`;

  const fit = () => {
    const body = ref.current?.contentDocument?.body;
    if (body) setHeight(Math.max(80, body.scrollHeight + 16));
  };

  return (
    <iframe
      ref={ref}
      title="Message"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      srcDoc={doc}
      onLoad={() => {
        fit();
        // Images load after the document: fit again when they do.
        ref.current?.contentDocument?.querySelectorAll("img").forEach((img) => img.addEventListener("load", fit));
      }}
      style={{ height }}
      className="w-full rounded-sm border-0 bg-white"
    />
  );
}

MessageView.propTypes = {
  folder: PropTypes.string.isRequired,
  folderName: PropTypes.string,
  message: PropTypes.object,
  loading: PropTypes.bool,
  error: PropTypes.string,
  me: PropTypes.string,
  onBack: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired,
  onShowImages: PropTypes.func.isRequired,
  onSent: PropTypes.func,
};
PillButton.propTypes = { Icon: PropTypes.elementType, onClick: PropTypes.func, children: PropTypes.node };
EmailBody.propTypes = { html: PropTypes.string };
