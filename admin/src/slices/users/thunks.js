// Async actions of the Users slice. Loads write errors to the store; mutations resolve to
// { ok, data } | { ok: false, error } so the dialog can show the API's `error_message`.
import { createUser, deactivateUser, listUsers, reactivateUser, resendInvite, sendResetLink, updateUser } from "services/users";

import { useUsersStore } from "./store";

export async function loadUsersThunk() {
  const { _setList } = useUsersStore.getState();
  _setList({ loading: true, error: null });
  try {
    const { data } = await listUsers();
    _setList({ data: data.data, loading: false });
  } catch (err) {
    _setList({ loading: false, error: err.message ?? "Could not load the users" });
  }
}

async function run(call) {
  const { _setBusy } = useUsersStore.getState();
  _setBusy(true);
  try {
    const { data } = await call();
    useUsersStore.getState()._upsertUser(data.data);
    return { ok: true, data: data.data, message: data.message };
  } catch (err) {
    return { ok: false, error: err };
  } finally {
    useUsersStore.getState()._setBusy(false);
  }
}

export const createUserThunk = (body) => run(() => createUser(body));
export const updateUserThunk = (id, body) => run(() => updateUser(id, body));
export const resendInviteThunk = (id) => run(() => resendInvite(id));
export const sendResetLinkThunk = (id) => run(() => sendResetLink(id));
export const deactivateUserThunk = (id) => run(() => deactivateUser(id));
export const reactivateUserThunk = (id) => run(() => reactivateUser(id));
