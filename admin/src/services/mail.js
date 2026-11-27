// Mail API — docs/mail.md. Areli's Hostinger mailbox read live over IMAP (nothing is stored).
// Folder ids: inbox · starred · sent · drafts · spam · trash · archive, or a custom folder's path.
import axios from "utils/axios";

const BASE = "/admin/mail";

export const getFolders = () => axios.get(`${BASE}/folders`);

export const listMessages = ({ folder, page = 1, q }) =>
  axios.get(`${BASE}/messages`, { params: { folder, page, q: q || undefined } });

export const getMessage = (folder, uid, { images = false } = {}) =>
  axios.get(`${BASE}/messages/${uid}`, { params: { folder, images: images ? "1" : "0" } });

/** Same-origin link (cookie session): the browser downloads it. */
export const attachmentUrl = (folder, uid, index) =>
  `${axios.defaults.baseURL ?? "/api"}${BASE}/messages/${uid}/attachments/${index}?folder=${encodeURIComponent(folder)}`;

/** action: read | unread | star | unstar | archive | trash | spam | notSpam | moveToInbox | deleteForever */
export const mailAction = (folder, uids, action) => axios.post(`${BASE}/actions`, { folder, uids, action });

/** mode: new | reply | replyAll | forward — `original` = { folder, uid } for the last three. */
export const sendMail = (body) => axios.post(`${BASE}/send`, body);
