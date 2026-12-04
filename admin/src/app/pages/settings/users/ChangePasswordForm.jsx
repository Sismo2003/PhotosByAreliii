// "Change password" for your own row of Settings → Users. Current + new + repeat, with the same four
// rules the client portal shows (Backend/utils/password-rules.js checks again). On success you are
// signed out and land on /login with your email already filled in: only the new password is left.
import clsx from "clsx";
import PropTypes from "prop-types";
import { useState } from "react";
import { toast } from "sonner";

import { useAuthContext } from "app/contexts/auth/context";
import { LOGIN_URL } from "constants/app.constant";
import { changeMyPassword } from "services/users";

import { ActionButton, AlertNote } from "../../bookings/parts";
import { Field, inputClass } from "../../bookings/new/fields";

// Mirror of Backend/utils/password-rules.js (and client/src/utils/passwordRules.js).
const fold = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const nameWords = (name) => [...new Set(fold(name).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3))];
const RULES = [
  { key: "length", label: "More than 8 characters", test: (p) => p.length > 8 },
  { key: "uppercase", label: "At least 1 uppercase letter", test: (p) => /\p{Lu}/u.test(p) },
  { key: "number", label: "At least 1 number", test: (p) => /\p{Nd}/u.test(p) },
  { key: "noName", label: "Doesn’t contain your name", test: (p, name) => !nameWords(name).some((w) => fold(p).includes(w)) },
];

function PasswordInput({ value, onChange, autoComplete, shown, onToggle, ...rest }) {
  return (
    <div className="relative">
      <input {...rest} type={shown ? "text" : "password"} maxLength={128} autoComplete={autoComplete} value={value} onChange={onChange} className={clsx(inputClass, "pr-14")} />
      <button type="button" onClick={onToggle} aria-label={shown ? "Hide password" : "Show password"} className="caps absolute right-0 bottom-0 h-11 min-w-12 text-[0.6875rem] text-ink-muted hover:text-ink">
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}

export function ChangePasswordForm({ user, onCancel, onBusy }) {
  const { logout } = useAuthContext();
  const [values, setValues] = useState({ current: "", next: "", repeat: "" });
  const [shown, setShown] = useState(false);
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const checks = RULES.map((r) => ({ ...r, met: r.test(values.next, user.name ?? "") }));
  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (key === "next") setTouched(true);
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setTouched(true);
    const found = {};
    if (!values.current) found.current = "Enter your current password";
    if (!checks.every((c) => c.met)) found.next = "The new password doesn’t meet every rule yet";
    else if (values.next === values.current) found.next = "Choose a password different from the current one";
    if (values.repeat !== values.next) found.repeat = "The passwords don’t match";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    onBusy?.(true);
    try {
      await changeMyPassword({ currentPassword: values.current, newPassword: values.next });
    } catch (err) {
      setBusy(false);
      onBusy?.(false);
      if (err.details?.code === "WRONG_PASSWORD") return setErrors({ current: err.message });
      if (err.details?.code === "PASSWORD_RULES") return setErrors({ next: err.message });
      return setFormError(err.message ?? "Could not change the password");
    }
    toast.success("Password changed. Sign in with the new one.");
    // Sign out everywhere here, then /login with the email filled in (client/ SignIn reads login_hint).
    const params = new URLSearchParams({ login_hint: user.email, password: "updated" });
    await logout(`${LOGIN_URL}?${params}`);
  };

  return (
    <form noValidate onSubmit={submit} className="mt-6 min-h-0 space-y-5 overflow-y-auto">
      {/* Lets password managers save the new password under the right account. */}
      <input type="text" name="username" autoComplete="username" value={user.email} readOnly hidden />
      <Field label="Current password" error={errors.current}>
        {(p) => <PasswordInput {...p} autoComplete="current-password" value={values.current} onChange={set("current")} shown={shown} onToggle={() => setShown((s) => !s)} />}
      </Field>
      <Field label="New password" error={errors.next}>
        {(p) => <PasswordInput {...p} autoComplete="new-password" value={values.next} onChange={set("next")} shown={shown} onToggle={() => setShown((s) => !s)} />}
      </Field>
      <ul className="space-y-1.5" aria-label="Password rules">
        {checks.map((c) => {
          const state = !touched ? "idle" : c.met ? "met" : "unmet";
          return (
            <li key={c.key} className={clsx("flex items-center gap-2 text-small", { idle: "text-ink-muted", met: "text-success line-through decoration-1 dark:text-success-lighter", unmet: "text-alert" }[state])}>
              <span aria-hidden="true" className="w-3 text-center">
                {state === "met" ? "✓" : state === "unmet" ? "✕" : "·"}
              </span>
              {c.label}
              {state !== "idle" && <span className="sr-only">{state === "met" ? "(met)" : "(not met)"}</span>}
            </li>
          );
        })}
      </ul>
      <Field label="Repeat new password" error={errors.repeat}>
        {(p) => <PasswordInput {...p} autoComplete="new-password" value={values.repeat} onChange={set("repeat")} shown={shown} onToggle={() => setShown((s) => !s)} />}
      </Field>

      <p className="text-small text-ink-muted">You’ll be signed out on every device and sign in again with the new password.</p>
      {formError && <AlertNote>{formError}</AlertNote>}

      <div className="flex flex-wrap gap-3 pt-1">
        <ActionButton solid type="submit" disabled={busy}>
          {busy ? "Changing…" : "Change password"}
        </ActionButton>
        <ActionButton onClick={onCancel} disabled={busy}>
          Cancel
        </ActionButton>
      </div>
    </form>
  );
}

PasswordInput.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func,
  autoComplete: PropTypes.string,
  shown: PropTypes.bool,
  onToggle: PropTypes.func,
};
ChangePasswordForm.propTypes = {
  user: PropTypes.shape({ name: PropTypes.string, email: PropTypes.string }).isRequired,
  onCancel: PropTypes.func.isRequired,
  onBusy: PropTypes.func,
};
