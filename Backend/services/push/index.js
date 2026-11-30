// Web Push (docs/notificaciones.md): notifications on Areli's phone and computer, even with the
// admin closed. The browser's own push service delivers them (Apple, Google, Mozilla, Microsoft):
// free, no account. The payload is encrypted end to end.
//
//   - VAPID keys identify this server to those services. Created on first use and kept in
//     push-keys.json next to settings.json (private key encrypted), so no .env change is needed.
//   - If they are ever lost, new ones are created and each device re-subscribes by itself the next
//     time the admin is opened on it.
import path from 'node:path';
import webpush from 'web-push';
import PushSubscriptionModel from '../../models/push-subscription.model.js';
import { readJson, writeJsonAtomic } from '../../utils/json-file.js';
import { CONFIG_PATH, decryptSecret, encryptSecret } from '../email/settings.js';
import { CLIENT_ORIGIN } from '../../config/main.js';

const KEYS_PATH = path.join(path.dirname(CONFIG_PATH), 'push-keys.json');
const KEEP_SECONDS = 24 * 60 * 60; // a phone that is off still gets it for a day
const TITLE_CHARS = 80;
const BODY_CHARS = 180;
// The push services require a contact for the sender: the site's public address. They reject
// "http://localhost", so development uses a placeholder.
const CONTACT_URL = CLIENT_ORIGIN.startsWith('https://') ? CLIENT_ORIGIN : 'https://example.com';

async function loadKeys() {
  const saved = await readJson(KEYS_PATH).catch((error) => {
    console.error(`[push] ${KEYS_PATH} can't be read, creating new keys: ${error.message}`);
    return null;
  });
  const privateKey = decryptSecret(saved?.privateKeyEnc);
  if (saved?.publicKey && privateKey) return { publicKey: saved.publicKey, privateKey };

  const keys = webpush.generateVAPIDKeys();
  await writeJsonAtomic(KEYS_PATH, { publicKey: keys.publicKey, privateKeyEnc: encryptSecret(keys.privateKey) });
  console.log('[push] new notification keys created');
  return keys;
}

let keysPromise = null;
function vapidKeys() {
  keysPromise ??= loadKeys().catch((error) => {
    keysPromise = null;
    throw error;
  });
  return keysPromise;
}

export const publicKey = async () => (await vapidKeys()).publicKey;

const clip = (text, max) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

/** `body` lines are separated by "\n"; each is clipped on its own. */
const payloadOf = ({ title, body, tag, path: to }) =>
  JSON.stringify({
    title: clip(title, TITLE_CHARS),
    body: String(body ?? '').split('\n').map((line) => clip(line, BODY_CHARS)).join('\n'),
    tag,
    path: to, // inside the admin, e.g. "/mail/inbox/42"
  });

/** Sends one notification to one device; forgets the device when the push service says it's gone. */
export async function sendTo(subscription, notification) {
  const keys = await vapidKeys();
  try {
    await webpush.sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      payloadOf(notification),
      {
        vapidDetails: { subject: CONTACT_URL, ...keys },
        TTL: KEEP_SECONDS,
        urgency: 'high',
        timeout: 10_000,
      },
    );
    await PushSubscriptionModel.markSent(subscription);
    return true;
  } catch (error) {
    // 404 / 410: she removed the app or blocked notifications there.
    if (error.statusCode === 404 || error.statusCode === 410) await PushSubscriptionModel.removeById(subscription.id);
    else console.error(`[push] not delivered (${error.statusCode ?? error.code ?? 'error'}): ${error.body || error.message}`);
    return false;
  }
}

/** To every admin device. Never throws: a notification must not break what triggered it. */
export async function notifyAdmins(notification) {
  try {
    const devices = await PushSubscriptionModel.forAdmins();
    await Promise.all(devices.map((device) => sendTo(device, notification)));
  } catch (error) {
    console.error('[push] failed to notify', error);
  }
}
