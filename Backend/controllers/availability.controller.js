import AvailabilityModel from '../models/availability.model.js';
import { sendError } from '../utils/http.js';

const send = (res, status, data, message) => res.status(status).json({ message, data, error: false });

const handler = (run, message, failure) => async (req, res) => {
  try {
    return send(res, 200, await run(req), message);
  } catch (error) {
    return sendError(res, error, failure);
  }
};

// GET /api/admin/availability/week
export const getWeek = handler(() => AvailabilityModel.week(), 'Weekly hours loaded', 'Failed to load the weekly hours');

// PUT /api/admin/availability/week
export const saveWeek = handler((req) => AvailabilityModel.saveWeek(req.valid.body.days), 'Weekly hours saved', 'Failed to save the weekly hours');

// PUT /api/admin/availability/days/:date
export const saveDay = handler((req) => AvailabilityModel.saveDay(req.params.date, req.valid.body), 'Day saved', 'Failed to save the day');
