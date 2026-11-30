// Body of PUT /api/admin/settings/studio (Settings → Studio). Handles are normalized here so the
// emails and the portal always get the same shape: a Zelle phone becomes E.164 (libphonenumber-js),
// a Zelle email lower-case, and a Cash App cashtag starts with "$".
import * as yup from 'yup';
import { toE164 } from '../utils/phone.js';

const EMAIL = yup.string().email();

const zelle = yup
  .string()
  .trim()
  .max(254)
  .default('')
  .test('zelle', 'Zelle needs the email or US phone number of the account', (v) => !v || (v.includes('@') ? EMAIL.isValidSync(v) : Boolean(toE164(v))))
  .transform((v) => {
    const s = String(v ?? '').trim();
    if (!s) return '';
    if (s.includes('@')) return s.toLowerCase();
    return toE164(s) ?? s;
  });

// Cashtags: 1–20 letters, numbers or underscores, with at least one letter.
const cashApp = yup
  .string()
  .trim()
  .default('')
  .transform((v) => {
    const s = String(v ?? '').trim().replace(/\s+/g, '');
    return s ? `$${s.replace(/^\$+/, '')}` : '';
  })
  .matches(/^(\$(?=[A-Za-z0-9_]*[A-Za-z])[A-Za-z0-9_]{1,20})?$/, 'A Cash App $cashtag has 1–20 letters or numbers, like $photosbyareli');

const hours = (label, max) =>
  yup.number().typeError(`${label} is a number of hours`).integer(`${label} is a whole number of hours`).min(1, `${label}: at least 1 hour`).max(max, `${label}: at most ${max} hours`);

export const studioBody = yup
  .object({
    zelleHandle: zelle,
    cashAppHandle: cashApp,
    depositDueHours: hours('Time to pay', 336).required('Enter how long clients have to pay'),
    depositReminderHours: hours('Reminder', 335)
      .required('Enter when the reminder goes out')
      .test('before-due', 'The reminder has to go out before the deadline', function check(v) {
        return v == null || v < this.parent.depositDueHours;
      }),
  })
  .noUnknown();
