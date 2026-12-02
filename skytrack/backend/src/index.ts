import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import http from 'http';
import { env, getAllowedOrigins } from './config/env';
import { initDatabase } from './db/prisma';
import { errorHandler } from './middleware/errorHandler';
import { airportsRouter } from './routes/airports';
import { dashboardRouter } from './routes/dashboard';
import { flightsRouter } from './routes/flights';
import { healthRouter } from './routes/health';
import { userRouter } from './routes/user';
import { initWebSocketHub, stopWebSocketHub } from './services/wsHub';

export function createApp(): express.Application {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again shortly.' },
  });
  app.use('/api', limiter);

  app.get('/', (_req, res) => {
    res.json({
      name: 'SkyTrack – Live Flight Tracker API',
      version: '1.0.0',
      docs: '/api/status',
    });
  });

  app.use('/api', healthRouter);
  app.use('/api/flights', flightsRouter);
  app.use('/api/airports', airportsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/user', userRouter);

  app.use(errorHandler);
  return app;
}

async function start(): Promise<void> {
  await initDatabase();
  const app = createApp();
  const server = http.createServer(app);
  initWebSocketHub(server);

  server.listen(env.PORT, () => {
    console.log(`[SkyTrack] Backend running on http://localhost:${env.PORT}`);
    console.log(`[SkyTrack] WebSocket endpoint at ws://localhost:${env.PORT}/ws`);
  });

  const shutdown = () => {
    stopWebSocketHub();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  start().catch((err) => {
    console.error('[SkyTrack] Startup failed:', err);
    process.exit(1);
  });
}
