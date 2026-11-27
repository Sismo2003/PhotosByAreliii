// DEV ONLY — fills the GreenMail mailbox (database/docker-compose.yml) that stands in for Hostinger,
// so Admin · Mail has something to show: Gmail's folders and a few realistic emails (a client reply,
// one with an attachment, a newsletter with remote images, a starred one, one in Spam).
//
//   node scripts/dev-mailbox.js [clientEmail]
//
// Writes only to the local GreenMail container, never to Hostinger or the database.
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import { NODE_ENV } from '../config/main.js';

if (NODE_ENV === 'production') throw new Error('dev-mailbox is for development only');

const ME = process.env.DEV_IMAP_USER || 'areli@photosbyareliii.test';
const HOST = process.env.DEV_IMAP_HOST || 'localhost';
const clientEmail = process.argv[2] || 'book.test1@example.com';

const smtp = nodemailer.createTransport({ host: HOST, port: Number(process.env.DEV_GREENMAIL_SMTP_PORT || 3025), secure: false, ignoreTLS: true });
const imap = new ImapFlow({ host: HOST, port: Number(process.env.DEV_IMAP_PORT || 3143), secure: false, doSTARTTLS: false, auth: { user: ME, pass: 'dev' }, logger: false });

const mails = [
  {
    from: `Daniela <${clientEmail}>`,
    subject: 'Re: Your session request — Graduation',
    text: 'Hi Areli!\n\nYes, Saturday at 5:15 PM works perfectly. Should I bring a second outfit?\n\nThank you!\nDaniela',
  },
  {
    from: 'Marisol Vega <marisol@example.com>',
    subject: 'Family photos in December?',
    text: 'Hello! Do you have any openings in December for a family of five? We love your work.\n\nMarisol',
    attachments: [{ filename: 'inspiration.txt', content: 'Golden hour, desert, neutral colors.' }],
  },
  {
    from: 'Adobe Lightroom <news@example.com>',
    subject: 'What’s new in Lightroom this month',
    html: '<h1 style="font-family:Arial">New presets are here</h1><p>Try the new <b>Adaptive</b> presets.</p><img src="https://example.com/banner.png" width="600" alt="banner"><p><a href="https://example.com">Learn more</a></p><script>alert(1)</script>',
  },
  {
    from: `Daniela <${clientEmail}>`,
    subject: 'Payment sent',
    text: 'I just sent the deposit by Zelle. Let me know when you get it!',
    star: true,
  },
];

await imap.connect();
for (const name of ['Sent', 'Drafts', 'Junk', 'Trash']) {
  await imap.mailboxCreate(name).catch(() => {});
}
for (const m of mails) {
  await smtp.sendMail({ to: ME, from: m.from, subject: m.subject, text: m.text, html: m.html, attachments: m.attachments });
}
await imap.append('Junk', `From: Prize Center <win@spam.example>\r\nTo: ${ME}\r\nSubject: You won a free cruise!!!\r\nDate: ${new Date().toUTCString()}\r\n\r\nClick here to claim.`);
await new Promise((r) => setTimeout(r, 1000)); // GreenMail delivers asynchronously

const lock = await imap.getMailboxLock('INBOX');
try {
  const starred = await imap.search({ subject: 'Payment sent' }, { uid: true });
  if (starred.length) await imap.messageFlagsAdd(starred, ['\\Flagged'], { uid: true });
  console.log(`Inbox now has ${imap.mailbox.exists} messages.`);
} finally {
  lock.release();
}
await imap.logout();
smtp.close();
