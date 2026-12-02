import { env } from '../config/env';
import { resolveAirlineFromCallsign } from '../data/airlines';
import { getPrisma } from '../db/prisma';
import {
  AircraftMetadataInfo,
  AircraftState,
  FeedResponse,
  FlightDetailsResponse,
  RouteSummary,
  TrailPoint,
} from '../types/aviation';
import { fetchAdsbLolByCallsign, fetchAdsbLolByHex, fetchAdsbLolRadius } from './adsbLol';
import { fetchAirLabsFlight } from './airlabs';
import { getAirportByCode } from './airportService';
import { fetchAviationstackFlight } from './aviationstack';
import { appCache } from './cache';
import { lookupAircraftMetadata, lookupCallsignRouteCodes } from './hexdb';
import { BoundingBox, fetchOpenSkyStates, fetchOpenSkyTrack, isOpenSkyOAuthConfigured } from './opensky';

const MAX_TRAIL_POINTS_PER_AIRCRAFT = 60;
const observedTrails = new Map<string, TrailPoint[]>();

interface FeedHealthTelemetry {
  lastSuccessfulIso: string | null;
  lastAttemptIso: string | null;
  lastError: string | null;
  activeProvider: string;
  authMode: FeedResponse['authMode'];
  lastVisibleCount: number;
}

const feedTelemetry: FeedHealthTelemetry = {
  lastSuccessfulIso: null,
  lastAttemptIso: null,
  lastError: null,
  activeProvider: 'OpenSky Network',
  authMode: isOpenSkyOAuthConfigured() ? 'oauth2' : 'anonymous',
  lastVisibleCount: 0,
};

function recordObservedTrailPoints(aircraftList: AircraftState[]): void {
  for (const ac of aircraftList) {
    const existing = observedTrails.get(ac.icao24) ?? [];
    const last = existing[existing.length - 1];
    const ts = ac.timePosition ?? ac.lastContact;
    if (
      !last ||
      ts > last.timestamp ||
      Math.abs(ac.latitude - last.latitude) > 0.0005 ||
      Math.abs(ac.longitude - last.longitude) > 0.0005
    ) {
      existing.push({
        latitude: ac.latitude,
        longitude: ac.longitude,
        altitudeM: ac.altitudeM,
        headingDeg: ac.headingDeg,
        timestamp: ts,
        onGround: ac.onGround,
        source: ac.dataSource,
      });
      if (existing.length > MAX_TRAIL_POINTS_PER_AIRCRAFT) {
        existing.splice(0, existing.length - MAX_TRAIL_POINTS_PER_AIRCRAFT);
      }
      observedTrails.set(ac.icao24, existing);
    }
  }
  // Cap map size to prevent unbounded memory growth
  if (observedTrails.size > 25_000) {
    const keys = Array.from(observedTrails.keys()).slice(0, 5_000);
    for (const k of keys) observedTrails.delete(k);
  }
}

async function persistIngestionLog(
  provider: string,
  status: string,
  aircraftCount: number,
  latencyMs: number,
  message?: string
): Promise<void> {
  const prisma = getPrisma();
  if (!prisma) return;
  try {
    await prisma.apiIngestionLog.create({
      data: { provider, status, aircraftCount, latencyMs, message: message ?? null },
    });
  } catch {
    // Non-fatal
  }
}

function summarizeAircraftFeed(
  aircraft: AircraftState[],
  meta: {
    status: FeedResponse['status'];
    stale: boolean;
    ageSeconds: number;
    provider: string;
    authMode: FeedResponse['authMode'];
    upstreamTimestamp: number | null;
    fetchedAtIso: string;
    message?: string;
  }
): FeedResponse {
  let airborne = 0;
  let onGround = 0;
  let knownStatusCount = 0;
  const airlines = new Set<string>();

  for (const ac of aircraft) {
    if (ac.onGround === false) {
      airborne++;
      knownStatusCount++;
    } else if (ac.onGround === true) {
      onGround++;
      knownStatusCount++;
    }
    if (ac.airline?.icao) {
      airlines.add(ac.airline.icao);
    } else if (ac.callsign) {
      const prefix = ac.callsign.slice(0, 3);
      if (/^[A-Z]{3}$/.test(prefix)) airlines.add(prefix);
    }
  }

  return {
    ...meta,
    totalInFeed: aircraft.length,
    airborneCount: knownStatusCount > 0 ? airborne : null,
    onGroundCount: knownStatusCount > 0 ? onGround : null,
    airlinesRepresented: airlines.size,
    aircraft,
  };
}

function bboxCacheKey(bbox?: BoundingBox): string {
  if (!bbox) return 'feed:global';
  // Snap bbox to 1-degree grid to maximize cache hit ratio across nearby pans
  const s = (n: number) => Math.round(n);
  return `feed:bbox:${s(bbox.lamin)}:${s(bbox.lomin)}:${s(bbox.lamax)}:${s(bbox.lomax)}`;
}

export async function getLiveFlightsFeed(bbox?: BoundingBox): Promise<FeedResponse> {
  const cacheKey = bboxCacheKey(bbox);
  const fresh = appCache.getFresh<{
    aircraft: AircraftState[];
    upstreamTimestamp: number;
    authMode: FeedResponse['authMode'];
    provider: string;
    fetchedAtIso: string;
  }>(cacheKey);

  if (fresh) {
    return summarizeAircraftFeed(fresh.value.aircraft, {
      status: 'live',
      stale: false,
      ageSeconds: fresh.ageSeconds,
      provider: fresh.value.provider,
      authMode: fresh.value.authMode,
      upstreamTimestamp: fresh.value.upstreamTimestamp,
      fetchedAtIso: fresh.value.fetchedAtIso,
    });
  }

  return appCache.singleFlight(cacheKey, async () => {
    const startMs = Date.now();
    feedTelemetry.lastAttemptIso = new Date().toISOString();

    try {
      const result = await fetchOpenSkyStates(bbox);
      const fetchedAtIso = new Date().toISOString();
      const entry = {
        aircraft: result.aircraft,
        upstreamTimestamp: result.upstreamTimestamp,
        authMode: result.authMode,
        provider: 'OpenSky Network',
        fetchedAtIso,
      };
      appCache.set(cacheKey, entry, env.LIVE_CACHE_TTL_SECONDS);
      recordObservedTrailPoints(result.aircraft);

      feedTelemetry.lastSuccessfulIso = fetchedAtIso;
      feedTelemetry.lastError = null;
      feedTelemetry.activeProvider = 'OpenSky Network';
      feedTelemetry.authMode = result.authMode;
      feedTelemetry.lastVisibleCount = result.aircraft.length;

      void persistIngestionLog(
        'opensky',
        'ok',
        result.aircraft.length,
        Date.now() - startMs
      );

      return summarizeAircraftFeed(result.aircraft, {
        status: 'live',
        stale: false,
        ageSeconds: 0,
        provider: 'OpenSky Network',
        authMode: result.authMode,
        upstreamTimestamp: result.upstreamTimestamp,
        fetchedAtIso,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      feedTelemetry.lastError = errMsg;
      void persistIngestionLog('opensky', 'error', 0, Date.now() - startMs, errMsg);

      // 1. Check stale cache first (real data, clearly flagged as cached/stale)
      const stale = appCache.getStale<{
        aircraft: AircraftState[];
        upstreamTimestamp: number;
        authMode: FeedResponse['authMode'];
        provider: string;
        fetchedAtIso: string;
      }>(cacheKey, 15 * 60 * 1000);

      if (stale) {
        return summarizeAircraftFeed(stale.value.aircraft, {
          status: 'cached',
          stale: true,
          ageSeconds: stale.ageSeconds,
          provider: stale.value.provider,
          authMode: stale.value.authMode,
          upstreamTimestamp: stale.value.upstreamTimestamp,
          fetchedAtIso: stale.value.fetchedAtIso,
          message: `Showing cached live snapshot (${stale.ageSeconds}s old) because upstream feed returned: ${errMsg}`,
        });
      }

      // 2. If bounding box is reasonably focused and adsb.lol fallback is enabled, try real adsb.lol data
      if (bbox && env.ENABLE_ADSB_LOL_FALLBACK) {
        const centerLat = (bbox.lamin + bbox.lamax) / 2;
        const centerLon = (bbox.lomin + bbox.lomax) / 2;
        const adsbAircraft = await fetchAdsbLolRadius(centerLat, centerLon, 250);
        if (adsbAircraft.length > 0) {
          const fetchedAtIso = new Date().toISOString();
          const entry = {
            aircraft: adsbAircraft,
            upstreamTimestamp: Math.floor(Date.now() / 1000),
            authMode: 'secondary' as const,
            provider: 'adsb.lol (Secondary Live ADS-B)',
            fetchedAtIso,
          };
          appCache.set(cacheKey, entry, env.LIVE_CACHE_TTL_SECONDS);
          recordObservedTrailPoints(adsbAircraft);
          feedTelemetry.lastSuccessfulIso = fetchedAtIso;
          feedTelemetry.activeProvider = entry.provider;
          feedTelemetry.authMode = 'secondary';
          feedTelemetry.lastVisibleCount = adsbAircraft.length;

          return summarizeAircraftFeed(adsbAircraft, {
            status: 'live',
            stale: false,
            ageSeconds: 0,
            provider: entry.provider,
            authMode: 'secondary',
            upstreamTimestamp: entry.upstreamTimestamp,
            fetchedAtIso,
            message: `Primary OpenSky feed unavailable (${errMsg}); switched to real-time adsb.lol regional ADS-B feed.`,
          });
        }
      }

      // 3. Never fabricate fake positions — honestly return unavailable
      return summarizeAircraftFeed([], {
        status: 'unavailable',
        stale: false,
        ageSeconds: 0,
        provider: 'Unavailable',
        authMode: 'none',
        upstreamTimestamp: null,
        fetchedAtIso: new Date().toISOString(),
        message: `Live flight tracking feed is currently unavailable (${errMsg}).`,
      });
    }
  });
}

export async function searchFlights(params: {
  q?: string;
  airline?: string;
  airport?: string;
  registration?: string;
  icao24?: string;
  minAltFt?: number;
  maxAltFt?: number;
  minSpeedKts?: number;
  maxSpeedKts?: number;
  aircraftType?: string;
}): Promise<{ feed: FeedResponse; matches: AircraftState[] }> {
  const feed = await getLiveFlightsFeed();
  let pool = feed.aircraft;

  const q = params.q?.trim().toLowerCase() ?? '';
  const airlineFilter = params.airline?.trim().toLowerCase() ?? '';
  const regFilter = params.registration?.trim().toLowerCase() ?? '';
  const icaoFilter = params.icao24?.trim().toLowerCase() ?? '';
  const typeFilter = params.aircraftType?.trim().toLowerCase() ?? '';
  const airportFilter = params.airport?.trim().toUpperCase() ?? '';

  // Also check adsb.lol directly if searching for a specific ICAO24 or callsign not in global cache
  if (q && pool.length > 0) {
    const exactMatch = pool.some(
      (ac) =>
        ac.icao24 === q ||
        ac.callsign?.toLowerCase() === q ||
        ac.flightNumber?.toLowerCase() === q
    );
    if (!exactMatch && /^[a-z0-9]{4,8}$/i.test(q)) {
      const [byHex, byCs] = await Promise.all([
        /^[0-9a-f]{6}$/i.test(q) ? fetchAdsbLolByHex(q) : Promise.resolve(null),
        fetchAdsbLolByCallsign(q),
      ]);
      const extras = [...(byHex ? [byHex] : []), ...byCs];
      if (extras.length > 0) {
        const seen = new Set(pool.map((p) => p.icao24));
        pool = [...extras.filter((e) => !seen.has(e.icao24)), ...pool];
      }
    }
  }

  // Check DB/cache metadata enrichment for registration/type search if needed
  const prisma = getPrisma();
  const metaMap = new Map<string, AircraftMetadataInfo>();
  if (prisma && (q || regFilter || typeFilter)) {
    try {
      const dbMeta = await prisma.aircraftMetadata.findMany({
        where: {
          OR: [
            ...(regFilter ? [{ registration: { contains: regFilter, mode: 'insensitive' as const } }] : []),
            ...(typeFilter ? [{ typecode: { contains: typeFilter, mode: 'insensitive' as const } }] : []),
            ...(q
              ? [
                  { registration: { contains: q, mode: 'insensitive' as const } },
                  { model: { contains: q, mode: 'insensitive' as const } },
                ]
              : []),
          ],
        },
        take: 100,
      });
      for (const m of dbMeta) {
        metaMap.set(m.icao24.toLowerCase(), {
          icao24: m.icao24,
          registration: m.registration,
          manufacturer: m.manufacturer,
          model: m.model,
          typecode: m.typecode,
          operator: m.operator,
          operatorIcao: m.operatorIcao,
          source: m.source,
        });
      }
    } catch {
      // Ignore DB failure
    }
  }

  const enrichedPool = pool.map((ac) => {
    const m = metaMap.get(ac.icao24);
    if (!m) return ac;
    return {
      ...ac,
      registration: ac.registration ?? m.registration,
      aircraftModel: ac.aircraftModel ?? m.model,
      aircraftTypecode: ac.aircraftTypecode ?? m.typecode,
      manufacturer: ac.manufacturer ?? m.manufacturer,
    };
  });

  // If airportFilter is set, resolve target airport coordinates to also match nearby/terminal-area traffic if route unknown
  const targetAirport = airportFilter ? getAirportByCode(airportFilter) : null;

  const matches = enrichedPool.filter((ac) => {
    if (icaoFilter && !ac.icao24.includes(icaoFilter)) return false;
    if (regFilter && !(ac.registration ?? '').toLowerCase().includes(regFilter)) return false;
    if (airlineFilter) {
      const name = (ac.airline?.name ?? '').toLowerCase();
      const iata = (ac.airline?.iata ?? '').toLowerCase();
      const icao = (ac.airline?.icao ?? '').toLowerCase();
      if (!name.includes(airlineFilter) && iata !== airlineFilter && icao !== airlineFilter) {
        return false;
      }
    }
    if (typeFilter) {
      const tCode = (ac.aircraftTypecode ?? '').toLowerCase();
      const model = (ac.aircraftModel ?? '').toLowerCase();
      const cat = (ac.categoryLabel ?? '').toLowerCase();
      if (!tCode.includes(typeFilter) && !model.includes(typeFilter) && !cat.includes(typeFilter)) {
        return false;
      }
    }
    if (typeof params.minAltFt === 'number') {
      const altFt = ac.altitudeM !== null ? ac.altitudeM * 3.28084 : null;
      if (altFt === null || altFt < params.minAltFt) return false;
    }
    if (typeof params.maxAltFt === 'number') {
      const altFt = ac.altitudeM !== null ? ac.altitudeM * 3.28084 : null;
      if (altFt === null || altFt > params.maxAltFt) return false;
    }
    if (typeof params.minSpeedKts === 'number') {
      const spdKts = ac.velocityMs !== null ? ac.velocityMs * 1.94384 : null;
      if (spdKts === null || spdKts < params.minSpeedKts) return false;
    }
    if (typeof params.maxSpeedKts === 'number') {
      const spdKts = ac.velocityMs !== null ? ac.velocityMs * 1.94384 : null;
      if (spdKts === null || spdKts > params.maxSpeedKts) return false;
    }
    if (airportFilter) {
      const matchesRoute =
        ac.departureIcao === airportFilter ||
        ac.departureIata === airportFilter ||
        ac.arrivalIcao === airportFilter ||
        ac.arrivalIata === airportFilter;
      if (!matchesRoute && targetAirport) {
        // Match traffic within ~45km (~25nm) of the airport if explicit route codes aren't in the global feed
        const dLat = Math.abs(ac.latitude - targetAirport.latitude);
        const dLon = Math.abs(ac.longitude - targetAirport.longitude);
        if (dLat > 0.45 || dLon > 0.45) return false;
      } else if (!matchesRoute) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        ac.icao24,
        ac.callsign,
        ac.flightNumber,
        ac.registration,
        ac.airline?.name,
        ac.airline?.iata,
        ac.airline?.icao,
        ac.originCountry,
        ac.aircraftModel,
        ac.aircraftTypecode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return { feed, matches: matches.slice(0, 150) };
}

export async function getFlightDetails(identifier: string): Promise<FlightDetailsResponse> {
  const cleanId = identifier.trim();
  const isHex = /^[0-9a-f]{6}$/i.test(cleanId);

  const feed = await getLiveFlightsFeed();
  let aircraft =
    feed.aircraft.find(
      (ac) =>
        ac.icao24.toLowerCase() === cleanId.toLowerCase() ||
        ac.callsign?.toUpperCase() === cleanId.toUpperCase() ||
        ac.flightNumber?.toUpperCase() === cleanId.toUpperCase()
    ) ?? null;

  // Try adsb.lol if not found in OpenSky cache or to enrich missing fields
  const adsbFallback = isHex
    ? await fetchAdsbLolByHex(cleanId)
    : (await fetchAdsbLolByCallsign(cleanId))[0] ?? null;

  if (!aircraft && adsbFallback) {
    aircraft = adsbFallback;
  } else if (aircraft && adsbFallback) {
    aircraft = {
      ...aircraft,
      registration: aircraft.registration ?? adsbFallback.registration,
      aircraftModel: aircraft.aircraftModel ?? adsbFallback.aircraftModel,
      aircraftTypecode: aircraft.aircraftTypecode ?? adsbFallback.aircraftTypecode,
    };
  }

  const targetHex = aircraft?.icao24 ?? (isHex ? cleanId.toLowerCase() : null);
  const targetCallsign = aircraft?.callsign ?? (!isHex ? cleanId.toUpperCase() : null);

  const [metadata, hexRoute, openSkyTrail] = await Promise.all([
    targetHex ? lookupAircraftMetadata(targetHex) : Promise.resolve(null),
    targetCallsign ? lookupCallsignRouteCodes(targetCallsign) : Promise.resolve(null),
    targetHex ? fetchOpenSkyTrack(targetHex) : Promise.resolve([]),
  ]);

  if (aircraft && metadata) {
    const resolvedAirline =
      aircraft.airline ??
      (metadata.operatorIcao
        ? resolveAirlineFromCallsign(`${metadata.operatorIcao}1`).airline
        : null);
    aircraft = {
      ...aircraft,
      airline: resolvedAirline,
      registration: aircraft.registration ?? metadata.registration,
      aircraftModel: aircraft.aircraftModel ?? metadata.model,
      aircraftTypecode: aircraft.aircraftTypecode ?? metadata.typecode,
      manufacturer: aircraft.manufacturer ?? metadata.manufacturer,
    };
  }

  // Enrich route using Aviationstack -> AirLabs -> hexdb + OurAirports coordinates
  let route: RouteSummary | null = null;
  if (targetCallsign || aircraft?.flightNumber) {
    route =
      (await fetchAviationstackFlight({
        flightIcao: targetCallsign ?? undefined,
        flightIata: aircraft?.flightNumber ?? undefined,
      })) ??
      (await fetchAirLabsFlight({
        flightIcao: targetCallsign ?? undefined,
        flightIata: aircraft?.flightNumber ?? undefined,
      }));
  }

  if (!route && hexRoute) {
    const depAp = getAirportByCode(hexRoute.originIcao);
    const arrAp = getAirportByCode(hexRoute.destinationIcao);
    route = {
      flightCode: aircraft?.flightNumber ?? targetCallsign,
      departure: depAp
        ? {
            icao: depAp.icao,
            iata: depAp.iata,
            name: depAp.name,
            city: depAp.city,
            country: depAp.country,
            latitude: depAp.latitude,
            longitude: depAp.longitude,
            scheduledTime: null,
            estimatedTime: null,
            actualTime: null,
            terminal: null,
            gate: null,
          }
        : {
            icao: hexRoute.originIcao,
            iata: null,
            name: null,
            city: null,
            country: null,
            latitude: null,
            longitude: null,
            scheduledTime: null,
            estimatedTime: null,
            actualTime: null,
            terminal: null,
            gate: null,
          },
      arrival: arrAp
        ? {
            icao: arrAp.icao,
            iata: arrAp.iata,
            name: arrAp.name,
            city: arrAp.city,
            country: arrAp.country,
            latitude: arrAp.latitude,
            longitude: arrAp.longitude,
            scheduledTime: null,
            estimatedTime: null,
            actualTime: null,
            terminal: null,
            gate: null,
          }
        : {
            icao: hexRoute.destinationIcao,
            iata: null,
            name: null,
            city: null,
            country: null,
            latitude: null,
            longitude: null,
            scheduledTime: null,
            estimatedTime: null,
            actualTime: null,
            terminal: null,
            gate: null,
          },
      status: aircraft?.flightStatus === 'airborne' ? 'En Route' : aircraft?.flightStatus === 'on_ground' ? 'On Ground' : null,
      source: 'hexdb.io + OurAirports',
    };
  } else if (route) {
    // Hydrate coordinates from OurAirports if Aviationstack/AirLabs didn't include lat/lon
    if (route.departure && (route.departure.latitude === null || route.departure.longitude === null)) {
      const depAp = getAirportByCode(route.departure.icao || route.departure.iata);
      if (depAp) {
        route.departure.latitude = depAp.latitude;
        route.departure.longitude = depAp.longitude;
        route.departure.city = route.departure.city ?? depAp.city;
        route.departure.country = route.departure.country ?? depAp.country;
      }
    }
    if (route.arrival && (route.arrival.latitude === null || route.arrival.longitude === null)) {
      const arrAp = getAirportByCode(route.arrival.icao || route.arrival.iata);
      if (arrAp) {
        route.arrival.latitude = arrAp.latitude;
        route.arrival.longitude = arrAp.longitude;
        route.arrival.city = route.arrival.city ?? arrAp.city;
        route.arrival.country = route.arrival.country ?? arrAp.country;
      }
    }
  }

  if (aircraft && route) {
    aircraft.departureIcao = route.departure?.icao ?? null;
    aircraft.departureIata = route.departure?.iata ?? null;
    aircraft.arrivalIcao = route.arrival?.icao ?? null;
    aircraft.arrivalIata = route.arrival?.iata ?? null;
  }

  const localTrail = targetHex ? observedTrails.get(targetHex) ?? [] : [];
  const trail = openSkyTrail.length >= localTrail.length ? openSkyTrail : localTrail;
  const trailSource =
    openSkyTrail.length > 0
      ? 'OpenSky Network Tracks'
      : localTrail.length > 0
      ? 'SkyTrack Observed Feed History'
      : null;

  return {
    aircraft,
    metadata,
    route,
    trail,
    trailSource,
    lastUpdatedIso: aircraft?.lastUpdatedIso ?? new Date().toISOString(),
    unavailableReason: !aircraft
      ? `Aircraft "${cleanId}" is not currently broadcasting in the live ADS-B feed.`
      : undefined,
  };
}

export function getFeedTelemetry(): FeedHealthTelemetry {
  return { ...feedTelemetry };
}
