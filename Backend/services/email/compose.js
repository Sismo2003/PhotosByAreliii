// Compose / Reply / Reply all / Forward from Admin · Mail (docs/mail.md). Builds the message once,
// sends it through the same SMTP transport as the system emails and copies it to Sent over IMAP
// (Hostinger doesn't keep a copy of SMTP sends), so Areli sees it in webmail and on her phone too.
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import { DateTime } from 'luxon';
import { HttpError } from '../../utils/http.js';
import { STUDIO_ZONE } from '../../utils/date.js';
import { appendToSent, mailboxAddress, markAnswered, readMessage } from './mailbox.js';
import { getSettings } from './settings.js';
import { getTransport, recipientAllowed, USES_MAILPIT } from './transport.js';

const prefixed = (prefix, subject) => (new RegExp(`^${prefix}:`, 'i').test(subject ?? '') ? subject : `${prefix}: ${subject ?? ''}`.trim());
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const toHtml = (text) => `<div style="white-space:pre-wrap">${escapeHtml(text)}</div>`;
const who = (a) => (a?.name ? `${a.name} <${a.address}>` : a?.address ?? '');

function quoteHeader(parsed) {
  const when = parsed.date ? DateTime.fromJSDate(parsed.date).setZone(STUDIO_ZONE).toFormat("ccc, LLL d, yyyy 'at' h:mm a") : '';
  return `On ${when} ${who(parsed.from?.value?.[0])} wrote:`;
}

function forwardHeader(parsed) {
  const when = parsed.date ? DateTime.fromJSDate(parsed.date).setZone(STUDIO_ZONE).toFormat("ccc, LLL d, yyyy 'at' h:mm a") : '';
  return [
    '---------- Forwarded message ---------',
    `From: ${who(parsed.from?.value?.[0])}`,
    `Date: ${when}`,
    `Subject: ${parsed.subject ?? ''}`,
    `To: ${(parsed.to?.value ?? []).map(who).join(', ')}`,
  ].join('\n');
}

const quote = (text) => String(text ?? '').trimEnd().split('\n').map((l) => `> ${l}`).join('\n');

/**
 * @param input { mode: 'new'|'reply'|'replyAll'|'forward', to, cc, bcc, subject, text, original?: { folder, uid } }
 */
export async function sendMail(input) {
  const transport = getTransport();
  if (!transport) throw new HttpError(409, 'Connect your mailbox in Settings → Email to send mail.', { code: 'MAIL_NOT_SET_UP' });
  const settings = getSettings()?.email;
  const me = mailboxAddress();
  const fromAddress = USES_MAILPIT ? me : settings?.from.address || me;
  const from = settings?.from.name ? { name: settings.from.name, address: fromAddress } : fromAddress;

  const message = { from, to: input.to, cc: input.cc || undefined, bcc: input.bcc || undefined, subject: input.subject, text: input.text };
  let original = null;

  if (input.mode !== 'new') {
    if (!input.original) throw new HttpError(400, 'original is required to reply or forward');
    original = await readMessage({ ...input.original, markSeen: false });
    const p = original.parsed;
    if (input.mode === 'forward') {
      message.subject = input.subject || prefixed('Fwd', p.subject);
      message.text = `${input.text}\n\n${forwardHeader(p)}\n\n${p.text ?? ''}`;
      message.html = `${toHtml(input.text)}<br><div>${toHtml(forwardHeader(p))}<br>${p.html || toHtml(p.text ?? '')}</div>`;
      message.attachments = (p.attachments ?? [])
        .filter((a) => a.contentDisposition !== 'inline' || !a.cid)
        .map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType }));
    } else {
      message.subject = input.subject || prefixed('Re', p.subject);
      message.inReplyTo = p.messageId;
      message.references = [...(Array.isArray(p.references) ? p.references : p.references ? [p.references] : []), p.messageId].filter(Boolean);
      message.text = `${input.text}\n\n${quoteHeader(p)}\n${quote(p.text)}`;
      message.html = `${toHtml(input.text)}<br><div>${escapeHtml(quoteHeader(p))}<blockquote style="margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex">${p.html || toHtml(p.text ?? '')}</blockquote></div>`;
    }
  }
  if (!message.html) message.html = toHtml(message.text);

  const recipients = [input.to, input.cc, input.bcc].filter(Boolean).join(',').split(',').map((s) => s.trim()).filter(Boolean);
  const blocked = recipients.filter((r) => !recipientAllowed(r.replace(/.*<|>.*/g, '')));
  if (blocked.length) throw new HttpError(400, `Development: ${blocked.join(', ')} isn't in EMAIL_DEV_ALLOWLIST`);

  const raw = await new MailComposer(message).compile().build();
  await transport.sendMail({ envelope: { from: fromAddress, to: recipients.map((r) => r.replace(/.*<|>.*/g, '')) }, raw });

  // The send worked; a failed copy to Sent or flag must not turn it into an error for Areli.
  if (settings?.copyToSentFolder !== false || USES_MAILPIT) await appendToSent(raw).catch((e) => console.error('[mail] copy to Sent failed', e.message));
  if (original && input.mode !== 'forward') await markAnswered(input.original);
  return { sent: true };
}
