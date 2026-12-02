import { Router } from 'express';
import { z } from 'zod';
import { getClientId } from '../middleware/auth';
import { getFlightDetails, getLiveFlightsFeed, searchFlights } from '../services/flightAggregator';
import { recordSearchHistory } from './user';

export const flightsRouter = Router();

const bboxSchema = z.object({
  lamin: z.coerce.number().min(-90).max(90),
  lomin: z.coerce.number().min(-180).max(180),
  lamax: z.coerce.number().min(-90).max(90),
  lomax: z.coerce.number().min(-180).max(180),
});

flightsRouter.get('/', async (req, res, next) => {
  try {
    const hasBbox =
      req.query.lamin !== undefined ||
      req.query.lomin !== undefined ||
      req.query.lamax !== undefined ||
      req.query.lomax !== undefined;

    let bbox: z.infer<typeof bboxSchema> | undefined;
    if (hasBbox) {
      bbox = bboxSchema.parse(req.query);
      if (bbox.lamin >= bbox.lamax || bbox.lomin >= bbox.lomax) {
        res.status(400).json({ error: 'Invalid bounding box coordinates' });
        return;
      }
    }

    const feed = await getLiveFlightsFeed(bbox);
    res.json(feed);
  } catch (err) {
    next(err);
  }
});

const searchSchema = z.object({
  q: z.string().trim().max(80).optional(),
  airline: z.string().trim().max(60).optional(),
  airport: z.string().trim().max(8).optional(),
  registration: z.string().trim().max(20).optional(),
  icao24: z.string().trim().max(8).optional(),
  aircraftType: z.string().trim().max(40).optional(),
  minAltFt: z.coerce.number().min(-2000).max(80000).optional(),
  maxAltFt: z.coerce.number().min(-2000).max(80000).optional(),
  minSpeedKts: z.coerce.number().min(0).max(3000).optional(),
  maxSpeedKts: z.coerce.number().min(0).max(3000).optional(),
});

flightsRouter.get('/search', async (req, res, next) => {
  try {
    const params = searchSchema.parse(req.query);
    const { feed, matches } = await searchFlights(params);

    const primaryQuery = params.q || params.icao24 || params.registration || params.airport || params.airline;
    if (primaryQuery) {
      const top = matches[0];
      void recordSearchHistory(getClientId(req), {
        query: primaryQuery,
        searchType: params.airport ? 'airport' : 'flight',
        matchedIcao: top?.icao24 ?? null,
        callsign: top?.callsign ?? null,
        airlineName: top?.airline?.name ?? null,
        routeLabel:
          top?.departureIata && top?.arrivalIata
            ? `${top.departureIata} → ${top.arrivalIata}`
            : null,
      });
    }

    res.json({
      status: feed.status,
      stale: feed.stale,
      ageSeconds: feed.ageSeconds,
      provider: feed.provider,
      fetchedAtIso: feed.fetchedAtIso,
      totalInFeed: feed.totalInFeed,
      matchCount: matches.length,
      results: matches,
      message: feed.message,
    });
  } catch (err) {
    next(err);
  }
});

flightsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = z.string().trim().min(2).max(20).parse(req.params.id);
    const details = await getFlightDetails(id);
    if (!details.aircraft && !details.metadata && !details.route) {
      res.status(404).json(details);
      return;
    }
    res.json(details);
  } catch (err) {
    next(err);
  }
});

flightsRouter.get('/:id/trail', async (req, res, next) => {
  try {
    const id = z.string().trim().min(2).max(20).parse(req.params.id);
    const details = await getFlightDetails(id);
    res.json({
      identifier: id,
      trailSource: details.trailSource,
      count: details.trail.length,
      trail: details.trail,
    });
  } catch (err) {
    next(err);
  }
});
