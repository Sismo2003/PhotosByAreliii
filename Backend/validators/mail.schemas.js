// yup schemas for Admin · Mail (docs/mail.md).
import * as yup from 'yup';
import { ACTIONS } from '../services/email/mailbox.js';

const body = (shape) => yup.object(shape).noUnknown(true, 'Unknown field: ${unknown}');
const emptyToUndefined = (value, original) => (original === '' ? undefined : value);
const folder = () => yup.string().trim().min(1).max(200);
const uid = () => yup.number().strict().integer().positive();

// "Ana <ana@x.com>, bo@y.com" — each address checked.
const addressList = (label) =>
  yup
    .string()
    .trim()
    .max(2000)
    .test('emails', `Please check the ${label} field: one of the addresses isn’t valid.`, (v) =>
      !v ||
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .every((s) => yup.string().email().isValidSync(s.replace(/.*<|>.*/g, '').trim())),
    );

export const listQuery = yup.object({
  folder: folder().default('inbox'),
  page: yup.number().transform(emptyToUndefined).typeError('Invalid page').integer().min(1).default(1),
  q: yup.string().trim().max(200),
});

export const readQuery = yup.object({
  folder: folder().default('inbox'),
  images: yup.string().oneOf(['0', '1']).default('0'),
});

export const actionBody = body({
  folder: folder().required('folder is required'),
  uids: yup.array(uid().required()).min(1, 'Select at least one message').max(500).required(),
  action: yup.string().oneOf(ACTIONS, `action must be one of: ${ACTIONS.join(', ')}`).required(),
});

export const sendBody = body({
  mode: yup.string().oneOf(['new', 'reply', 'replyAll', 'forward']).required(),
  to: addressList('To').required('Please specify at least one recipient.'),
  cc: addressList('Cc'),
  bcc: addressList('Bcc'),
  subject: yup.string().trim().max(400).default(''),
  text: yup.string().max(100_000).default(''),
  original: body({ folder: folder().required(), uid: uid().required() }).default(undefined),
});
