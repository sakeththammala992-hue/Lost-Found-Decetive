
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env, getAiConfigStatus } from './config/env.js';
import { connectDB } from './config/db.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import recoveryRoutes from './routes/recoveryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { Item } from './models/Item.js';
import { Match } from './models/Match.js';
import { Recovery } from './models/Recovery.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin:
        env.clientUrl === '*'
          ? true
          : env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 500,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'The Lost & Found Detective API',
      timestamp: new Date().toISOString(),
      aiStatus: getAiConfigStatus(),
    });
  });

  // Ensure MongoDB connection is ready in serverless environments (Vercel)
  if (process.env.VERCEL) {
    app.use('/api', async (_req, _res, next) => {
      try {
        if (mongoose.connection.readyState !== 1 && env.mongodbUri) {
          await connectDB();
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  }

  app.get('/api/analytics/overview', async (_req, res, next) => {
    try {
      const [lostCount, foundCount, matchCount, recoveredCount] =
        await Promise.all([
          Item.countDocuments({ type: 'lost' }),
          Item.countDocuments({ type: 'found' }),
          Match.countDocuments({ status: { $ne: 'Rejected' } }),
          Recovery.countDocuments({ status: 'completed' }),
        ]);

      res.json({
        overview: {
          lostCount,
          foundCount,
          matchCount,
          recoveredCount,
          recoveryRate:
            lostCount > 0
              ? Math.round((recoveredCount / lostCount) * 100)
              : 0,
        },
        aiStatus: getAiConfigStatus(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/verifications', verificationRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/recoveries', recoveryRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Export an Express application for Vercel.
const app = createApp();
export default app;
