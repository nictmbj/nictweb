import { Router } from 'express';
import { getDatabaseStatus } from '../db/prisma';
import { getClientId } from '../middleware/auth';
import { getTotalAirportsCount, searchAirports } from '../services/airportService';
import { getFeedTelemetry, getLiveFlightsFeed } from '../services/flightAggregator';
import { getConnectedWsCount } from '../services/wsHub';
import { getRecentSearchHistory, listFavouriteAirports, listSavedFlights } from './user';

export const dashboardRouter = Router();

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    const clientId = getClientId(req);
    const [feed, recentSearches, savedFlights, favouriteAirports] = await Promise.all([
      getLiveFlightsFeed(),
      getRecentSearchHistory(clientId, 10),
      listSavedFlights(clientId),
      listFavouriteAirports(clientId),
    ]);

    const telemetry = getFeedTelemetry();
    const db = getDatabaseStatus();

    // Compute top airlines currently visible in this feed snapshot
    const airlineCounts = new Map<string, { name: string; icao: string; iata: string | null; count: number }>();
    for (const ac of feed.aircraft) {
      if (ac.airline) {
        const key = ac.airline.icao;
        const curr = airlineCounts.get(key);
        if (curr) curr.count++;
        else {
          airlineCounts.set(key, {
            name: ac.airline.name,
            icao: ac.airline.icao,
            iata: ac.airline.iata,
            count: 1,
          });
        }
      }
    }

    const topAirlinesInFeed = Array.from(airlineCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const featuredAirports = searchAirports('', 8);

    res.json({
      feedStatus: feed.status,
      stale: feed.stale,
      ageSeconds: feed.ageSeconds,
      provider: feed.provider,
      authMode: feed.authMode,
      lastSuccessfulUpdateIso: telemetry.lastSuccessfulIso,
      lastAttemptIso: telemetry.lastAttemptIso,
      lastError: telemetry.lastError,
      visibleAircraftInFeed: feed.totalInFeed,
      airborneCount: feed.airborneCount,
      onGroundCount: feed.onGroundCount,
      airlinesRepresented: feed.airlinesRepresented,
      topAirlinesInFeed,
      airportsDirectoryCount: getTotalAirportsCount(),
      featuredAirports,
      recentSearches,
      savedFlights,
      favouriteAirports,
      websocketClients: getConnectedWsCount(),
      database: db,
      message: feed.message,
    });
  } catch (err) {
    next(err);
  }
});
