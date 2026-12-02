import airportsRaw from '../data/airports.json';
import { getPrisma } from '../db/prisma';
import { AirportBoardsResponse, AirportInfo, AirportMovement } from '../types/aviation';
import { fetchAirLabsAirportMovements, isAirLabsConfigured } from './airlabs';
import { fetchAviationstackAirportMovements, isAviationstackConfigured } from './aviationstack';
import { fetchOpenSkyAirportFlights, isOpenSkyOAuthConfigured } from './opensky';

const AIRPORTS: AirportInfo[] = airportsRaw as AirportInfo[];

const byIcao = new Map<string, AirportInfo>();
const byIata = new Map<string, AirportInfo>();

for (const ap of AIRPORTS) {
  byIcao.set(ap.icao.toUpperCase(), ap);
  if (ap.iata) {
    byIata.set(ap.iata.toUpperCase(), ap);
  }
}

export function getAirportByCode(code: string | null | undefined): AirportInfo | null {
  if (!code) return null;
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  return byIcao.get(clean) ?? byIata.get(clean) ?? null;
}

export function searchAirports(query: string, limit = 25): AirportInfo[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return AIRPORTS.filter((a) => a.type === 'large_airport' && a.iata).slice(0, limit);
  }

  const exact: AirportInfo[] = [];
  const starts: AirportInfo[] = [];
  const contains: AirportInfo[] = [];

  for (const ap of AIRPORTS) {
    const icao = ap.icao.toLowerCase();
    const iata = (ap.iata ?? '').toLowerCase();
    const name = ap.name.toLowerCase();
    const city = (ap.city ?? '').toLowerCase();
    const country = ap.country.toLowerCase();

    if (icao === q || iata === q) {
      exact.push(ap);
    } else if (icao.startsWith(q) || iata.startsWith(q) || city.startsWith(q) || name.startsWith(q)) {
      starts.push(ap);
    } else if (name.includes(q) || city.includes(q) || country === q) {
      contains.push(ap);
    }
  }

  return [...exact, ...starts, ...contains].slice(0, limit);
}

export function getAirportsInBbox(
  lamin: number,
  lomin: number,
  lamax: number,
  lomax: number,
  limit = 120
): AirportInfo[] {
  const matches: AirportInfo[] = [];
  for (const ap of AIRPORTS) {
    if (
      ap.latitude >= lamin &&
      ap.latitude <= lamax &&
      ap.longitude >= lomin &&
      ap.longitude <= lomax &&
      (ap.type === 'large_airport' || ap.iata)
    ) {
      matches.push(ap);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}

export async function getNearbyAirports(lat: number, lon: number, radiusKm = 150, limit = 15): Promise<AirportInfo[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.$queryRaw<AirportInfo[]>`
        SELECT icao, iata, name, city, country, region, latitude, longitude, "elevationFt", type, scheduled
        FROM "Airport"
        WHERE geom IS NOT NULL
          AND ST_DWithin(
            geom::geography,
            ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography,
            ${radiusKm * 1000}
          )
        ORDER BY ST_Distance(
          geom::geography,
          ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography
        ) ASC
        LIMIT ${limit}
      `;
      if (rows.length > 0) return rows;
    } catch {
      // Fallback to haversine scan below
    }
  }

  const withDist = AIRPORTS.map((ap) => ({
    ap,
    distKm: haversineKm(lat, lon, ap.latitude, ap.longitude),
  }))
    .filter((item) => item.distKm <= radiusKm)
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, limit);

  return withDist.map((item) => item.ap);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function getAirportBoards(code: string): Promise<AirportBoardsResponse | null> {
  const airport = getAirportByCode(code);
  if (!airport) return null;

  let arrivals: AirportMovement[] = [];
  let departures: AirportMovement[] = [];
  const sources = new Set<string>();

  if (isAviationstackConfigured()) {
    const [arr, dep] = await Promise.all([
      fetchAviationstackAirportMovements({ iata: airport.iata, icao: airport.icao }, 'arrival'),
      fetchAviationstackAirportMovements({ iata: airport.iata, icao: airport.icao }, 'departure'),
    ]);
    if (arr.length > 0 || dep.length > 0) {
      arrivals = arr;
      departures = dep;
      sources.add('Aviationstack');
    }
  }

  if (arrivals.length === 0 && departures.length === 0 && isAirLabsConfigured()) {
    const [arr, dep] = await Promise.all([
      fetchAirLabsAirportMovements({ iata: airport.iata, icao: airport.icao }, 'arrival'),
      fetchAirLabsAirportMovements({ iata: airport.iata, icao: airport.icao }, 'departure'),
    ]);
    if (arr.length > 0 || dep.length > 0) {
      arrivals = arr;
      departures = dep;
      sources.add('AirLabs');
    }
  }

  if (arrivals.length === 0 && departures.length === 0 && isOpenSkyOAuthConfigured()) {
    const [arr, dep] = await Promise.all([
      fetchOpenSkyAirportFlights(airport.icao, 'arrival'),
      fetchOpenSkyAirportFlights(airport.icao, 'departure'),
    ]);
    if (arr.length > 0 || dep.length > 0) {
      arrivals = arr;
      departures = dep;
      sources.add('OpenSky Network (24h Observed)');
    }
  }

  // Enrich counterpart airport names from local OurAirports dataset
  const enrichMovements = (list: AirportMovement[]): AirportMovement[] =>
    list.map((m) => {
      const cp = getAirportByCode(m.counterpartIcao || m.counterpartIata);
      return {
        ...m,
        counterpartName: m.counterpartName || cp?.name || null,
        counterpartIata: m.counterpartIata || cp?.iata || null,
        counterpartIcao: m.counterpartIcao || cp?.icao || null,
      };
    });

  arrivals = enrichMovements(arrivals);
  departures = enrichMovements(departures);

  const hasSchedules = arrivals.length > 0 || departures.length > 0;
  let message: string | undefined;
  if (!hasSchedules) {
    message =
      'Scheduled arrival/departure timetables require an Aviationstack, AirLabs, or OpenSky OAuth2 credential in backend/.env. Live nearby ADS-B traffic is still shown on the airport map.';
  }

  return {
    airport,
    status: hasSchedules ? 'live' : 'unavailable',
    source: sources.size > 0 ? Array.from(sources).join(', ') : 'None configured for schedules',
    fetchedAtIso: new Date().toISOString(),
    arrivals,
    departures,
    message,
  };
}

export function getTotalAirportsCount(): number {
  return AIRPORTS.length;
}
