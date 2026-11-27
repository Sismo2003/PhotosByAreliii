import BookingModel from '../models/booking.model.js';
import { inboxUnread } from '../services/email/mailbox.js';
import { sendError } from '../utils/http.js';

// GET /api/admin/summary — counters next to the sidebar items: requests to confirm (Bookings) and
// unread mail in the Hostinger Inbox (Mail). A counter that can't be read is null.
export const getSummary = async (_req, res) => {
  try {
    const [requests, unreadMail] = await Promise.all([BookingModel.countRequests(), inboxUnread()]);
    return res.json({ message: 'Summary loaded', data: { requests, unreadMail }, error: false });
  } catch (error) {
    return sendError(res, error, 'Failed to load the summary');
  }
};
