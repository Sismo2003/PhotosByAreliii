// Notifications of the signed-in admin's devices (docs/notificaciones.md).
import PushSubscriptionModel from '../models/push-subscription.model.js';
import { publicKey, sendTo } from '../services/push/index.js';
import { HttpError, sendError } from '../utils/http.js';

const handler = (run, message, failure) => async (req, res) => {
  try {
    return res.status(200).json({ message, data: await run(req), error: false });
  } catch (error) {
    return sendError(res, error, failure);
  }
};

// GET /api/admin/push/key
export const getKey = handler(async () => ({ publicKey: await publicKey() }), 'Key loaded', 'Failed to load the notification key');

// PUT /api/admin/push/subscription { endpoint, keys: { p256dh, auth } }
export const saveSubscription = handler(async (req) => {
  await PushSubscriptionModel.save(req.user.id, req.valid.body, req.get('user-agent'));
  return { saved: true };
}, 'Notifications on', 'Failed to turn on notifications');

// DELETE /api/admin/push/subscription { endpoint }
export const removeSubscription = handler(async (req) => {
  await PushSubscriptionModel.remove(req.user.id, req.valid.body.endpoint);
  return { removed: true };
}, 'Notifications off', 'Failed to turn off notifications');

// POST /api/admin/push/test { endpoint } — only to the device that asks.
export const sendTest = handler(async (req) => {
  const device = await PushSubscriptionModel.find(req.user.id, req.valid.body.endpoint);
  if (!device) throw new HttpError(404, 'Notifications aren’t on for this device');
  const sent = await sendTo(device, {
    title: 'Notifications are on',
    body: 'You’ll hear about new emails and booking requests here.',
    tag: 'test',
    path: '/settings/notifications',
  });
  if (!sent) throw new HttpError(502, 'The test didn’t go through. Turn notifications off and on again.');
  return { sent: true };
}, 'Test sent', 'Failed to send the test');
