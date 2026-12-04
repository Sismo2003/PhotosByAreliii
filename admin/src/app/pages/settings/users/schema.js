// Validation of the Add user / Edit user form (yup). The backend validates again.
import * as yup from "yup";

import { isValidPhone } from "utils/phone";

// Same rule as Backend/utils/username.js.
const USERNAME_RULE = /^[a-z][a-z0-9._-]{2,29}$/;

const schema = yup.object({
  name: yup.string().trim().required("Name is required").max(120, "Name is too long"),
  email: yup.string().trim().required("Email is required").email("Enter a valid email"),
  phone: yup.string().trim().test("phone", "Enter a valid phone number", (v) => !v || isValidPhone(v)),
  username: yup
    .string()
    .trim()
    .lowercase()
    .test("username", "3–30 letters, numbers, dots, dashes or underscores, starting with a letter", (v) => !v || USERNAME_RULE.test(v)),
});

/** → { field: message } (empty when valid). */
export function validateUser(values) {
  try {
    schema.validateSync(values, { abortEarly: false });
    return {};
  } catch (err) {
    const errors = {};
    for (const e of err.inner ?? []) if (!errors[e.path]) errors[e.path] = e.message;
    return errors;
  }
}
