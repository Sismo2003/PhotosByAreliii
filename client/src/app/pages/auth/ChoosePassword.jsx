// /client/welcome · "Choose your password". A client who signed in with the password Areli generated
// (`mustChangePassword`) lands here before anything else; the API also refuses /api/client/* until
// it's done. Only "new" + "repeat": the temporary password was already proven at sign-in, so the API
// doesn't ask for it this first time. The rules (plus "passwords match") stay neutral until they start
// typing or leave the field, then turn green + struck through when met, red with an X when not.
// The API checks the rules again.
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import axios from "utils/axios";
import { useAuth } from "app/auth";
import { Button } from "components/ui";
import { LanguageSwitch } from "components/LanguageSwitch";
import { useDocumentTitle } from "hooks/useDocumentTitle";
import { Logo } from "components/Logo";
import { RULES, checkPassword, meetsAllRules } from "utils/passwordRules";
import { PasswordField, Rule } from "components/PasswordFields";

export default function ChoosePassword() {
  const { t } = useTranslation();
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  // A rule is only judged once they've typed in the field or left it.
  const [touched, setTouched] = useState({ next: false, again: false });
  const touch = (field) => setTouched((s) => (s[field] ? s : { ...s, [field]: true }));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  useDocumentTitle(t("password.title"));

  const names = useMemo(
    () => ({ firstName: user?.firstName, lastName: user?.lastName, displayName: user?.name }),
    [user?.firstName, user?.lastName, user?.name],
  );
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
      const { data } = await axios.post("/auth/change-password", { newPassword: next });
      setUser(data.data);
      navigate("/client", { replace: true });
    } catch (err) {
      if (err.code === "SAME_AS_TEMPORARY") setFormError(t("password.errors.sameAsTemporary"));
      else if (err.code === "ALREADY_CHOSEN") setFormError(t("password.errors.alreadyChosen"));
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

      <form onSubmit={submit} noValidate className="mx-auto my-auto flex w-full max-w-[416px] flex-col gap-5 py-10">
        <div>
          <h1 className="mb-2.5 text-title-l tracking-[-0.01em] text-ink">{t("password.title")}</h1>
          <p className="text-body text-ink-muted">{t("password.subtitle")}</p>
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
        <button type="button" onClick={logout} className="caps min-h-11 text-ink-muted hover:text-ink">
          {t("profile.signOut")}
        </button>
      </form>
    </main>
  );
}
