// /client/reset-password#t=… — the page the emailed links open (docs/recuperar-password-plan.md):
//   RESET  "Forgot password" (30 min)        → "Choose a new password"
//   INVITE a new admin from Settings → Users (72 h) → "Welcome — choose your password"
// The token travels in the fragment (never reaches nginx or a log) and is wiped from the address bar
// at once. The API checks the link first (and gives the name for the "no name" rule), then sets the
// password; every session ends and they sign in on /login with it. Works for clients and admins.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import axios from "utils/axios";
import { Button, Skeleton } from "components/ui";
import { LanguageSwitch } from "components/LanguageSwitch";
import { Logo } from "components/Logo";
import { PasswordField, Rule } from "components/PasswordFields";
import { useDocumentTitle } from "hooks/useDocumentTitle";
import { LOGIN_PATH } from "constants/app.constant";
import { RULES, checkPassword, meetsAllRules } from "utils/passwordRules";

// Read once, before anything renders, then removed from the URL (and from history).
function takeToken() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("t");
  if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  return token;
}

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [token] = useState(takeToken);
  // checking | ready | invalid
  const [link, setLink] = useState({ state: token ? "checking" : "invalid", names: null, purpose: null });
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [touched, setTouched] = useState({ next: false, again: false });
  const touch = (field) => setTouched((s) => (s[field] ? s : { ...s, [field]: true }));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  const invite = link.purpose === "INVITE";
  useDocumentTitle(invite ? t("reset.inviteTitle") : t("reset.title"));

  useEffect(() => {
    if (!token) return;
    axios
      .post("/auth/reset-password/check", { token })
      .then(({ data }) => setLink({ state: "ready", names: data.data, purpose: data.data.purpose }))
      .catch(() => setLink({ state: "invalid", names: null, purpose: null }));
  }, [token]);

  const names = useMemo(() => link.names ?? {}, [link.names]);
  const checks = checkPassword(next, names);
  const matches = next.length > 0 && again === next;
  const canSave = !busy && meetsAllRules(checks) && matches;
  const stateOf = (met, isTouched) => (!isTouched ? "idle" : met ? "met" : "unmet");

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setFormError(null);
    try {
      await axios.post("/auth/reset-password", { token, newPassword: next });
      navigate(`${LOGIN_PATH}?password=updated`, { replace: true });
    } catch (err) {
      if (err.code === "INVALID_TOKEN") setLink({ state: "invalid", names: null, purpose: null });
      else if (err.status === 429) setFormError(t("signIn.errors.tooMany"));
      else setFormError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="min-h-100vh flex flex-col bg-paper px-4 pt-[calc(var(--safe-top)+2rem)] pb-[calc(var(--safe-bottom)+2rem)] sm:px-12">
      <div className="mx-auto flex w-full max-w-[416px] items-center justify-between">
        <Logo className="h-12" />
        <LanguageSwitch />
      </div>

      <div className="mx-auto my-auto flex w-full max-w-[416px] flex-col gap-5 py-10">
        {link.state === "checking" && (
          <div aria-busy="true" className="flex flex-col gap-5">
            <Skeleton className="h-9 w-3/4 rounded" />
            <Skeleton className="h-4 w-full rounded" />
            <Skeleton className="h-11 w-full rounded" />
            <Skeleton className="h-11 w-full rounded" />
          </div>
        )}

        {link.state === "invalid" && (
          <div>
            <h1 className="mb-2.5 text-title-l tracking-[-0.01em] text-ink">{t("reset.invalidTitle")}</h1>
            <p className="text-body text-ink-muted">{t("reset.invalidText")}</p>
            <a href={LOGIN_PATH} className="caps mt-7 inline-flex min-h-11 items-center text-ink underline underline-offset-4">
              {t("reset.toSignIn")}
            </a>
          </div>
        )}

        {link.state === "ready" && (
          <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <div>
              <h1 className="mb-2.5 text-title-l tracking-[-0.01em] text-ink">
                {invite ? t("reset.inviteTitle", { name: names.firstName || names.displayName || "" }) : t("reset.title")}
              </h1>
              <p className="text-body text-ink-muted">{invite ? t("reset.inviteSubtitle") : t("reset.subtitle")}</p>
            </div>

            <PasswordField
              label={t("password.new")}
              autoComplete="new-password"
              value={next}
              onChange={(e) => {
                setNext(e.target.value);
                touch("next");
              }}
              onBlur={() => touch("next")}
              shown={shown}
              onToggle={() => setShown((v) => !v)}
            />
            <PasswordField
              label={t("password.repeat")}
              autoComplete="new-password"
              value={again}
              onChange={(e) => {
                setAgain(e.target.value);
                touch("again");
              }}
              onBlur={() => touch("again")}
              shown={shown}
              onToggle={() => setShown((v) => !v)}
            />

            <ul aria-label={t("password.rulesLabel")} aria-live="polite" className="-mt-1 flex flex-col gap-2">
              {RULES.map(({ key, label }) => (
                <Rule key={key} state={stateOf(checks[key], touched.next)}>
                  {t(label)}
                </Rule>
              ))}
              <Rule state={stateOf(matches, touched.again)}>{t("password.rules.match")}</Rule>
            </ul>

            {formError && (
              <p role="alert" className="text-small text-alert">
                {formError}
              </p>
            )}

            <Button type="submit" color="primary" className="min-h-12 w-full" disabled={!canSave}>
              {busy ? t("password.saving") : t("password.save")}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
