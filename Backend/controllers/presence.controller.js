// Online / away / offline of the admins (services/presence.js, docs/presencia.md). Admin only.
import { openStream, pong } from '../services/presence.js';
import { sendError } from '../utils/http.js';

// GET /api/admin/presence/stream — Server-Sent Events: hello, snapshot, presence, ping.
export const presenceStream = (req, res) => {
  try {
    openStream(req, res, req.user.id);
  } catch (error) {
    if (!res.headersSent) sendError(res, error, 'Failed to open the presence stream');
  }
};

// POST /api/admin/presence/pong { connectionId, state } — 410 when that tab must reconnect.
export const presencePong = (req, res) => {
  const { connectionId, state } = req.valid.body;
  if (!pong(req.user.id, connectionId, state)) {
    return res.status(410).json({ error_message: 'Not connected', message: 'Gone', error: true, details: { code: 'RECONNECT' } });
  }
  res.status(200).json({ message: 'OK', data: null, error: false });
};
