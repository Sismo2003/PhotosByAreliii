// Settings → Business hours — when clients can book (docs/api-availability.md).
//   Weekly hours: which weekdays Areli works and at what times (AvailabilitySlot).
//   Days off: close a whole day (BlockedDate) or single times of a day (BlockedTime).
// /book on the landing offers only these times, and the Bookings calendar greys out the rest.
// Every change saves right away; there is no Save button for the page.
import clsx from "clsx";

import { Section } from "components/shared/layout/Section";
import { useSectionSkin } from "components/shared/layout/useSectionSkin";

import { DaysOff } from "./DaysOff";
import { useMonth, useWeek } from "./useAvailability";
import { WeeklyHours } from "./WeeklyHours";

export default function BusinessHoursPage() {
  const { isShadow } = useSectionSkin();
  const { week, error: weekError, saving, update, version } = useWeek();
  const month = useMonth(version);

  return (
    <div className="pt-8">
      <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <Section as="section" aria-labelledby="weekly-hours" className={clsx(isShadow && "py-5")}>
          <h2 id="weekly-hours" className="caps text-ink-muted">
            Weekly hours
          </h2>
          <div className="mt-3">
            {weekError ? <p className="py-6 text-ink-muted">{weekError}</p> : <WeeklyHours week={week} saving={saving} onChange={update} />}
          </div>
        </Section>

        <Section as="section" aria-labelledby="days-off" className={clsx(isShadow && "py-5")}>
          <h2 id="days-off" className="caps text-ink-muted">
            Days off
          </h2>
          <p className="mt-1 text-small text-ink-muted">Tap a day to close it, or to close some of its times.</p>
          <div className={clsx("mt-4", !isShadow && "border-t border-line pt-4")}>
            <DaysOff
              month={month.month}
              onMonthChange={month.setMonth}
              data={month.data}
              loading={month.loading}
              error={month.error}
              onSaveDay={month.updateDay}
              onRetry={month.reload}
            />
          </div>
        </Section>
      </div>
    </div>
  );
}
