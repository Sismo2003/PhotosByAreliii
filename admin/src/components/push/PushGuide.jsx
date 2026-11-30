// What the person has to do outside the app, in the words of their own browser.
import { ArrowUpOnSquareIcon, BellIcon } from "@heroicons/react/24/outline";
import PropTypes from "prop-types";

import { isIOS } from "utils/push";

/** Where each browser keeps a blocked permission. */
function unblockSteps() {
  const ua = navigator.userAgent;
  const host = window.location.host;
  if (isIOS()) return ["Open the Settings app on your phone.", "Tap Notifications, then Studio.", "Turn on Allow Notifications and come back here."];
  if (/Android/.test(ua)) return ["Tap the icon to the left of the web address.", "Tap Permissions, then Notifications.", "Choose Allow."];
  if (/Firefox/.test(ua)) return ["Click the icon to the left of the web address.", "Remove the “Blocked” setting for notifications.", "Come back here, turn notifications on and choose Allow."];
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return ["In the menu bar, open Safari → Settings.", "Go to Websites → Notifications.", `Next to ${host}, choose Allow.`];
  return ["Click the icon to the left of the web address.", "Find Notifications and choose Allow.", "Reload the page if the browser asks."];
}

function Steps({ steps }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-small text-on-ink">
            {i + 1}
          </span>
          <span className="text-ink">{step}</span>
        </li>
      ))}
    </ol>
  );
}

export const UnblockGuide = () => <Steps steps={unblockSteps()} />;

/** Allowed, but nothing can be delivered until the browser's push service works. */
export function ServiceGuide() {
  return (
    <Steps
      steps={
        navigator.brave
          ? [
              <>
                Copy <strong className="break-all select-all">brave://settings/privacy</strong> into the address bar.
              </>,
              "Turn on Use Google services for push messaging.",
              "Close Brave completely, open it again and come back here.",
            ]
          : ["Close the browser completely and open it again.", "If you use a VPN or a content blocker, pause it.", "Come back here and try again."]
      }
    />
  );
}

export function InstallGuide() {
  return (
    <Steps
      steps={[
        <>
          In Safari, tap Share <ArrowUpOnSquareIcon className="inline size-5 align-text-bottom" aria-hidden="true" />.
        </>,
        "Choose Add to Home Screen.",
        "Open Studio from the new icon and sign in. It will ask about notifications there.",
      ]}
    />
  );
}

/** A drawing of the browser's question, so the right button is easy to spot. */
export function BrowserQuestion() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-xs rounded-xl border border-line-strong bg-paper p-4 text-left shadow-soft select-none dark:shadow-none">
      <p className="text-small text-ink">{window.location.host} wants to</p>
      <p className="mt-2 flex items-center gap-2 text-small text-ink-muted">
        <BellIcon className="size-4" />
        Show notifications
      </p>
      <div className="mt-4 flex justify-end gap-2 text-small">
        <span className="border border-line px-4 py-1.5 text-ink-muted">Block</span>
        <span className="border border-ink bg-ink px-4 py-1.5 text-on-ink ring-4 ring-ink/20">Allow</span>
      </div>
    </div>
  );
}

Steps.propTypes = { steps: PropTypes.array.isRequired };
