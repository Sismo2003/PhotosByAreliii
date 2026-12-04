// yup schemas for Settings → Users (docs/api-users.md). Bodies reject unknown fields.
import * as yup from 'yup';
import { USERNAME_HINT, USERNAME_RULE, normalizeUsername } from '../utils/username.js';

const body = (shape) => yup.object(shape).noUnknown(true, 'Unknown field: ${unknown}');
const emptyToUndefined = (value, original) => (original === '' ? undefined : value);
const emptyToNull = (value, original) => (original === '' ? null : value);

const fields = {
  name: yup.string().trim().max(120, 'Name is too long'),
  email: yup.string().trim().lowercase().max(190, 'Email is too long').email('Enter a valid email'),
  // Validated and normalized (E.164) with libphonenumber-js in the controller.
  phone: yup.string().trim().max(40, 'Phone is too long').transform(emptyToNull).nullable(),
  // Another way for them to sign in. Only shown here, in the admin (never on the sign-in page).
  username: yup
    .string()
    .transform((value, original) => (original === '' ? null : normalizeUsername(value)))
    .nullable()
    .matches(USERNAME_RULE, { message: USERNAME_HINT, excludeEmptyString: true }),
};

export const createUserBody = body({
  ...fields,
  name: fields.name.required('Name is required'),
  email: fields.email.required('Email is required'),
});

// Every field optional: send only what changed.
export const updateUserBody = body({
  ...fields,
  name: fields.name.min(1, 'Name is required'),
  email: fields.email.min(1, 'Email is required'),
});

export const activityQuery = yup.object({
  page: yup.number().transform(emptyToUndefined).typeError('Invalid page').integer('Invalid page').min(1, 'Invalid page').default(1),
  pageSize: yup.number().transform(emptyToUndefined).typeError('Invalid pageSize').integer('Invalid pageSize').min(1, 'Invalid pageSize').max(100, 'pageSize is at most 100').default(25),
});

export const pongBody = body({
  connectionId: yup.string().trim().max(64).required('connectionId is required'),
  state: yup.string().oneOf(['active', 'idle'], 'state must be active or idle').required('state is required'),
});
