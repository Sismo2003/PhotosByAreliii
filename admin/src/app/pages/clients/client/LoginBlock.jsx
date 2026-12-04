// "Gallery login" of the client page: the login state and, once they have a login, "Send password
// reset link" — the same email and 30-minute link as "Forgot password" (Backend services/password-reset.js
// sendResetFromAdmin). Same 5-minute wait between links; it doesn't use the client's daily 5.
// Below the button, the last link (who asked for it and whether the email went out).
import PropTypes from "prop-types";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Skeleton } from "components/ui";
import { getClientPasswordReset, sendClientPasswordReset } from "services/clients";
import { formatDate, nowInStudio, toStudio } from "utils/date";

import { ActionButton, AlertNote, ToneTag } from "../../bookings/parts";
import { Block } from "../../bookings/booking/layout";
import { loginDetail, loginInfo } from "../labels";

const EMAIL_STATE = {
  PENDING: "queued",
  SENDING: "sending",
  SENT: "sent",
  FAILED: "not sent",
  BOUNCED: "bounced",
  CANCELLED: "replaced by a newer link",
  SKIPPED: "not sent (emails are off)",
};

/** "Sent by you Dec 3, 2:15 PM · sent" / "Requested by the client … · bounced". */
function lastLine(last) {
  const who = last.source === "ADMIN" ? "Sent by an admin" : "Requested by the client";
  const state = EMAIL_STATE[last.status];
  return `${who} ${formatDate(last.at, "LLL d, h:mm a")}${state ? ` · ${state}` : ""}`;
}

/** Still inside the 5-minute wait → when it ends (studio time), else null. */
const waitUntil = (retryAt) => {
  const at = retryAt && toStudio(retryAt);
  return at && at > nowInStudio() ? at : null;
};

export function LoginBlock({ clientId, email, login }) {
  const info = loginInfo(login);
  const detail = loginDetail(login);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [, tick] = useState(0);
  const hasLogin = login?.state && login.state !== "none";

  const load = useCallback(async () => {
    try {
      const { data } = await getClientPasswordReset(clientId);
      setStatus(data.data);
    } catch {
      setStatus({ hasLogin: true, last: null, retryAt: null });
    }
  }, [clientId]);

  useEffect(() => {
    if (hasLogin) load();
  }, [hasLogin, load]);

  const until = waitUntil(status?.retryAt);

  // Re-render when the wait ends so the button comes back by itself.
  useEffect(() => {
    if (!until) return;
    const ms = until.diff(nowInStudio()).as("milliseconds") + 500;
    const t = setTimeout(() => tick((n) => n + 1), ms);
    return () => clearTimeout(t);
  }, [until]);

  const send = async () => {
    setError(null);
    setSending(true);
    try {
      const { data } = await sendClientPasswordReset(clientId);
      setStatus(data.data);
      toast.success(`Password reset link sent to ${email}`);
    } catch (err) {
      if (err?.details?.code === "COOLDOWN" && err.details.retryAt) setStatus((s) => ({ ...s, retryAt: err.details.retryAt }));
      else setError(err?.message ?? "Could not send the password reset link");
    } finally {
      setSending(false);
    }
  };

  return (
    <Block title="Gallery login" boxed>
      <ToneTag tone={info.tone}>{info.label}</ToneTag>
      {detail && <p className="mt-2 text-ink-muted">{detail}</p>}

      {hasLogin &&
        (status ? (
          <div className="mt-4 space-y-2">
            <ActionButton
              disabled={sending || Boolean(until)}
              onClick={send}
              tooltip="Emails the client a link to choose a new password. It works once and lasts 30 minutes."
            >
              {sending ? "Sending…" : "Send password reset link"}
            </ActionButton>
            {until && <p className="text-small text-ink-muted">You can send another at {until.toFormat("h:mm a")}.</p>}
            {status.last && <p className="text-small text-ink-muted">Last password reset link: {lastLine(status.last)}</p>}
            {status.last?.error && <AlertNote>{status.last.error}</AlertNote>}
            {error && <AlertNote>{error}</AlertNote>}
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-11 w-40 rounded" />
            <Skeleton className="h-3 w-48 rounded" />
          </div>
        ))}
    </Block>
  );
}

LoginBlock.propTypes = {
  clientId: PropTypes.number.isRequired,
  email: PropTypes.string,
  login: PropTypes.shape({ state: PropTypes.string, lastLoginAt: PropTypes.string, invitedAt: PropTypes.string }),
};
