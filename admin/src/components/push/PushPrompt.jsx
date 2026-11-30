// Asks for notifications the way apps do (docs/notificaciones.md): our own window first, saying
// what they are for and which button to press; the browser's question only after she taps "Turn on
// notifications" (browsers require that tap, and a refusal there can't be asked again).
//   never asked → "Turn on notifications" · blocked → how to unblock · iPhone in Safari → install ·
//   allowed but the browser can't deliver (Brave) → which setting to turn on
// "Not now" waits a day (a week when it needs work outside the app). Also listens to the service
// worker: a tapped notification opens its screen; a new one refreshes the lists.
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";
import { BellAlertIcon, CheckCircleIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { usePush, usePushTest } from "hooks/usePush";
import { askLater, isAskingPaused } from "utils/push";

import { ActionButton } from "app/pages/bookings/parts";

import { BrowserQuestion, InstallGuide, ServiceGuide, UnblockGuide } from "./PushGuide";

const ASK_AFTER_MS = 1200; // let the screen settle first
const NEEDS_ANSWER = new Set(["default", "denied", "install", "service"]);

function usePushMessages() {
  const navigate = useNavigate();
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const onMessage = ({ data }) => {
      if (data?.type === "pba:push") window.dispatchEvent(new Event("pba:push"));
      if (data?.type === "pba:navigate") navigate(data.path);
    };
    worker.addEventListener("message", onMessage);
    worker.startMessages?.();
    return () => worker.removeEventListener("message", onMessage);
  }, [navigate]);
}

/** Registers the device on load and notices changes made in the browser's settings. */
function usePushSync() {
  useEffect(() => {
    const { sync } = usePush.getState();
    sync();
    const recheck = () => {
      const { status, permissionChanged } = usePush.getState();
      if (document.visibilityState === "visible" && (status === "error" || status === "service" || permissionChanged(status))) sync();
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    let permission;
    navigator.permissions
      ?.query({ name: "notifications" })
      .then((p) => {
        permission = p;
        p.onchange = recheck;
      })
      .catch(() => {});
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
      if (permission) permission.onchange = null;
    };
  }, []);
}

export function PushPrompt() {
  usePushMessages();
  usePushSync();
  const { pathname } = useLocation();
  const status = usePush((s) => s.status);
  const busy = usePush((s) => s.busy);
  const enable = usePush((s) => s.enable);
  const [open, setOpen] = useState(false);
  const [closedQuestion, setClosedQuestion] = useState(false);
  const { testing, test } = usePushTest();
  const onSettingsPage = pathname.startsWith("/settings/notifications"); // it says the same there

  useEffect(() => {
    if (!NEEDS_ANSWER.has(status) || onSettingsPage || isAskingPaused()) return;
    const id = setTimeout(() => setOpen(true), ASK_AFTER_MS);
    return () => clearTimeout(id);
  }, [status, onSettingsPage]);

  const close = () => {
    if (status === "default") askLater(1);
    else if (NEEDS_ANSWER.has(status)) askLater(7);
    setOpen(false);
  };

  const turnOn = async () => {
    setClosedQuestion(false);
    setClosedQuestion((await enable()) === "default");
  };

  const asking = busy && status === "default";
  const view = asking ? VIEWS.asking : (VIEWS[status] ?? VIEWS.default);
  const Icon = status === "on" ? CheckCircleIcon : BellAlertIcon;

  return (
    <Transition appear show={open} as={Dialog} onClose={close} className="fixed inset-0 z-100 flex items-center justify-center px-4 py-6">
      <TransitionChild as="div" enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0" className="absolute inset-0 bg-black/50" />
      <TransitionChild
        as={DialogPanel}
        enter="ease-out duration-200"
        enterFrom="opacity-0 translate-y-2"
        enterTo="opacity-100 translate-y-0"
        leave="ease-in duration-150"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
        className="relative flex max-h-full w-full max-w-md flex-col items-center gap-5 overflow-y-auto border border-line-strong bg-paper p-6 text-center sm:p-8"
      >
        <Icon className="size-12 shrink-0 text-ink" aria-hidden="true" />
        <div>
          <DialogTitle as="h2" className="text-[1.5rem] leading-tight text-ink">
            {view.title}
          </DialogTitle>
          <p className="mt-2 text-ink-muted">{view.text}</p>
        </div>

        {(status === "default" || asking) && (
          <>
            <BrowserQuestion />
            <p className="text-small text-ink">
              Choose <strong>Allow</strong>. If you see <strong>Always allow</strong>, pick that one so you’re not asked again.
            </p>
          </>
        )}
        {status === "denied" && <div className="w-full text-left"><UnblockGuide /></div>}
        {status === "install" && <div className="w-full text-left"><InstallGuide /></div>}
        {status === "service" && <div className="w-full text-left"><ServiceGuide /></div>}
        {closedQuestion && status === "default" && !busy && (
          <p role="alert" className="text-small text-warning">
            The browser’s message was closed without an answer. Tap the button to see it again.
          </p>
        )}

        <div className="flex w-full flex-col gap-2">
          {(status === "default" || status === "error" || status === "service") && (
            <ActionButton solid className="w-full" disabled={busy} onClick={turnOn}>
              {status !== "default" ? "Try again" : busy ? "Waiting for your answer…" : "Turn on notifications"}
            </ActionButton>
          )}
          {status === "on" && (
            <>
              <ActionButton solid className="w-full" onClick={() => setOpen(false)}>
                Done
              </ActionButton>
              <ActionButton className="w-full" disabled={testing} onClick={test}>
                Send a test
              </ActionButton>
            </>
          )}
          {status !== "on" && (
            <ActionButton className="w-full" onClick={close}>
              {status === "install" ? "Got it" : "Not now"}
            </ActionButton>
          )}
        </div>
      </TransitionChild>
    </Transition>
  );
}

const VIEWS = {
  default: {
    title: "Turn on notifications",
    text: "Know right away when a client emails you or asks for a session, even with Studio closed.",
  },
  asking: { title: "Now choose Allow", text: "Your browser is asking. Don’t see it? Look for a bell or lock icon next to the web address." },
  denied: { title: "Notifications are blocked", text: "You won’t hear about new emails or booking requests. To allow them:" },
  install: { title: "Add Studio to your Home Screen", text: "On iPhone and iPad, notifications only work from the Home Screen app." },
  on: { title: "You’re all set", text: "Notifications are on for this device." },
  service: { title: "One more step in your browser", text: "You allowed notifications, but this browser can’t deliver them yet." },
  error: { title: "Couldn’t turn on notifications", text: "Check your internet connection and try again." },
};
