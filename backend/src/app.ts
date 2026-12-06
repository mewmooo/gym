import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from './config/env.js';
import { generalLimiter } from './middleware/rate-limit.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { authRouter } from './modules/auth/routes.js';
import { profileRouter } from './modules/profile/routes.js';
import { focusRouter, goalsRouter } from './modules/fitness-focus/routes.js';
import { workoutRouter, exerciseRouter } from './modules/workout/routes.js';
import { nutritionRouter } from './modules/nutrition/routes.js';
import { scannerRouter } from './modules/food-scanner/routes.js';
import { recoveryRouter, safetyRouter } from './modules/recovery/routes.js';
import { aiRouter } from './modules/ai-coach/routes.js';
import { gamificationRouter, achievementsRouter } from './modules/gamification/routes.js';
import { habitsRouter } from './modules/habits/routes.js';
import { analyticsRouter } from './modules/analytics/routes.js';
import { notificationsRouter } from './modules/notifications/routes.js';
import { bodyProgressRouter } from './modules/body-progress/routes.js';
import { wearableRouter } from './modules/wearable/routes.js';
import { returnTrainingRouter } from './modules/return-training/routes.js';
import { syncRouter } from './modules/sync/routes.js';
import { avatarRouter } from './modules/avatar/routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: [env.FRONTEND_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.use((req, res, next) => {
    const id = crypto.randomUUID();
    (req as express.Request & { id: string }).id = id;
    res.setHeader('X-Request-Id', id);
    const started = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api')) {
        console.log(`[${id.slice(0, 8)}] ${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`);
      }
    });
    next();
  });

  app.use('/uploads', express.static(path.resolve(env.STORAGE_LOCAL_DIR), { maxAge: '1d' }));
  app.use('/api/v1', generalLimiter);

  app.get('/api/v1/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() }, message: 'FitQuest API' });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/profile', profileRouter);
  app.use('/api/v1/fitness-focuses', focusRouter);
  app.use('/api/v1/goals', goalsRouter);
  app.use('/api/v1/workouts', workoutRouter);
  app.use('/api/v1/exercises', exerciseRouter);
  app.use('/api/v1/nutrition', nutritionRouter);
  app.use('/api/v1/nutrition/scanner', scannerRouter);
  app.use('/api/v1/recovery', recoveryRouter);
  app.use('/api/v1/safety', safetyRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/gamification', gamificationRouter);
  app.use('/api/v1/achievements', achievementsRouter);
  app.use('/api/v1/habits', habitsRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/body-progress', bodyProgressRouter);
  app.use('/api/v1/wearables', wearableRouter);
  app.use('/api/v1/return-training', returnTrainingRouter);
  app.use('/api/v1/sync', syncRouter);
  app.use('/api/v1/avatar', avatarRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
