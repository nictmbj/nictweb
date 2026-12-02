import { Router } from 'express';
import { z } from 'zod';
import {
  getAirportBoards,
  getAirportByCode,
  getAirportsInBbox,
  getNearbyAirports,
  searchAirports,
} from '../services/airportService';
import { getLiveFlightsFeed } from '../services/flightAggregator';

export const airportsRouter = Router();

airportsRouter.get('/', (req, res, next) => {
  try {
    if (
      req.query.lamin !== undefined &&
      req.query.lomin !== undefined &&
      req.query.lamax !== undefined &&
      req.query.lomax !== undefined
    ) {
      const bbox = z
        .object({
          lamin: z.coerce.number().min(-90).max(90),
          lomin: z.coerce.number().min(-180).max(180),
          lamax: z.coerce.number().min(-90).max(90),
          lomax: z.coerce.number().min(-180).max(180),
          limit: z.coerce.number().int().min(1).max(250).default(120),
        })
        .parse(req.query);
      const airports = getAirportsInBbox(bbox.lamin, bbox.lomin, bbox.lamax, bbox.lomax, bbox.limit);
      res.json({ count: airports.length, airports });
      return;
    }

    const q = z.string().trim().max(80).default('').parse(req.query.q ?? '');
    const limit = z.coerce.number().int().min(1).max(100).default(25).parse(req.query.limit ?? 25);
    const airports = searchAirports(q, limit);
    res.json({ count: airports.length, airports });
  } catch (err) {
    next(err);
  }
});

airportsRouter.get('/nearby', async (req, res, next) => {
  try {
    const params = z
      .object({
        lat: z.coerce.number().min(-90).max(90),
        lon: z.coerce.number().min(-180).max(180),
        radiusKm: z.coerce.number().min(5).max(1000).default(150),
        limit: z.coerce.number().int().min(1).max(50).default(15),
      })
      .parse(req.query);
    const airports = await getNearbyAirports(params.lat, params.lon, params.radiusKm, params.limit);
    res.json({ count: airports.length, airports });
  } catch (err) {
    next(err);
  }
});

airportsRouter.get('/:code', (req, res, next) => {
  try {
    const code = z.string().trim().min(2).max(8).parse(req.params.code);
    const airport = getAirportByCode(code);
    if (!airport) {
      res.status(404).json({ error: `Airport "${code}" not found` });
      return;
    }
    res.json({ airport });
  } catch (err) {
    next(err);
  }
});

airportsRouter.get('/:code/boards', async (req, res, next) => {
  try {
    const code = z.string().trim().min(2).max(8).parse(req.params.code);
    const boards = await getAirportBoards(code);
    if (!boards) {
      res.status(404).json({ error: `Airport "${code}" not found` });
      return;
    }

    // Also include live ADS-B aircraft currently within ~0.5 deg (~55km) of this airport
    const nearbyFeed = await getLiveFlightsFeed({
      lamin: Math.max(-90, boards.airport.latitude - 0.5),
      lomin: Math.max(-180, boards.airport.longitude - 0.5),
      lamax: Math.min(90, boards.airport.latitude + 0.5),
      lomax: Math.min(180, boards.airport.longitude + 0.5),
    });

    res.json({
      ...boards,
      nearbyTraffic: {
        status: nearbyFeed.status,
        provider: nearbyFeed.provider,
        count: nearbyFeed.aircraft.length,
        aircraft: nearbyFeed.aircraft.slice(0, 40),
      },
    });
  } catch (err) {
    next(err);
  }
});
