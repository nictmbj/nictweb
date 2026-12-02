import { Router } from 'express';
import { env } from '../config/env';
import { getDatabaseStatus } from '../db/prisma';
import { isAirLabsConfigured } from '../services/airlabs';
import { getTotalAirportsCount } from '../services/airportService';
import { isAviationstackConfigured } from '../services/aviationstack';
import { appCache } from '../services/cache';
import { getFeedTelemetry } from '../services/flightAggregator';
import { isOpenSkyOAuthConfigured } from '../services/opensky';
import { getConnectedWsCount } from '../services/wsHub';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SkyTrack API',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/status', (_req, res) => {
  const db = getDatabaseStatus();
  const telemetry = getFeedTelemetry();
  res.json({
    service: 'SkyTrack – Live Flight Tracker API',
    timestamp: new Date().toISOString(),
    database: db,
    websocketClients: getConnectedWsCount(),
    airportsIndexed: getTotalAirportsCount(),
    cache: appCache.stats(),
    feed: telemetry,
    providers: {
      opensky: {
        enabled: true,
        authMode: isOpenSkyOAuthConfigured() ? 'oauth2' : 'anonymous',
        cooldownSeconds: appCache.getCooldownRemaining('opensky'),
      },
      adsbLol: {
        enabled: env.ENABLE_ADSB_LOL_FALLBACK,
      },
      hexdb: {
        enabled: env.ENABLE_HEXDB_ENRICHMENT,
      },
      aviationstack: {
        configured: isAviationstackConfigured(),
        cooldownSeconds: appCache.getCooldownRemaining('aviationstack'),
      },
      airlabs: {
        configured: isAirLabsConfigured(),
        cooldownSeconds: appCache.getCooldownRemaining('airlabs'),
      },
    },
  });
});
