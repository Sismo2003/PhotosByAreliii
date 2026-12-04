// Settings → Users API (Backend/routes/user.routes.js, docs/api-users.md). Admin only.
import axios from "utils/axios";

const BASE = "/admin/users";

export const listUsers = () => axios.get(BASE);
/** { name, email, phone?, username? } → the invite email goes out. */
export const createUser = (body) => axios.post(BASE, body);
/** Only the fields that changed. */
export const updateUser = (id, body) => axios.patch(`${BASE}/${id}`, body);
export const resendInvite = (id) => axios.post(`${BASE}/${id}/invite`);
/** Another admin: the "Forgot password" email (30-minute link). 5-minute wait between sends. */
export const sendResetLink = (id) => axios.post(`${BASE}/${id}/reset-link`);
/** Your own password (Backend auth.controller changePassword). Wrong current one → 400 WRONG_PASSWORD. */
export const changeMyPassword = (body) => axios.post("/auth/change-password", body);
export const deactivateUser = (id) => axios.post(`${BASE}/${id}/deactivate`);
export const reactivateUser = (id) => axios.post(`${BASE}/${id}/reactivate`);
/** → { total, page, pageSize, rows: [{ id, type, message, createdAt, device, ip, target }] } */
export const getUserActivity = (id, { page, pageSize }) => axios.get(`${BASE}/${id}/activity`, { params: { page, pageSize } });

// Presence (Backend/routes/presence.routes.js): the stream is opened by utils/presence.js.
export const PRESENCE_STREAM_URL = "/api/admin/presence/stream";
export const sendPresencePong = (connectionId, state) => axios.post("/admin/presence/pong", { connectionId, state });
