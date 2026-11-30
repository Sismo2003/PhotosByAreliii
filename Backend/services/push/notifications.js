// What each notification says (docs/notificaciones.md). Short, like a mail app: who, then what.
import { toStudio } from '../../utils/date.js';
import { notifyAdmins } from './index.js';

const SUMMARY_FROM = 4; // this many new emails at once → one "N new emails" instead of a pile

/** A request from the website's /book form. */
export function notifyNewRequest({ bookingId, name, serviceName, startsAt }) {
  return notifyAdmins({
    title: 'New booking request',
    body: `${name} · ${serviceName}\n${toStudio(startsAt).setLocale('en-US').toFormat("ccc, LLL d 'at' h:mm a")}`,
    tag: `request-${bookingId}`,
    path: `/bookings/${bookingId}`,
  });
}

const senderOf = (m) => m.from?.name || m.from?.address || 'Unknown sender';

/** New unread mail in the Inbox: `messages` = [{ uid, from: { name, address }, subject }]. */
export async function notifyNewMail(messages) {
  if (messages.length >= SUMMARY_FROM) {
    return notifyAdmins({
      title: `${messages.length} new emails`,
      body: [...new Set(messages.map(senderOf))].join(', '),
      tag: 'mail-summary',
      path: '/mail/inbox',
    });
  }
  for (const m of messages) {
    await notifyAdmins({ title: senderOf(m), body: m.subject || '(no subject)', tag: `mail-${m.uid}`, path: `/mail/inbox/${m.uid}` });
  }
}
