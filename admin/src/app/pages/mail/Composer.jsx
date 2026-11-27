// Gmail's compose box. Two shapes:
//   - "window": New Message, floating bottom-right with minimize / close (full screen on phones);
//   - "inline": Reply / Reply all / Forward, under the open message.
// Plain text; the server quotes the original (or forwards it with its attachments).
import { ArrowUturnLeftIcon, ArrowUturnRightIcon, MinusIcon, TrashIcon, XMarkIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";
import { useState } from "react";
import { toast } from "sonner";

import { sendMail } from "services/mail";

const fieldClass =
  "h-11 w-full min-w-0 border-0 bg-transparent px-0 text-body text-ink placeholder:text-ink-muted focus:ring-0 focus:outline-none";

export function Composer({ variant = "window", mode = "new", original, initial = {}, onClose, onSent }) {
  const [to, setTo] = useState(initial.to ?? "");
  const [cc, setCc] = useState(initial.cc ?? "");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(Boolean(initial.cc));
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState(initial.subject ?? "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const isWindow = variant === "window";

  const send = async () => {
    if (!to.trim()) return toast.error("Please specify at least one recipient.");
    if (!subject.trim() && !text.trim() && mode === "new") return toast.error("Add a subject or a message.");
    setBusy(true);
    try {
      await sendMail({ mode, to, cc: cc || undefined, bcc: bcc || undefined, subject, text, original });
      toast.success("Message sent");
      onSent?.();
      onClose();
    } catch (e) {
      toast.error(e.message ?? "Couldn’t send the message");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "forward" ? "Forward" : mode === "new" ? "New Message" : mode === "replyAll" ? "Reply all" : "Reply";

  const fields = (
    <>
      <div className="flex items-center gap-2 border-b border-line">
        <label htmlFor={`to-${variant}`} className="text-small text-ink-muted">
          To
        </label>
        <input
          id={`to-${variant}`}
          value={to}
          onChange={(e) => setTo(e.target.value)}
          autoFocus={mode === "new" || mode === "forward"}
          autoComplete="email"
          inputMode="email"
          className={fieldClass}
        />
        <span className="flex shrink-0 gap-2 text-small text-ink-muted">
          {!showCc && (
            <button type="button" onClick={() => setShowCc(true)} className="min-h-11 hover:text-ink hover:underline">
              Cc
            </button>
          )}
          {!showBcc && (
            <button type="button" onClick={() => setShowBcc(true)} className="min-h-11 hover:text-ink hover:underline">
              Bcc
            </button>
          )}
        </span>
      </div>
      {showCc && (
        <div className="flex items-center gap-2 border-b border-line">
          <label htmlFor={`cc-${variant}`} className="text-small text-ink-muted">
            Cc
          </label>
          <input id={`cc-${variant}`} value={cc} onChange={(e) => setCc(e.target.value)} autoComplete="email" className={fieldClass} />
        </div>
      )}
      {showBcc && (
        <div className="flex items-center gap-2 border-b border-line">
          <label htmlFor={`bcc-${variant}`} className="text-small text-ink-muted">
            Bcc
          </label>
          <input id={`bcc-${variant}`} value={bcc} onChange={(e) => setBcc(e.target.value)} autoComplete="email" className={fieldClass} />
        </div>
      )}
      {(isWindow || mode === "forward") && (
        <div className="border-b border-line">
          <input aria-label="Subject" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={fieldClass} />
        </div>
      )}
      <textarea
        aria-label="Message body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus={mode === "reply" || mode === "replyAll"}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") send(); // Gmail's ⌘/Ctrl + Enter
        }}
        className={clsx(
          "w-full resize-none border-0 bg-transparent px-0 py-3 text-body text-ink focus:ring-0 focus:outline-none",
          isWindow ? "min-h-0 flex-1" : "min-h-40",
        )}
      />
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={send}
          disabled={busy}
          className="inline-flex min-h-11 items-center border border-ink bg-ink px-6 caps text-on-ink transition-colors hover:bg-ink/85 disabled:opacity-40"
        >
          {busy ? "Sending…" : "Send"}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Discard draft"
          title="Discard draft"
          className="flex size-11 items-center justify-center text-ink-muted transition-colors hover:text-ink"
        >
          <TrashIcon className="size-5" />
        </button>
      </div>
    </>
  );

  if (!isWindow) {
    const Icon = mode === "forward" ? ArrowUturnRightIcon : ArrowUturnLeftIcon;
    return (
      <div className="mt-6 border border-line-strong p-4 shadow-soft dark:shadow-none">
        <p className="flex items-center gap-2 text-small text-ink-muted">
          <Icon className="size-4" aria-hidden="true" />
          {title}
        </p>
        {fields}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="New Message"
      className={clsx(
        "fixed z-50 flex flex-col border border-line-strong bg-paper shadow-soft dark:shadow-none",
        "inset-0 sm:inset-auto sm:right-6 sm:bottom-0 sm:w-[34rem]",
        minimized ? "sm:h-auto" : "sm:h-[32rem]",
      )}
    >
      <div className="flex min-h-11 items-center justify-between bg-ink pl-4 text-on-ink">
        <button type="button" onClick={() => setMinimized((m) => !m)} className="min-h-11 flex-1 text-left text-small">
          {subject.trim() || title}
        </button>
        <button type="button" onClick={() => setMinimized((m) => !m)} aria-label="Minimize" title="Minimize" className="hidden size-11 items-center justify-center sm:flex">
          <MinusIcon className="size-5" />
        </button>
        <button type="button" onClick={onClose} aria-label="Close" title="Close" className="flex size-11 items-center justify-center">
          <XMarkIcon className="size-5" />
        </button>
      </div>
      {!minimized && <div className="flex min-h-0 flex-1 flex-col px-4 pb-3">{fields}</div>}
    </div>
  );
}

Composer.propTypes = {
  variant: PropTypes.oneOf(["window", "inline"]),
  mode: PropTypes.oneOf(["new", "reply", "replyAll", "forward"]),
  original: PropTypes.shape({ folder: PropTypes.string, uid: PropTypes.number }),
  initial: PropTypes.shape({ to: PropTypes.string, cc: PropTypes.string, subject: PropTypes.string }),
  onClose: PropTypes.func.isRequired,
  onSent: PropTypes.func,
};
