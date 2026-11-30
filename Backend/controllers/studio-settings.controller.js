// Settings → Studio (admin only, routes/studio-settings.routes.js).
import StudioSettingsModel from '../models/studio-settings.model.js';
import { sendError } from '../utils/http.js';

const handler = (run, message, failure) => async (req, res) => {
  try {
    return res.status(200).json({ message, data: await run(req), error: false });
  } catch (error) {
    return sendError(res, error, failure);
  }
};

// GET /api/admin/settings/studio
export const getStudioSettings = handler(() => StudioSettingsModel.get(), 'Studio settings loaded', 'Failed to load the studio settings');

// PUT /api/admin/settings/studio
export const saveStudioSettings = handler(
  (req) => StudioSettingsModel.update(req.valid.body, req.user.id),
  'Studio settings saved',
  'Failed to save the studio settings',
);
