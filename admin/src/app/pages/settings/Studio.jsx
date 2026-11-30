// Settings → Studio (database/handoff.md §4.10, StudioSettings). Written from Areli's questions:
//   1. "Where do clients send the deposit?" — Zelle and Cash App, with the card exactly as the
//      "Accepted — pay the deposit" email shows it. The client's Payments page shows the same.
//   2. "How long do they have to pay?"      — deadline after accepting + when the reminder goes out.
// The deposit percent is on the website too, so it is shown here but not edited (ask Alexis).
// Nothing is saved until "Save"; the bar at the bottom appears only when something changed.
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import PropTypes from "prop-types";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { Skeleton } from "components/ui";
import { getStudioSettings, saveStudioSettings } from "services/studio";
import { nowInStudio } from "utils/date";
import { formatPhone, isValidPhone } from "utils/phone";

import { AlertNote } from "../bookings/parts";
import { Field, inputClass } from "../bookings/new/fields";
import { SaveBar } from "./email/EmailSettingsPage";
import { Group } from "./email/parts";
import { templatePath } from "./email/labels";

const DEPOSIT_EMAIL = "booking.accepted_pay_deposit";

const showZelle = (v) => (v && !v.includes("@") ? formatPhone(v) : v ?? "");

const fromSettings = (s) => ({
  zelleHandle: showZelle(s.zelleHandle),
  cashAppHandle: s.cashAppHandle ?? "",
  depositDueHours: String(s.depositDueHours),
  depositReminderHours: String(s.depositReminderHours),
});

const toBody = (v) => ({
  zelleHandle: v.zelleHandle.trim(),
  cashAppHandle: v.cashAppHandle.trim(),
  depositDueHours: Number(v.depositDueHours),
  depositReminderHours: Number(v.depositReminderHours),
});

/** The first problem of the form, in the same words as the API. */
function problemOf(v) {
  const zelle = v.zelleHandle.trim();
  if (zelle && (zelle.includes("@") ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(zelle) : !isValidPhone(zelle))) {
    return "Zelle needs the email or US phone number of the account";
  }
  const due = Number(v.depositDueHours);
  const reminder = Number(v.depositReminderHours);
  if (!due) return "Enter how long clients have to pay";
  if (!reminder) return "Enter when the reminder goes out";
  if (reminder >= due) return "The reminder has to go out before the deadline";
  return null;
}

export default function StudioSettings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    getStudioSettings()
      .then(({ data: res }) => setData(res.data))
      .catch((e) => setError(e.message ?? "Could not load the studio settings"));
  }, []);

  if (error) return <AlertNote className="mt-8">{error}</AlertNote>;
  if (!data) return <StudioSkeleton />;
  // Re-mount after Save so the form starts clean from what the server kept.
  return <StudioForm key={JSON.stringify(data)} saved={data} onSaved={setData} />;
}

function StudioForm({ saved, onSaved }) {
  const base = useMemo(() => fromSettings(saved), [saved]);
  const [v, setV] = useState(base);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const set = (next) => setV((prev) => ({ ...prev, ...next }));
  const dirty = Object.keys(v).some((k) => v[k] !== base[k]);
  const hours = (e) => e.target.value.replace(/\D/g, "").slice(0, 3);

  const save = async () => {
    const problem = problemOf(v);
    if (problem) return setFormError(problem);
    setFormError(null);
    setBusy(true);
    try {
      const { data: res } = await saveStudioSettings(toBody(v));
      toast.success("Studio settings saved");
      onSaved(res.data);
    } catch (e) {
      setFormError(e.message ?? "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl pt-8 pb-28">
      <div className="divide-y divide-line">
        <Group title="How clients pay" hint="Shown in the deposit emails and on your client’s Payments page. Leave one empty to hide it.">
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Field label="Zelle" optional hint="The email or phone number your Zelle is under.">
              {(p) => (
                <input
                  {...p}
                  autoComplete="off"
                  placeholder="you@example.com or (480) 555-0100"
                  value={v.zelleHandle}
                  onChange={(e) => set({ zelleHandle: e.target.value })}
                  onBlur={() => set({ zelleHandle: showZelle(v.zelleHandle.trim()) })}
                  className={inputClass}
                />
              )}
            </Field>
            <Field label="Cash App" optional hint="Your $cashtag.">
              {(p) => (
                <input
                  {...p}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="$yourcashtag"
                  value={v.cashAppHandle}
                  onChange={(e) => set({ cashAppHandle: e.target.value.replace(/\s/g, "") })}
                  onBlur={() => {
                    const tag = v.cashAppHandle.replace(/^\$+/, "");
                    set({ cashAppHandle: tag ? `$${tag}` : "" });
                  }}
                  className={inputClass}
                />
              )}
            </Field>
          </div>
          <DepositCardPreview zelle={v.zelleHandle.trim()} cashApp={v.cashAppHandle.trim()} dueHours={Number(v.depositDueHours) || 0} />
        </Group>

        <Group title="Deposit" hint={`${saved.depositPercent}% of the total, non-refundable — the same as on your website.`}>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Field label="Time to pay" hint="Hours after you accept a request. Then the booking shows “Deposit overdue”.">
              {(p) => <input {...p} inputMode="numeric" value={v.depositDueHours} onChange={(e) => set({ depositDueHours: hours(e) })} className={inputClass} />}
            </Field>
            <Field label="Reminder" hint="Hours before the deadline, only if it hasn’t been paid.">
              {(p) => <input {...p} inputMode="numeric" value={v.depositReminderHours} onChange={(e) => set({ depositReminderHours: hours(e) })} className={inputClass} />}
            </Field>
          </div>
        </Group>
      </div>

      <SaveBar
        show={dirty || Boolean(formError)}
        busy={busy}
        error={formError}
        onSave={save}
        onDiscard={() => {
          setV(base);
          setFormError(null);
        }}
      />
    </div>
  );
}

/** The "Deposit and how to pay" card of the email, with sample amounts and the typed accounts. */
function DepositCardPreview({ zelle, cashApp, dueHours }) {
  const due = nowInStudio().plus({ hours: dueHours }).toFormat("cccc, LLLL d, h:mm a");
  const rows = [
    ["Deposit", "$80"],
    ["Due by", `${due} Arizona time`],
    zelle && ["Zelle", showZelle(zelle)],
    cashApp && ["Cash App", cashApp.startsWith("$") ? cashApp : `$${cashApp}`],
  ].filter(Boolean);

  return (
    <div className="max-w-md">
      <div className="flex items-baseline justify-between gap-4">
        <p className="caps text-ink-muted">In the deposit email</p>
        <Link to={templatePath(DEPOSIT_EMAIL)} className="inline-flex items-center gap-1 text-small text-ink-muted underline underline-offset-4 hover:text-ink">
          See the email
          <ArrowTopRightOnSquareIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <dl aria-label="Deposit card preview" className="mt-3 bg-paper-alt px-5 py-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-6 py-1.5">
            <dt className="text-small text-ink-muted">{label}</dt>
            <dd className="text-right text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {!zelle && !cashApp && (
        <p className="mt-3 text-small text-warning">No account yet: the email tells clients to text you before sending any money.</p>
      )}
    </div>
  );
}

function StudioSkeleton() {
  return (
    <div aria-busy="true" className="max-w-3xl space-y-12 pt-8">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-6">
          <Skeleton className="h-3 w-32" />
          <div className="grid gap-8 sm:grid-cols-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
          {i === 0 && <Skeleton className="h-36 w-full max-w-md" />}
        </div>
      ))}
    </div>
  );
}

StudioForm.propTypes = { saved: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired };
DepositCardPreview.propTypes = { zelle: PropTypes.string, cashApp: PropTypes.string, dueHours: PropTypes.number };
