// yup schemas for Admin · Availability (docs/api-availability.md). Times are "HH:mm", Phoenix time.
import * as yup from 'yup';

const body = (shape) => yup.object(shape).noUnknown(true, 'Unknown field: ${unknown}');
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_TIMES_PER_DAY = 24;
export const MAX_LABEL = 40;
export const MAX_REASON = 120;

const time = () => yup.string().strict().matches(TIME, 'Times look like 08:00 or 17:15');
const unique = (list) => new Set(list ?? []).size === (list ?? []).length;

const dayShape = body({
  weekday: yup.number().strict().required().integer().min(0).max(6),
  open: yup.boolean().strict().required('open is required'),
  times: yup
    .array(body({ startTime: time().required(), label: yup.string().trim().max(MAX_LABEL, `Keep labels under ${MAX_LABEL} characters`).nullable() }))
    .required()
    .max(MAX_TIMES_PER_DAY, 'Too many times in one day')
    .test('unique', 'The same time is listed twice', (list) => unique(list?.map((t) => t.startTime)))
    .test('open-needs-time', 'An open day needs at least one time', function check(list) {
      return !this.parent.open || (list?.length ?? 0) > 0;
    }),
});

export const weekBody = body({
  days: yup
    .array(dayShape)
    .required('days is required')
    .length(7, 'Send the 7 days of the week')
    .test('weekdays', 'Each weekday once, 0 (Sunday) to 6', (list) => unique(list?.map((d) => d.weekday))),
});

export const dayBody = body({
  closed: yup.boolean().strict().required('closed is required'),
  reason: yup.string().trim().max(MAX_REASON, `Keep the note under ${MAX_REASON} characters`).nullable(),
  closedTimes: yup
    .array(time().required())
    .default([])
    .max(MAX_TIMES_PER_DAY)
    .test('unique', 'The same time is listed twice', unique),
});
