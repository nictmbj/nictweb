import { env } from '../config/env';
import { resolveAirlineFromCallsign } from '../data/airlines';
import { AircraftState, AirportMovement, TrailPoint } from '../types/aviation';
import { appCache } from './cache';

const OPENSKY_BASE = 'https://opensky-network.org/api';
const OPENSKY_TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

interface OAuthTokenCache {
  accessToken: string;
  expiresAtMs: number;
}

let oauthToken: OAuthTokenCache | null = null;

const CATEGORY_LABELS: Record<number, string> = {
  0: 'No information',
  1: 'No ADS-B Emitter Category',
  2: 'Light (< 15,500 lbs)',
  3: 'Small (15,500–75,000 lbs)',
  4: 'Large (75,000–300,000 lbs)',
  5: 'High Vortex Large',
  6: 'Heavy (> 300,000 lbs)',
  7: 'High Performance',
  8: 'Rotorcraft',
  9: 'Glider / Sailplane',
  10: 'Lighter-than-air',
  11: 'Parachutist / Skydiver',
  12: 'Ultralight / Paraglider',
  14: 'Unmanned Aerial Vehicle',
  15: 'Space / Trans-atmospheric',
  16: 'Surface Emergency Vehicle',
  17: 'Surface Service Vehicle',
  18: 'Point Obstacle',
  19: 'Cluster Obstacle',
  20: 'Line Obstacle',
};

export interface BoundingBox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export function isOpenSkyOAuthConfigured(): boolean {
  return Boolean(env.OPENSKY_CLIENT_ID && env.OPENSKY_CLIENT_SECRET);
}

async function getAccessToken(): Promise<string | null> {
  if (!isOpenSkyOAuthConfigured()) return null;
  if (oauthToken && Date.now() < oauthToken.expiresAtMs - 60_000) {
    return oauthToken.accessToken;
  }

  return appCache.singleFlight('opensky:oauth-token', async () => {
    if (oauthToken && Date.now() < oauthToken.expiresAtMs - 60_000) {
      return oauthToken.accessToken;
    }

    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.OPENSKY_CLIENT_ID,
      client_secret: env.OPENSKY_CLIENT_SECRET,
    });

    const resp = await fetch(OPENSKY_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'SkyTrack/1.0',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`OpenSky OAuth2 token error (${resp.status}): ${txt.slice(0, 200)}`);
    }

    const data = (await resp.json()) as { access_token: string; expires_in?: number };
    const ttlMs = (data.expires_in ?? 1800) * 1000;
    oauthToken = {
      accessToken: data.access_token,
      expiresAtMs: Date.now() + ttlMs,
    };
    return oauthToken.accessToken;
  });
}

export function parseOpenSkyStateVector(
  raw: unknown[],
  upstreamTimeSec: number
): AircraftState | null {
  const icao24 = typeof raw[0] === 'string' ? raw[0].trim().toLowerCase() : '';
  const lon = typeof raw[5] === 'number' ? raw[5] : null;
  const lat = typeof raw[6] === 'number' ? raw[6] : null;
  if (!icao24 || lat === null || lon === null) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;

  const callsignRaw = typeof raw[1] === 'string' ? raw[1].trim().toUpperCase() : '';
  const callsign = callsignRaw.length > 0 ? callsignRaw : null;
  const originCountry = typeof raw[2] === 'string' && raw[2].trim() ? raw[2].trim() : null;
  const timePosition = typeof raw[3] === 'number' ? raw[3] : null;
  const lastContact = typeof raw[4] === 'number' ? raw[4] : upstreamTimeSec;
  const baroAltitudeM = typeof raw[7] === 'number' ? raw[7] : null;
  const onGround = typeof raw[8] === 'boolean' ? raw[8] : null;
  const velocityMs = typeof raw[9] === 'number' ? raw[9] : null;
  const headingDeg = typeof raw[10] === 'number' ? raw[10] : null;
  const verticalRateMs = typeof raw[11] === 'number' ? raw[11] : null;
  const geoAltitudeM = typeof raw[13] === 'number' ? raw[13] : null;
  const squawk = typeof raw[14] === 'string' && raw[14].trim() ? raw[14].trim() : null;
  const categoryCode = typeof raw[17] === 'number' ? raw[17] : null;

  const { airline, flightNumber } = resolveAirlineFromCallsign(callsign);
  const altitudeM = geoAltitudeM ?? baroAltitudeM;

  let flightStatus: AircraftState['flightStatus'] = 'unknown';
  if (onGround === true) {
    flightStatus = 'on_ground';
  } else if (onGround === false) {
    flightStatus = 'airborne';
  }

  return {
    icao24,
    callsign,
    flightNumber,
    originCountry,
    latitude: lat,
    longitude: lon,
    baroAltitudeM,
    geoAltitudeM,
    altitudeM,
    velocityMs,
    headingDeg,
    verticalRateMs,
    onGround,
    squawk,
    categoryCode,
    categoryLabel: categoryCode !== null ? (CATEGORY_LABELS[categoryCode] ?? `Category ${categoryCode}`) : null,
    timePosition,
    lastContact,
    lastUpdatedIso: new Date((timePosition ?? lastContact) * 1000).toISOString(),
    dataSource: 'OpenSky Network',
    airline,
    registration: null,
    aircraftModel: null,
    aircraftTypecode: null,
    manufacturer: null,
    departureIcao: null,
    departureIata: null,
    arrivalIcao: null,
    arrivalIata: null,
    flightStatus,
  };
}

export async function fetchOpenSkyStates(bbox?: BoundingBox): Promise<{
  aircraft: AircraftState[];
  upstreamTimestamp: number;
  authMode: 'oauth2' | 'anonymous';
}> {
  const cooldown = appCache.getCooldownRemaining('opensky');
  if (cooldown > 0) {
    throw new Error(`OpenSky API rate-limit cooldown active (${cooldown}s remaining)`);
  }

  const params = new URLSearchParams({ extended: '1' });
  if (bbox) {
    params.set('lamin', bbox.lamin.toFixed(4));
    params.set('lomin', bbox.lomin.toFixed(4));
    params.set('lamax', bbox.lamax.toFixed(4));
    params.set('lomax', bbox.lomax.toFixed(4));
  }

  const headers: Record<string, string> = {
    'User-Agent': 'SkyTrack/1.0',
    Accept: 'application/json',
  };

  let authMode: 'oauth2' | 'anonymous' = 'anonymous';
  try {
    const token = await getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      authMode = 'oauth2';
    }
  } catch (err) {
    console.warn('[OpenSky] OAuth2 failed, falling back to anonymous:', err instanceof Error ? err.message : err);
  }

  const resp = await fetch(`${OPENSKY_BASE}/states/all?${params.toString()}`, {
    headers,
    signal: AbortSignal.timeout(18_000),
  });

  if (resp.status === 429) {
    const retryHeader = resp.headers.get('x-rate-limit-retry-after-seconds');
    const retrySec = retryHeader ? Math.min(Math.max(parseInt(retryHeader, 10) || 60, 15), 600) : 60;
    appCache.setCooldown('opensky', retrySec);
    throw new Error(`OpenSky rate limit exceeded (429). Retry after ${retrySec}s`);
  }

  if (resp.status === 401 && authMode === 'oauth2') {
    oauthToken = null;
  }

  if (!resp.ok) {
    throw new Error(`OpenSky HTTP ${resp.status} ${resp.statusText}`);
  }

  const payload = (await resp.json()) as {
    time?: number;
    states?: unknown[][] | null;
  };

  const upstreamTimestamp = payload.time ?? Math.floor(Date.now() / 1000);
  const rawStates = Array.isArray(payload.states) ? payload.states : [];

  const aircraft: AircraftState[] = [];
  for (const row of rawStates) {
    if (!Array.isArray(row)) continue;
    const parsed = parseOpenSkyStateVector(row, upstreamTimestamp);
    if (parsed) aircraft.push(parsed);
  }

  return { aircraft, upstreamTimestamp, authMode };
}

export async function fetchOpenSkyTrack(icao24: string): Promise<TrailPoint[]> {
  const cleanHex = icao24.trim().toLowerCase();
  const cacheKey = `opensky:track:${cleanHex}`;
  const cached = appCache.getFresh<TrailPoint[]>(cacheKey);
  if (cached) return cached.value;

  if (appCache.getCooldownRemaining('opensky') > 0) {
    return [];
  }

  const headers: Record<string, string> = { 'User-Agent': 'SkyTrack/1.0' };
  const token = await getAccessToken().catch(() => null);
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`${OPENSKY_BASE}/tracks/all?icao24=${encodeURIComponent(cleanHex)}&time=0`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });

  if (!resp.ok) {
    return [];
  }

  const data = (await resp.json()) as {
    icao24?: string;
    path?: Array<[number, number | null, number | null, number | null, number | null, boolean | null]>;
  };

  const points: TrailPoint[] = [];
  if (Array.isArray(data.path)) {
    for (const wp of data.path) {
      const [ts, lat, lon, baroAlt, trueTrack, onGround] = wp;
      if (typeof lat === 'number' && typeof lon === 'number') {
        points.push({
          timestamp: ts,
          latitude: lat,
          longitude: lon,
          altitudeM: typeof baroAlt === 'number' ? baroAlt : null,
          headingDeg: typeof trueTrack === 'number' ? trueTrack : null,
          onGround: typeof onGround === 'boolean' ? onGround : null,
          source: 'OpenSky Tracks',
        });
      }
    }
  }

  appCache.set(cacheKey, points, 45);
  return points;
}

export async function fetchOpenSkyAirportFlights(
  airportIcao: string,
  direction: 'arrival' | 'departure'
): Promise<AirportMovement[]> {
  const cleanIcao = airportIcao.trim().toUpperCase();
  const cacheKey = `opensky:airport:${direction}:${cleanIcao}`;
  const cached = appCache.getFresh<AirportMovement[]>(cacheKey);
  if (cached) return cached.value;

  if (!isOpenSkyOAuthConfigured() || appCache.getCooldownRemaining('opensky') > 0) {
    return [];
  }

  const token = await getAccessToken().catch(() => null);
  if (!token) return [];

  // OpenSky /flights/arrival & /flights/departure return historical/recent flights up to ~yesterday/last 24-48h
  const end = Math.floor(Date.now() / 1000);
  const begin = end - 24 * 3600;
  const endpoint = direction === 'arrival' ? 'arrival' : 'departure';

  const resp = await fetch(
    `${OPENSKY_BASE}/flights/${endpoint}?airport=${encodeURIComponent(cleanIcao)}&begin=${begin}&end=${end}`,
    {
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'SkyTrack/1.0' },
      signal: AbortSignal.timeout(12_000),
    }
  );

  if (!resp.ok) {
    return [];
  }

  const rows = (await resp.json()) as Array<{
    icao24?: string;
    firstSeen?: number;
    estDepartureAirport?: string | null;
    lastSeen?: number;
    estArrivalAirport?: string | null;
    callsign?: string | null;
  }>;

  if (!Array.isArray(rows)) return [];

  const movements: AirportMovement[] = rows.slice(0, 40).map((r) => {
    const callsign = r.callsign ? r.callsign.trim().toUpperCase() : null;
    const { airline, flightNumber } = resolveAirlineFromCallsign(callsign);
    const counterpartIcao =
      direction === 'arrival' ? r.estDepartureAirport ?? null : r.estArrivalAirport ?? null;
    const seenUnix = direction === 'arrival' ? r.lastSeen : r.firstSeen;
    const isoTime = seenUnix ? new Date(seenUnix * 1000).toISOString() : null;

    return {
      direction,
      flightIata: flightNumber,
      flightIcao: callsign,
      callsign,
      airlineName: airline?.name ?? null,
      airlineIata: airline?.iata ?? null,
      airlineIcao: airline?.icao ?? null,
      aircraftIcao24: r.icao24?.toLowerCase() ?? null,
      aircraftRegistration: null,
      aircraftType: null,
      counterpartIata: null,
      counterpartIcao,
      counterpartName: null,
      scheduledTime: null,
      estimatedTime: null,
      actualTime: isoTime,
      terminal: null,
      gate: null,
      status: direction === 'arrival' ? 'Observed Arrival' : 'Observed Departure',
      source: 'OpenSky Network',
    };
  });

  appCache.set(cacheKey, movements, 180);
  return movements;
}
