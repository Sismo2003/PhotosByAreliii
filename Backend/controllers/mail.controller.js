// Admin · Mail — Hostinger mailbox read live over IMAP (services/email/mailbox.js). Nothing is stored.
import ClientModel from '../models/client.model.js';
import { sendMail } from '../services/email/compose.js';
import { safeEmailHtml } from '../services/email/message-html.js';
import { applyAction, listFolders, listMessages, mailboxAddress, mailboxQuota, readMessage } from '../services/email/mailbox.js';
import { parseId, sendError } from '../utils/http.js';

const send = (res, status, data, message) => res.status(status).json({ message, data, error: false });

const handler = (run, message, failure) => async (req, res) => {
  try {
    return send(res, 200, await run(req), message);
  } catch (error) {
    return sendError(res, error, failure);
  }
};

const addresses = (field) => (field?.value ?? []).map((a) => ({ name: a.name || '', address: (a.address || '').toLowerCase() }));

// GET /api/admin/mail/folders
// `quota`: how full the mailbox is (null when the server doesn't report it).
export const getFolders = handler(async () => {
  const folders = await listFolders();
  return { folders, me: mailboxAddress(), quota: await mailboxQuota() };
}, 'Folders loaded', 'Failed to load your folders');

// GET /api/admin/mail/messages?folder&page&q
export const getMessages = handler(async (req) => {
  const result = await listMessages(req.valid.query);
  const clients = await ClientModel.byEmails(result.items.map((m) => m.from?.address).filter(Boolean));
  return { ...result, items: result.items.map((m) => ({ ...m, client: clients.get(m.from?.address) ?? null })) };
}, 'Messages loaded', 'Failed to load your mail');

// GET /api/admin/mail/messages/:uid?folder&images=1
export const getMessage = handler(async (req) => {
  const { folder, images } = req.valid.query;
  const { uid, flags, parsed } = await readMessage({ folder, uid: parseId(req.params.uid, 'uid') });
  const from = addresses(parsed.from)[0] ?? null;
  const source = parsed.html || (parsed.textAsHtml ?? '');
  const { html, blockedImages } = safeEmailHtml(source, { showImages: images === '1' });
  const clients = await ClientModel.byEmails(from ? [from.address] : []);
  return {
    uid,
    folder,
    subject: parsed.subject ?? '',
    from,
    to: addresses(parsed.to),
    cc: addresses(parsed.cc),
    replyTo: addresses(parsed.replyTo),
    date: parsed.date?.toISOString() ?? null,
    flagged: flags?.has('\\Flagged') ?? false,
    html,
    blockedImages,
    attachments: (parsed.attachments ?? [])
      .map((a, index) => ({ index, filename: a.filename || 'attachment', contentType: a.contentType, size: a.size, inline: a.contentDisposition === 'inline' && Boolean(a.cid) }))
      .filter((a) => !a.inline),
    client: from ? (clients.get(from.address) ?? null) : null,
  };
}, 'Message loaded', 'Failed to open the message');

// GET /api/admin/mail/messages/:uid/attachments/:index?folder — always a download, never shown inline.
export const downloadAttachment = async (req, res) => {
  try {
    const { parsed } = await readMessage({ folder: req.valid.query.folder, uid: parseId(req.params.uid, 'uid'), markSeen: false });
    const a = parsed.attachments?.[Number(req.params.index)];
    if (!a) return res.status(404).json({ error_message: 'This attachment doesn’t exist anymore', message: 'Not found', error: true });
    const name = (a.filename || 'attachment').replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(a.content);
  } catch (error) {
    return sendError(res, error, 'Failed to download the attachment');
  }
};

// POST /api/admin/mail/actions { folder, uids, action }
export const postAction = handler((req) => applyAction(req.valid.body), 'Done', 'Failed to update the messages');

// POST /api/admin/mail/send
export const postSend = handler((req) => sendMail(req.valid.body), 'Message sent', 'Failed to send the message');
