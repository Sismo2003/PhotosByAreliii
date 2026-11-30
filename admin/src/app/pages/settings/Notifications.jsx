// Settings → Notifications (docs/notificaciones.md). Per device, like any app: this phone or
// computer is on or off; each one is turned on from itself.
import { useEffect } from "react";
import { toast } from "sonner";

import { InstallGuide, ServiceGuide, UnblockGuide } from "components/push/PushGuide";
import { Section } from "components/shared/layout/Section";
import { Skeleton } from "components/ui";
import { usePush, usePushTest } from "hooks/usePush";

import { ActionButton } from "../bookings/parts";
import { Toggle } from "../galleries/parts";
import { Group } from "./email/parts";

const STATE = {
  on: "On",
  off: "Off",
  default: "Off — your browser will ask you to allow them",
  error: "Couldn’t turn on. Check your internet connection and try again.",
  service: "Allowed, but this browser can’t deliver them yet:",
  denied: "Blocked by your browser. To allow them:",
  install: "On iPhone and iPad, add Studio to your Home Screen first:",
  unsupported: "This browser can’t receive notifications. Use an up-to-date Chrome, Safari, Edge or Firefox.",
};
const SWITCHABLE = new Set(["on", "off", "default", "service", "error"]);

const EVENTS = [
  { name: "New email", detail: "Who wrote and the subject." },
  { name: "New booking request", detail: "The client, the service and the date." },
];

export default function NotificationSettings() {
  const status = usePush((s) => s.status);
  const busy = usePush((s) => s.busy);
  const enable = usePush((s) => s.enable);
  const disable = usePush((s) => s.disable);
  const sync = usePush((s) => s.sync);
  const { testing, test } = usePushTest();

  useEffect(() => {
    sync();
  }, [sync]);

  const change = async (on) => {
    try {
      await (on ? enable() : disable());
    } catch (e) {
      toast.error(e.message ?? "Couldn’t change notifications");
    }
  };

  return (
    <div className="max-w-3xl space-y-6 pt-8">
      <Section className="py-6">
        <Group title="This device" hint="Turn them on from each phone or computer where you want them." className="py-0">
          {status === "checking" ? (
            <div aria-busy="true" className="flex items-center justify-between gap-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-7 w-12 rounded-full" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4">
                <p role="status" className="text-ink">
                  {STATE[status]}
                </p>
                {SWITCHABLE.has(status) && <Toggle checked={status === "on"} disabled={busy} label="Notifications on this device" onChange={change} />}
              </div>
              {status === "denied" && <UnblockGuide />}
              {status === "install" && <InstallGuide />}
              {status === "service" && <ServiceGuide />}
              {status === "on" && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <ActionButton disabled={testing} onClick={test}>
                    Send a test
                  </ActionButton>
                  <p className="text-small text-ink-muted">Nothing appears? Allow your browser in the notification settings of the phone or computer.</p>
                </div>
              )}
            </>
          )}
        </Group>
      </Section>

      <Section className="py-6">
        <Group title="You’ll be notified about" className="py-0">
          <ul className="divide-y divide-line">
            {EVENTS.map((e) => (
              <li key={e.name} className="py-3 first:pt-0 last:pb-0">
                <p className="text-ink">{e.name}</p>
                <p className="text-small text-ink-muted">{e.detail}</p>
              </li>
            ))}
          </ul>
        </Group>
      </Section>
    </div>
  );
}
