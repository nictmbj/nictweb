import { env } from '../config/env';
import { resolveAirlineFromCallsign } from '../data/airlines';
import { AircraftState } from '../types/aviation';
import { appCache } from './cache';

const ADSB_LOL_BASE = 'https://api.adsb.lol/v2';

interface AdsbLolAircraftRaw {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  geom_rate?: number;
  squawk?: string;
  category?: string;
  seen?: number;
  seen_pos?: number;
}

const FEET_TO_METERS = 0.3048;
const KNOTS_TO_MS = 0.514444;
const FPM_TO_MS = 0.00508;

export function parseAdsbLolAircraft(raw: AdsbLolAircraftRaw, nowSec: number): AircraftState | null {
  const icao24 = raw.hex?.trim().toLowerCase();
  if (!icao24 || typeof raw.lat !== 'number' || typeof raw.lon !== 'number') {
    return null;
  }

  const callsign = raw.flight ? raw.flight.trim().toUpperCase() : null;
  const { airline, flightNumber } = resolveAirlineFromCallsign(callsign);
  const onGround = raw.alt_baro === 'ground';
  const baroAltitudeM =
    typeof raw.alt_baro === 'number' ? raw.alt_baro * FEET_TO_METERS : onGround ? 0 : null;
  const geoAltitudeM = typeof raw.alt_geom === 'number' ? raw.alt_geom * FEET_TO_METERS : null;
  const velocityMs = typeof raw.gs === 'number' ? raw.gs * KNOTS_TO_MS : null;
  const rateFpm = typeof raw.baro_rate === 'number' ? raw.baro_rate : raw.geom_rate;
  const verticalRateMs = typeof rateFpm === 'number' ? rateFpm * FPM_TO_MS : null;
  const seenPos = typeof raw.seen_pos === 'number' ? raw.seen_pos : typeof raw.seen === 'number' ? raw.seen : 0;
  const lastContact = Math.max(0, Math.floor(nowSec - seenPos));

  return {
    icao24,
    callsign: callsign || null,
    flightNumber,
    originCountry: null,
    latitude: raw.lat,
    longitude: raw.lon,
    baroAltitudeM,
    geoAltitudeM,
    altitudeM: geoAltitudeM ?? baroAltitudeM,
    velocityMs,
    headingDeg: typeof raw.track === 'number' ? raw.track : null,
    verticalRateMs,
    onGround,
    squawk: raw.squawk ?? null,
    categoryCode: null,
    categoryLabel: raw.category ?? null,
    timePosition: lastContact,
    lastContact,
    lastUpdatedIso: new Date(lastContact * 1000).toISOString(),
    dataSource: 'adsb.lol',
    airline,
    registration: raw.r?.trim().toUpperCase() || null,
    aircraftModel: raw.desc?.trim() || null,
    aircraftTypecode: raw.t?.trim().toUpperCase() || null,
    manufacturer: null,
    departureIcao: null,
    departureIata: null,
    arrivalIcao: null,
    arrivalIata: null,
    flightStatus: onGround ? 'on_ground' : 'airborne',
  };
}

export async function fetchAdsbLolByHex(icao24: string): Promise<AircraftState | null> {
  if (!env.ENABLE_ADSB_LOL_FALLBACK) return null;
  const cleanHex = icao24.trim().toLowerCase();
  const cacheKey = `adsblol:hex:${cleanHex}`;
  const cached = appCache.getFresh<AircraftState | null>(cacheKey);
  if (cached) return cached.value;

  try {
    const resp = await fetch(`${ADSB_LOL_BASE}/hex/${encodeURIComponent(cleanHex)}`, {
      headers: { 'User-Agent': 'SkyTrack/1.0' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { now?: number; ac?: AdsbLolAircraftRaw[] };
    const nowSec = data.now ? Math.floor(data.now / 1000) : Math.floor(Date.now() / 1000);
    const first = Array.isArray(data.ac) && data.ac.length > 0 ? parseAdsbLolAircraft(data.ac[0], nowSec) : null;
    appCache.set(cacheKey, first, 12);
    return first;
  } catch {
    return null;
  }
}

export async function fetchAdsbLolByCallsign(callsign: string): Promise<AircraftState[]> {
  if (!env.ENABLE_ADSB_LOL_FALLBACK) return [];
  const clean = callsign.trim().toUpperCase();
  const cacheKey = `adsblol:cs:${clean}`;
  const cached = appCache.getFresh<AircraftState[]>(cacheKey);
  if (cached) return cached.value;

  try {
    const resp = await fetch(`${ADSB_LOL_BASE}/callsign/${encodeURIComponent(clean)}`, {
      headers: { 'User-Agent': 'SkyTrack/1.0' },
      signal: AbortSignal.timeout(8_000),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { now?: number; ac?: AdsbLolAircraftRaw[] };
    const nowSec = data.now ? Math.floor(data.now / 1000) : Math.floor(Date.now() / 1000);
    const results = (data.ac ?? [])
      .map((item) => parseAdsbLolAircraft(item, nowSec))
      .filter((x): x is AircraftState => x !== null);
    appCache.set(cacheKey, results, 15);
    return results;
  } catch {
    return [];
  }
}

export async function fetchAdsbLolRadius(
  lat: number,
  lon: number,
  radiusNm = 250
): Promise<AircraftState[]> {
  if (!env.ENABLE_ADSB_LOL_FALLBACK) return [];
  const clampedNm = Math.min(Math.max(Math.round(radiusNm), 10), 250);
  const cacheKey = `adsblol:rad:${lat.toFixed(1)}:${lon.toFixed(1)}:${clampedNm}`;
  const cached = appCache.getFresh<AircraftState[]>(cacheKey);
  if (cached) return cached.value;

  try {
    const resp = await fetch(
      `${ADSB_LOL_BASE}/lat/${lat.toFixed(4)}/lon/${lon.toFixed(4)}/dist/${clampedNm}`,
      {
        headers: { 'User-Agent': 'SkyTrack/1.0' },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { now?: number; ac?: AdsbLolAircraftRaw[] };
    const nowSec = data.now ? Math.floor(data.now / 1000) : Math.floor(Date.now() / 1000);
    const results = (data.ac ?? [])
      .map((item) => parseAdsbLolAircraft(item, nowSec))
      .filter((x): x is AircraftState => x !== null);
    appCache.set(cacheKey, results, 15);
    return results;
  } catch {
    return [];
  }
}
