// The pieces of the "choose a password" forms (/client/welcome and /client/reset-password): a password
// input with Show/Hide and one rule of the checklist. A rule stays neutral until they start typing or
// leave the field, then turns green + struck through when met, red with an X when not.
import PropTypes from "prop-types";
import { useId } from "react";
import { useTranslation } from "react-i18next";

// state: idle (not checked yet) | met | unmet
const MARK = {
  idle: "border-line-strong text-transparent",
  met: "border-success bg-success text-white dark:border-success-lighter dark:bg-success-lighter dark:text-dark-900",
  unmet: "border-error text-error dark:border-error-lighter dark:text-error-lighter",
};
const TEXT = {
  idle: "text-ink-muted",
  met: "text-success line-through decoration-1 dark:text-success-lighter",
  unmet: "text-error dark:text-error-lighter",
};

function Mark({ state }) {
  return (
    <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center border transition-colors ${MARK[state]}`}>
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        {state === "unmet" ? (
          <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" strokeLinecap="round" />
        ) : (
          <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </span>
  );
}

export function Rule({ state, children }) {
  const { t } = useTranslation();
  return (
    <li className={`flex items-center gap-2.5 text-small transition-colors ${TEXT[state]}`}>
      <Mark state={state} />
      <span>{children}</span>
      {state !== "idle" && <span className="sr-only">{state === "met" ? t("password.met") : t("password.notMet")}</span>}
    </li>
  );
}

export function PasswordField({ label, shown, onToggle, ...input }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="input-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? "text" : "password"}
          maxLength={128}
          className="form-input-base form-input border-gray-300 pr-16 focus:border-primary-600 dark:border-dark-450 dark:focus:border-primary-500"
          {...input}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={shown ? t("signIn.hidePassword") : t("signIn.showPassword")}
          className="caps absolute inset-y-0 right-0 min-w-14 text-[0.6875rem] text-ink-muted hover:text-ink"
        >
          {shown ? t("signIn.hide") : t("signIn.show")}
        </button>
      </div>
    </div>
  );
}

Mark.propTypes = { state: PropTypes.oneOf(["idle", "met", "unmet"]).isRequired };
Rule.propTypes = { state: PropTypes.oneOf(["idle", "met", "unmet"]).isRequired, children: PropTypes.node };
PasswordField.propTypes = { label: PropTypes.string.isRequired, shown: PropTypes.bool, onToggle: PropTypes.func.isRequired };
