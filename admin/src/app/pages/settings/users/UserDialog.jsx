// Add user / Edit user. A new user gets an email to choose their password (72 h link); until then the
// row says "Invited". Editing also offers: Activity, Resend invite, Deactivate / Reactivate, and
// Change password (your own row) or Send password reset link (anyone else who already chose a password).
// Deactivate is a soft delete: they can't sign in, their open sessions end, their history stays.
import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { createUserThunk, deactivateUserThunk, reactivateUserThunk, resendInviteThunk, sendResetLinkThunk, updateUserThunk, useUsersStore } from "slices";
import { formatDate, nowInStudio, toStudio } from "utils/date";
import { formatPhoneInput } from "utils/phone";

import { ActionButton, AlertNote } from "../../bookings/parts";
import { Field, inputClass } from "../../bookings/new/fields";
import { Presence } from "./cells";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { accountLabel } from "./labels";
import { Modal } from "./Modal";
import { validateUser } from "./schema";

const EMPTY = { name: "", email: "", phone: "", username: "" };
const valuesOf = (user) => (user ? { name: user.name ?? "", email: user.email ?? "", phone: user.phone ?? "", username: user.username ?? "" } : EMPTY);

/** Only what changed, "" → null for the optional fields. */
function changesOf(before, values) {
  const out = {};
  for (const key of Object.keys(values)) {
    const next = values[key].trim();
    if (next !== (before[key] ?? "").trim()) out[key] = next === "" && (key === "phone" || key === "username") ? null : next;
  }
  return out;
}

/** The 5-minute wait between links (Backend services/password-reset.js COOLDOWN) → how long is left. */
function errorMessage(error) {
  const retryAt = error?.details?.code === "COOLDOWN" && toStudio(error.details.retryAt);
  if (!retryAt) return error?.message ?? "Something went wrong";
  const minutes = Math.max(1, Math.ceil(retryAt.diff(nowInStudio(), "minutes").minutes));
  return `You can send another link in ${minutes} ${minutes === 1 ? "minute" : "minutes"} (${retryAt.toFormat("h:mm a")}).`;
}

export function UserDialog({ show, user, onClose, onActivity }) {
  const busy = useUsersStore((s) => s.busy);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const editing = Boolean(user);

  useEffect(() => {
    if (!show) return;
    setValues(valuesOf(user));
    setErrors({});
    setFormError(null);
    setConfirming(false);
    setChangingPassword(false);
    setPasswordBusy(false);
    // Reset only when the dialog opens or switches person, not when the row updates live.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, user?.id]);

  const set = (key) => (e) => {
    const value = key === "phone" ? formatPhoneInput(e.target.value, values.phone) : e.target.value;
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const fail = (res) => {
    const field = res.error?.details?.field;
    if (field) setErrors((x) => ({ ...x, [field]: res.error.message }));
    else setFormError(res.error?.message ?? "Something went wrong");
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const found = validateUser(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    if (!editing) {
      const res = await createUserThunk({
        name: values.name.trim(),
        email: values.email.trim(),
        ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
        ...(values.username.trim() ? { username: values.username.trim().toLowerCase() } : {}),
      });
      if (!res.ok) return fail(res);
      toast.success(`Invite sent to ${res.data.email}`);
      return onClose();
    }

    const changes = changesOf(valuesOf(user), values);
    if (!Object.keys(changes).length) return onClose();
    const res = await updateUserThunk(user.id, changes);
    if (!res.ok) return fail(res);
    toast.success("User saved");
    onClose();
  };

  const act = async (thunk, done) => {
    setFormError(null);
    const res = await thunk(user.id);
    if (!res.ok) return setFormError(errorMessage(res.error));
    toast.success(done);
    setConfirming(false);
  };

  const account = user && accountLabel(user);

  return (
    <Modal
      show={show}
      onClose={onClose}
      locked={busy || passwordBusy}
      title={changingPassword ? "Change password" : editing ? user.name || user.email : "Add user"}
      subtitle={
        changingPassword ? (
          user.email
        ) : editing ? (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Presence user={user} />
            {user.status !== "active" && <span>· {account.label}</span>}
          </span>
        ) : (
          "They get an email to choose their password. The link lasts 3 days."
        )
      }
    >
      {changingPassword ? (
        <ChangePasswordForm user={user} onBusy={setPasswordBusy} onCancel={() => setChangingPassword(false)} />
      ) : confirming ? (
        <div className="mt-6 space-y-6">
          <p className="text-body text-ink">
            {user.name || user.email} won’t be able to sign in and their open sessions end now. Their activity stays, and you can reactivate them later.
          </p>
          {formError && <AlertNote>{formError}</AlertNote>}
          <div className="flex flex-wrap gap-3">
            <ActionButton danger disabled={busy} onClick={() => act(deactivateUserThunk, "User deactivated")}>
              {busy ? "Deactivating…" : "Deactivate"}
            </ActionButton>
            <ActionButton disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </ActionButton>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="mt-6 min-h-0 space-y-5 overflow-y-auto">
          <Field label="Name" error={errors.name}>
            {(p) => <input {...p} autoComplete="off" value={values.name} onChange={set("name")} className={inputClass} />}
          </Field>
          <Field label="Email" error={errors.email} hint={editing && user.status === "invited" ? "Changed it? Send the invite again so it reaches the new address." : undefined}>
            {(p) => <input {...p} type="email" autoComplete="off" value={values.email} onChange={set("email")} className={inputClass} />}
          </Field>
          <Field label="Phone" optional error={errors.phone}>
            {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set("phone")} className={inputClass} />}
          </Field>
          <Field label="Username" optional error={errors.username} hint="Another way to sign in, besides email and phone.">
            {(p) => <input {...p} autoComplete="off" autoCapitalize="none" spellCheck={false} value={values.username} onChange={set("username")} className={inputClass} />}
          </Field>

          {editing && user.status === "invited" && (
            <p className="text-small text-ink-muted">
              {user.inviteExpiresAt ? `Invite link valid until ${formatDate(user.inviteExpiresAt, "LLL d, h:mm a")}.` : "The invite link expired."}
            </p>
          )}

          {formError && <AlertNote>{formError}</AlertNote>}

          <div className="flex flex-wrap gap-3 pt-1">
            <ActionButton solid type="submit" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save" : "Send invite"}
            </ActionButton>
            <ActionButton onClick={onClose} disabled={busy}>
              Cancel
            </ActionButton>
          </div>

          {editing && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-4">
              <button type="button" className="caps min-h-11 text-ink-muted hover:text-ink" onClick={() => onActivity(user.id)}>
                Activity
              </button>
              {user.status === "invited" && (
                <button type="button" disabled={busy} className="caps min-h-11 text-ink-muted hover:text-ink disabled:opacity-40" onClick={() => act(resendInviteThunk, `Invite sent again to ${user.email}`)}>
                  Resend invite
                </button>
              )}
              {user.isMe && (
                <button type="button" disabled={busy} className="caps min-h-11 text-ink-muted hover:text-ink disabled:opacity-40" onClick={() => setChangingPassword(true)}>
                  Change password
                </button>
              )}
              {!user.isMe && user.status === "active" && (
                <button
                  type="button"
                  disabled={busy}
                  data-tooltip
                  data-tooltip-content="Emails them a link to choose a new password. It works once and lasts 30 minutes."
                  className="caps min-h-11 text-ink-muted hover:text-ink disabled:opacity-40"
                  onClick={() => act(sendResetLinkThunk, `Password reset link sent to ${user.email}`)}
                >
                  Send password reset link
                </button>
              )}
              {!user.isMe && user.status !== "deactivated" && (
                <button type="button" disabled={busy} className="caps min-h-11 text-alert hover:opacity-80 disabled:opacity-40" onClick={() => setConfirming(true)}>
                  Deactivate
                </button>
              )}
              {user.status === "deactivated" && (
                <button type="button" disabled={busy} className="caps min-h-11 text-ink-muted hover:text-ink disabled:opacity-40" onClick={() => act(reactivateUserThunk, "User reactivated")}>
                  Reactivate
                </button>
              )}
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}

UserDialog.propTypes = {
  show: PropTypes.bool,
  user: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onActivity: PropTypes.func.isRequired,
};
