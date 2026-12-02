import { env } from '../config/env';
import { AirportMovement, RouteSummary } from '../types/aviation';
import { appCache } from './cache';

const AIRLABS_BASE = 'https://airlabs.co/api/v9';

export function isAirLabsConfigured(): boolean {
  return Boolean(env.AIRLABS_API_KEY);
}

interface AirLabsFlightResp {
  response?: {
    flight_iata?: string;
    flight_icao?: string;
    dep_iata?: string;
    dep_icao?: string;
    dep_name?: string;
    dep_city?: string;
    dep_country?: string;
    dep_terminal?: string;
    dep_gate?: string;
    dep_time?: string;
    dep_estimated?: string;
    dep_actual?: string;
    arr_iata?: string;
    arr_icao?: string;
    arr_name?: string;
    arr_city?: string;
    arr_country?: string;
    arr_terminal?: string;
    arr_gate?: string;
    arr_time?: string;
    arr_estimated?: string;
    arr_actual?: string;
    status?: string;
  };
}

interface AirLabsScheduleItem {
  flight_iata?: string;
  flight_icao?: string;
  airline_iata?: string;
  airline_icao?: string;
  dep_iata?: string;
  dep_icao?: string;
  arr_iata?: string;
  arr_icao?: string;
  dep_terminal?: string;
  dep_gate?: string;
  arr_terminal?: string;
  arr_gate?: string;
  dep_time?: string;
  dep_estimated?: string;
  dep_actual?: string;
  arr_time?: string;
  arr_estimated?: string;
  arr_actual?: string;
  status?: string;
}

export async function fetchAirLabsFlight(params: {
  flightIcao?: string;
  flightIata?: string;
}): Promise<RouteSummary | null> {
  if (!isAirLabsConfigured()) return null;
  if (appCache.getCooldownRemaining('airlabs') > 0) return null;

  const queryKey = params.flightIcao || params.flightIata || '';
  if (!queryKey) return null;

  const cacheKey = `airlabs:flight:${queryKey.toUpperCase()}`;
  const cached = appCache.getFresh<RouteSummary | null>(cacheKey);
  if (cached) return cached.value;

  const search = new URLSearchParams({ api_key: env.AIRLABS_API_KEY });
  if (params.flightIcao) search.set('flight_icao', params.flightIcao.toUpperCase());
  else if (params.flightIata) search.set('flight_iata', params.flightIata.toUpperCase());

  try {
    const resp = await fetch(`${AIRLABS_BASE}/flight?${search.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (resp.status === 429) {
      appCache.setCooldown('airlabs', 300);
      return null;
    }
    if (!resp.ok) return null;
    const json = (await resp.json()) as AirLabsFlightResp;
    const f = json.response;
    if (!f) {
      appCache.set(cacheKey, null, 300);
      return null;
    }

    const summary: RouteSummary = {
      flightCode: f.flight_iata ?? f.flight_icao ?? queryKey,
      departure: {
        icao: f.dep_icao ?? null,
        iata: f.dep_iata ?? null,
        name: f.dep_name ?? null,
        city: f.dep_city ?? null,
        country: f.dep_country ?? null,
        latitude: null,
        longitude: null,
        scheduledTime: f.dep_time ?? null,
        estimatedTime: f.dep_estimated ?? null,
        actualTime: f.dep_actual ?? null,
        terminal: f.dep_terminal ?? null,
        gate: f.dep_gate ?? null,
      },
      arrival: {
        icao: f.arr_icao ?? null,
        iata: f.arr_iata ?? null,
        name: f.arr_name ?? null,
        city: f.arr_city ?? null,
        country: f.arr_country ?? null,
        latitude: null,
        longitude: null,
        scheduledTime: f.arr_time ?? null,
        estimatedTime: f.arr_estimated ?? null,
        actualTime: f.arr_actual ?? null,
        terminal: f.arr_terminal ?? null,
        gate: f.arr_gate ?? null,
      },
      status: f.status ?? null,
      source: 'AirLabs',
    };

    appCache.set(cacheKey, summary, 300);
    return summary;
  } catch {
    return null;
  }
}

export async function fetchAirLabsAirportMovements(
  iataOrIcao: { iata?: string | null; icao: string },
  direction: 'arrival' | 'departure'
): Promise<AirportMovement[]> {
  if (!isAirLabsConfigured()) return [];
  if (appCache.getCooldownRemaining('airlabs') > 0) return [];

  const code = iataOrIcao.iata || iataOrIcao.icao;
  const cacheKey = `airlabs:board:${direction}:${code}`;
  const cached = appCache.getFresh<AirportMovement[]>(cacheKey);
  if (cached) return cached.value;

  const search = new URLSearchParams({ api_key: env.AIRLABS_API_KEY });
  if (iataOrIcao.iata) {
    search.set(direction === 'arrival' ? 'arr_iata' : 'dep_iata', iataOrIcao.iata);
  } else {
    search.set(direction === 'arrival' ? 'arr_icao' : 'dep_icao', iataOrIcao.icao);
  }

  try {
    const resp = await fetch(`${AIRLABS_BASE}/schedules?${search.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (resp.status === 429) {
      appCache.setCooldown('airlabs', 300);
      return [];
    }
    if (!resp.ok) return [];
    const json = (await resp.json()) as { response?: AirLabsScheduleItem[] };
    if (!Array.isArray(json.response)) return [];

    const movements: AirportMovement[] = json.response.slice(0, 40).map((item) => ({
      direction,
      flightIata: item.flight_iata ?? null,
      flightIcao: item.flight_icao ?? null,
      callsign: item.flight_icao ?? null,
      airlineName: null,
      airlineIata: item.airline_iata ?? null,
      airlineIcao: item.airline_icao ?? null,
      aircraftIcao24: null,
      aircraftRegistration: null,
      aircraftType: null,
      counterpartIata: direction === 'arrival' ? item.dep_iata ?? null : item.arr_iata ?? null,
      counterpartIcao: direction === 'arrival' ? item.dep_icao ?? null : item.arr_icao ?? null,
      counterpartName: null,
      scheduledTime: (direction === 'arrival' ? item.arr_time : item.dep_time) ?? null,
      estimatedTime: (direction === 'arrival' ? item.arr_estimated : item.dep_estimated) ?? null,
      actualTime: (direction === 'arrival' ? item.arr_actual : item.dep_actual) ?? null,
      terminal: (direction === 'arrival' ? item.arr_terminal : item.dep_terminal) ?? null,
      gate: (direction === 'arrival' ? item.arr_gate : item.dep_gate) ?? null,
      status: item.status ?? 'scheduled',
      source: 'AirLabs',
    }));

    appCache.set(cacheKey, movements, env.AIRPORT_BOARD_CACHE_TTL_SECONDS);
    return movements;
  } catch {
    return [];
  }
}
