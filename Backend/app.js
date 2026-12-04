import express from 'express';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { NODE_ENV } from './config/main.js';
import authRoutes from './routes/auth.routes.js';
import availabilityRoutes from './routes/availability.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import clientRoutes from './routes/client.routes.js';
import clientPortalRoutes from './routes/client-portal.routes.js';
import emailAssetRoutes from './routes/email-assets.routes.js';
import emailRoutes from './routes/email.routes.js';
import extraRoutes from './routes/extra.routes.js';
import mailRoutes from './routes/mail.routes.js';
import summaryRoutes from './routes/summary.routes.js';
import { galleryRouter, storageRouter } from './routes/gallery.routes.js';
import overviewRoutes from './routes/overview.routes.js';
import publicRoutes from './routes/public.routes.js';
import presenceRoutes from './routes/presence.routes.js';
import pushRoutes from './routes/push.routes.js';
import serviceRoutes from './routes/service.routes.js';
import studioSettingsRoutes from './routes/studio-settings.routes.js';
import userRoutes from './routes/user.routes.js';
import { HttpError, sendError } from './utils/http.js';

const app = express();

app.set('trust proxy', 1); // behind nginx
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// AUTH
app.use('/api/auth', authRoutes);

// ADMIN
app.use('/api/admin/overview', overviewRoutes);
app.use('/api/admin/bookings', bookingRoutes);
app.use('/api/admin/clients', clientRoutes);
app.use('/api/admin/galleries', galleryRouter);
app.use('/api/admin/storage', storageRouter);
app.use('/api/admin/services', serviceRoutes);
app.use('/api/admin/extras', extraRoutes);
app.use('/api/admin/availability', availabilityRoutes);
app.use('/api/admin/email', emailRoutes);
app.use('/api/admin/mail', mailRoutes);
app.use('/api/admin/summary', summaryRoutes);
app.use('/api/admin/settings', studioSettingsRoutes);
app.use('/api/admin/push', pushRoutes);
app.use('/api/admin/users', userRoutes); // Settings → Users
app.use('/api/admin/presence', presenceRoutes); // who is online (SSE)

// CLIENT PORTAL (photosbyareliii.com/client/)
app.use('/api/client', clientPortalRoutes);

// PUBLIC (the landing's /book form — no session)
app.use('/api/public', publicRoutes);

// EMAIL (public: images that mail apps load without a session)
app.use('/api/email-assets', emailAssetRoutes);

// Liveness probe for the container healthcheck and the rollout (no DB access on purpose).
app.get('/api/health', (_req, res) => res.json({ error: false, message: 'ok', data: { status: 'up' } }));

app.use('/api', (_req, res) => {
  res.status(404).json({ error_message: 'Route not found', message: 'Not found', error: true });
});

// Last stop for errors thrown outside a controller's try/catch (e.g. a malformed JSON body):
// answer with the envelope instead of Express's HTML page with a stack trace.
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') return sendError(res, new HttpError(400, 'Invalid JSON body'), 'Bad request');
  if (err?.type === 'entity.too.large') return sendError(res, new HttpError(413, 'Request body is too large'), 'Bad request');
  return sendError(res, err, 'Internal server error');
});

export default app;
