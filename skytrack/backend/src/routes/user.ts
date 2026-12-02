import { Router } from 'express';
import { z } from 'zod';
import { getPrisma } from '../db/prisma';
import { getClientId, requireApiKeyIfConfigured } from '../middleware/auth';
import { getAirportByCode } from '../services/airportService';

export const userRouter = Router();

interface MemorySavedFlight {
  icao24: string;
  callsign: string | null;
  flightIata: string | null;
  airlineName: string | null;
  depAirport: string | null;
  arrAirport: string | null;
  notes: string | null;
  createdAt: string;
}

interface MemoryFavouriteAirport {
  airportIcao: string;
  createdAt: string;
}

interface MemorySearchEntry {
  id: number;
  query: string;
  searchType: string;
  matchedIcao: string | null;
  callsign: string | null;
  airlineName: string | null;
  routeLabel: string | null;
  searchedAt: string;
}

const memSavedFlights = new Map<string, MemorySavedFlight[]>();
const memFavAirports = new Map<string, MemoryFavouriteAirport[]>();
const memSearchHistory = new Map<string, MemorySearchEntry[]>();
let memSearchSeq = 1;

export async function recordSearchHistory(
  clientId: string,
  entry: {
    query: string;
    searchType: string;
    matchedIcao?: string | null;
    callsign?: string | null;
    airlineName?: string | null;
    routeLabel?: string | null;
  }
): Promise<void> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.searchHistory.create({
        data: {
          clientId,
          query: entry.query,
          searchType: entry.searchType,
          matchedIcao: entry.matchedIcao ?? null,
          callsign: entry.callsign ?? null,
          airlineName: entry.airlineName ?? null,
          routeLabel: entry.routeLabel ?? null,
        },
      });
      return;
    } catch {
      // Fallback to memory
    }
  }

  const list = memSearchHistory.get(clientId) ?? [];
  list.unshift({
    id: memSearchSeq++,
    query: entry.query,
    searchType: entry.searchType,
    matchedIcao: entry.matchedIcao ?? null,
    callsign: entry.callsign ?? null,
    airlineName: entry.airlineName ?? null,
    routeLabel: entry.routeLabel ?? null,
    searchedAt: new Date().toISOString(),
  });
  memSearchHistory.set(clientId, list.slice(0, 20));
}

export async function getRecentSearchHistory(clientId: string, limit = 10) {
  const prisma = getPrisma();
  if (prisma) {
    try {
      return await prisma.searchHistory.findMany({
        where: { clientId },
        orderBy: { searchedAt: 'desc' },
        take: limit,
      });
    } catch {
      // Fallback
    }
  }
  return (memSearchHistory.get(clientId) ?? []).slice(0, limit);
}

export async function listSavedFlights(clientId: string) {
  const prisma = getPrisma();
  if (prisma) {
    try {
      return await prisma.savedFlight.findMany({
        where: { clientId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      // Fallback
    }
  }
  return memSavedFlights.get(clientId) ?? [];
}

export async function listFavouriteAirports(clientId: string) {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.favouriteAirport.findMany({
        where: { clientId },
        include: { airport: true },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => ({
        airportIcao: r.airportIcao,
        createdAt: r.createdAt,
        airport: r.airport,
      }));
    } catch {
      // Fallback
    }
  }
  const mem = memFavAirports.get(clientId) ?? [];
  return mem.map((m) => ({
    ...m,
    airport: getAirportByCode(m.airportIcao),
  }));
}

userRouter.get('/saved-flights', async (req, res, next) => {
  try {
    const flights = await listSavedFlights(getClientId(req));
    res.json({ flights });
  } catch (err) {
    next(err);
  }
});

const saveFlightSchema = z.object({
  icao24: z.string().trim().min(4).max(8).transform((s) => s.toLowerCase()),
  callsign: z.string().trim().max(16).nullable().optional(),
  flightIata: z.string().trim().max(16).nullable().optional(),
  airlineName: z.string().trim().max(120).nullable().optional(),
  depAirport: z.string().trim().max(8).nullable().optional(),
  arrAirport: z.string().trim().max(8).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

userRouter.post('/saved-flights', requireApiKeyIfConfigured, async (req, res, next) => {
  try {
    const clientId = getClientId(req);
    const body = saveFlightSchema.parse(req.body);
    const prisma = getPrisma();

    if (prisma) {
      try {
        const saved = await prisma.savedFlight.upsert({
          where: { clientId_icao24: { clientId, icao24: body.icao24 } },
          update: {
            callsign: body.callsign ?? null,
            flightIata: body.flightIata ?? null,
            airlineName: body.airlineName ?? null,
            depAirport: body.depAirport ?? null,
            arrAirport: body.arrAirport ?? null,
            notes: body.notes ?? null,
          },
          create: {
            clientId,
            icao24: body.icao24,
            callsign: body.callsign ?? null,
            flightIata: body.flightIata ?? null,
            airlineName: body.airlineName ?? null,
            depAirport: body.depAirport ?? null,
            arrAirport: body.arrAirport ?? null,
            notes: body.notes ?? null,
          },
        });
        res.status(201).json({ flight: saved });
        return;
      } catch {
        // Fallback to memory
      }
    }

    const list = memSavedFlights.get(clientId) ?? [];
    const filtered = list.filter((f) => f.icao24 !== body.icao24);
    const entry: MemorySavedFlight = {
      icao24: body.icao24,
      callsign: body.callsign ?? null,
      flightIata: body.flightIata ?? null,
      airlineName: body.airlineName ?? null,
      depAirport: body.depAirport ?? null,
      arrAirport: body.arrAirport ?? null,
      notes: body.notes ?? null,
      createdAt: new Date().toISOString(),
    };
    filtered.unshift(entry);
    memSavedFlights.set(clientId, filtered);
    res.status(201).json({ flight: entry });
  } catch (err) {
    next(err);
  }
});

userRouter.delete('/saved-flights/:icao24', requireApiKeyIfConfigured, async (req, res, next) => {
  try {
    const clientId = getClientId(req);
    const icao24 = z.string().trim().min(4).max(8).parse(req.params.icao24).toLowerCase();
    const prisma = getPrisma();

    if (prisma) {
      try {
        await prisma.savedFlight.deleteMany({ where: { clientId, icao24 } });
      } catch {
        // Ignore
      }
    }
    const list = memSavedFlights.get(clientId) ?? [];
    memSavedFlights.set(
      clientId,
      list.filter((f) => f.icao24 !== icao24)
    );
    res.json({ deleted: true, icao24 });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/favourite-airports', async (req, res, next) => {
  try {
    const airports = await listFavouriteAirports(getClientId(req));
    res.json({ airports });
  } catch (err) {
    next(err);
  }
});

userRouter.post('/favourite-airports', requireApiKeyIfConfigured, async (req, res, next) => {
  try {
    const clientId = getClientId(req);
    const { code } = z.object({ code: z.string().trim().min(3).max(8) }).parse(req.body);
    const airport = getAirportByCode(code);
    if (!airport) {
      res.status(404).json({ error: `Airport "${code}" not found` });
      return;
    }

    const prisma = getPrisma();
    if (prisma) {
      try {
        await prisma.airport.upsert({
          where: { icao: airport.icao },
          update: {},
          create: {
            icao: airport.icao,
            iata: airport.iata,
            name: airport.name,
            city: airport.city,
            country: airport.country,
            region: airport.region ?? null,
            latitude: airport.latitude,
            longitude: airport.longitude,
            elevationFt: airport.elevationFt,
            type: airport.type,
            scheduled: Boolean(airport.scheduled),
          },
        });
        const fav = await prisma.favouriteAirport.upsert({
          where: { clientId_airportIcao: { clientId, airportIcao: airport.icao } },
          update: {},
          create: { clientId, airportIcao: airport.icao },
          include: { airport: true },
        });
        res.status(201).json({ favourite: fav });
        return;
      } catch {
        // Fallback to memory
      }
    }

    const list = memFavAirports.get(clientId) ?? [];
    if (!list.some((a) => a.airportIcao === airport.icao)) {
      list.unshift({ airportIcao: airport.icao, createdAt: new Date().toISOString() });
      memFavAirports.set(clientId, list);
    }
    res.status(201).json({ favourite: { airportIcao: airport.icao, airport } });
  } catch (err) {
    next(err);
  }
});

userRouter.delete('/favourite-airports/:icao', requireApiKeyIfConfigured, async (req, res, next) => {
  try {
    const clientId = getClientId(req);
    const icao = z.string().trim().min(3).max(8).parse(req.params.icao).toUpperCase();
    const airport = getAirportByCode(icao);
    const resolvedIcao = airport?.icao ?? icao;

    const prisma = getPrisma();
    if (prisma) {
      try {
        await prisma.favouriteAirport.deleteMany({
          where: { clientId, airportIcao: resolvedIcao },
        });
      } catch {
        // Ignore
      }
    }
    const list = memFavAirports.get(clientId) ?? [];
    memFavAirports.set(
      clientId,
      list.filter((a) => a.airportIcao !== resolvedIcao)
    );
    res.json({ deleted: true, airportIcao: resolvedIcao });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/search-history', async (req, res, next) => {
  try {
    const history = await getRecentSearchHistory(getClientId(req), 15);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});
