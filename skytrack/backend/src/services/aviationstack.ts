import { env } from '../config/env';
import { AirportMovement, RouteSummary } from '../types/aviation';
import { appCache } from './cache';

const AVIATIONSTACK_BASE = 'http://api.aviationstack.com/v1';

export function isAviationstackConfigured(): boolean {
  return Boolean(env.AVIATIONSTACK_API_KEY);
}

interface AviationstackFlightRaw {
  flight_date?: string;
  flight_status?: string;
  departure?: {
    airport?: string;
    iata?: string;
    icao?: string;
    terminal?: string;
    gate?: string;
    scheduled?: string;
    estimated?: string;
    actual?: string;
  };
  arrival?: {
    airport?: string;
    iata?: string;
    icao?: string;
    terminal?: string;
    gate?: string;
    scheduled?: string;
    estimated?: string;
    actual?: string;
  };
  airline?: {
    name?: string;
    iata?: string;
    icao?: string;
  };
  flight?: {
    number?: string;
    iata?: string;
    icao?: string;
  };
  aircraft?: {
    registration?: string;
    iata?: string;
    icao?: string;
    icao24?: string;
  } | null;
}

export async function fetchAviationstackFlight(params: {
  flightIcao?: string;
  flightIata?: string;
}): Promise<RouteSummary | null> {
  if (!isAviationstackConfigured()) return null;
  if (appCache.getCooldownRemaining('aviationstack') > 0) return null;

  const queryKey = params.flightIcao || params.flightIata || '';
  if (!queryKey) return null;

  const cacheKey = `avstack:flight:${queryKey.toUpperCase()}`;
  const cached = appCache.getFresh<RouteSummary | null>(cacheKey);
  if (cached) return cached.value;

  const search = new URLSearchParams({
    access_key: env.AVIATIONSTACK_API_KEY,
    limit: '1',
  });
  if (params.flightIcao) search.set('flight_icao', params.flightIcao.toUpperCase());
  else if (params.flightIata) search.set('flight_iata', params.flightIata.toUpperCase());

  try {
    const resp = await fetch(`${AVIATIONSTACK_BASE}/flights?${search.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (resp.status === 429) {
      appCache.setCooldown('aviationstack', 300);
      return null;
    }
    if (!resp.ok) return null;

    const json = (await resp.json()) as { data?: AviationstackFlightRaw[]; error?: { message?: string } };
    if (json.error) {
      appCache.setCooldown('aviationstack', 180);
      return null;
    }
    const item = json.data?.[0];
    if (!item) {
      appCache.set(cacheKey, null, 300);
      return null;
    }

    const summary: RouteSummary = {
      flightCode: item.flight?.iata ?? item.flight?.icao ?? queryKey,
      departure: item.departure
        ? {
            icao: item.departure.icao ?? null,
            iata: item.departure.iata ?? null,
            name: item.departure.airport ?? null,
            city: null,
            country: null,
            latitude: null,
            longitude: null,
            scheduledTime: item.departure.scheduled ?? null,
            estimatedTime: item.departure.estimated ?? null,
            actualTime: item.departure.actual ?? null,
            terminal: item.departure.terminal ?? null,
            gate: item.departure.gate ?? null,
          }
        : null,
      arrival: item.arrival
        ? {
            icao: item.arrival.icao ?? null,
            iata: item.arrival.iata ?? null,
            name: item.arrival.airport ?? null,
            city: null,
            country: null,
            latitude: null,
            longitude: null,
            scheduledTime: item.arrival.scheduled ?? null,
            estimatedTime: item.arrival.estimated ?? null,
            actualTime: item.arrival.actual ?? null,
            terminal: item.arrival.terminal ?? null,
            gate: item.arrival.gate ?? null,
          }
        : null,
      status: item.flight_status ?? null,
      source: 'Aviationstack',
    };

    appCache.set(cacheKey, summary, 300);
    return summary;
  } catch {
    return null;
  }
}

export async function fetchAviationstackAirportMovements(
  iataOrIcao: { iata?: string | null; icao: string },
  direction: 'arrival' | 'departure'
): Promise<AirportMovement[]> {
  if (!isAviationstackConfigured()) return [];
  if (appCache.getCooldownRemaining('aviationstack') > 0) return [];

  const code = iataOrIcao.iata || iataOrIcao.icao;
  const cacheKey = `avstack:board:${direction}:${code}`;
  const cached = appCache.getFresh<AirportMovement[]>(cacheKey);
  if (cached) return cached.value;

  const search = new URLSearchParams({
    access_key: env.AVIATIONSTACK_API_KEY,
    limit: '25',
  });
  if (iataOrIcao.iata) {
    search.set(direction === 'arrival' ? 'arr_iata' : 'dep_iata', iataOrIcao.iata);
  } else {
    search.set(direction === 'arrival' ? 'arr_icao' : 'dep_icao', iataOrIcao.icao);
  }

  try {
    const resp = await fetch(`${AVIATIONSTACK_BASE}/flights?${search.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (resp.status === 429) {
      appCache.setCooldown('aviationstack', 300);
      return [];
    }
    if (!resp.ok) return [];
    const json = (await resp.json()) as { data?: AviationstackFlightRaw[]; error?: unknown };
    if (json.error || !Array.isArray(json.data)) return [];

    const movements: AirportMovement[] = json.data.map((f) => {
      const counterpart = direction === 'arrival' ? f.departure : f.arrival;
      const own = direction === 'arrival' ? f.arrival : f.departure;
      return {
        direction,
        flightIata: f.flight?.iata ?? null,
        flightIcao: f.flight?.icao ?? null,
        callsign: f.flight?.icao ?? null,
        airlineName: f.airline?.name ?? null,
        airlineIata: f.airline?.iata ?? null,
        airlineIcao: f.airline?.icao ?? null,
        aircraftIcao24: f.aircraft?.icao24?.toLowerCase() ?? null,
        aircraftRegistration: f.aircraft?.registration ?? null,
        aircraftType: f.aircraft?.icao ?? f.aircraft?.iata ?? null,
        counterpartIata: counterpart?.iata ?? null,
        counterpartIcao: counterpart?.icao ?? null,
        counterpartName: counterpart?.airport ?? null,
        scheduledTime: own?.scheduled ?? null,
        estimatedTime: own?.estimated ?? null,
        actualTime: own?.actual ?? null,
        terminal: own?.terminal ?? null,
        gate: own?.gate ?? null,
        status: f.flight_status ?? 'scheduled',
        source: 'Aviationstack',
      };
    });

    appCache.set(cacheKey, movements, env.AIRPORT_BOARD_CACHE_TTL_SECONDS);
    return movements;
  } catch {
    return [];
  }
}
