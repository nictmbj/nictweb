import { env } from '../config/env';
import { getPrisma } from '../db/prisma';
import { AircraftMetadataInfo } from '../types/aviation';
import { appCache } from './cache';

const HEXDB_BASE = 'https://hexdb.io/api/v1';

interface HexdbAircraftResp {
  ModeS?: string;
  Registration?: string;
  Manufacturer?: string;
  ICAOTypeCode?: string;
  Type?: string;
  RegisteredOwners?: string;
  OperatorFlagCode?: string;
}

interface HexdbRouteResp {
  flight?: string;
  route?: string;
  updatetime?: number;
}

export async function lookupAircraftMetadata(icao24: string): Promise<AircraftMetadataInfo | null> {
  const cleanHex = icao24.trim().toLowerCase();
  if (!cleanHex) return null;

  const cacheKey = `hexdb:aircraft:${cleanHex}`;
  const cached = appCache.getFresh<AircraftMetadataInfo | null>(cacheKey);
  if (cached) return cached.value;

  const prisma = getPrisma();
  if (prisma) {
    try {
      const dbRow = await prisma.aircraftMetadata.findUnique({ where: { icao24: cleanHex } });
      if (dbRow) {
        const mapped: AircraftMetadataInfo = {
          icao24: dbRow.icao24,
          registration: dbRow.registration,
          manufacturer: dbRow.manufacturer,
          model: dbRow.model,
          typecode: dbRow.typecode,
          operator: dbRow.operator,
          operatorIcao: dbRow.operatorIcao,
          source: dbRow.source,
        };
        appCache.set(cacheKey, mapped, env.METADATA_CACHE_TTL_SECONDS);
        return mapped;
      }
    } catch {
      // Fall through to live lookup if DB is unavailable
    }
  }

  if (!env.ENABLE_HEXDB_ENRICHMENT) return null;

  return appCache.singleFlight(cacheKey, async () => {
    try {
      const resp = await fetch(`${HEXDB_BASE}/aircraft/${encodeURIComponent(cleanHex)}`, {
        headers: { 'User-Agent': 'SkyTrack/1.0' },
        signal: AbortSignal.timeout(6_000),
      });
      if (!resp.ok) {
        appCache.set(cacheKey, null, 3600);
        return null;
      }
      const data = (await resp.json()) as HexdbAircraftResp;
      if (!data || (!data.Registration && !data.Type && !data.ICAOTypeCode)) {
        appCache.set(cacheKey, null, 3600);
        return null;
      }

      const info: AircraftMetadataInfo = {
        icao24: cleanHex,
        registration: data.Registration?.trim() || null,
        manufacturer: data.Manufacturer?.trim() || null,
        model: data.Type?.trim() || null,
        typecode: data.ICAOTypeCode?.trim() || null,
        operator: data.RegisteredOwners?.trim() || null,
        operatorIcao: data.OperatorFlagCode?.trim() || null,
        source: 'hexdb.io',
      };

      appCache.set(cacheKey, info, env.METADATA_CACHE_TTL_SECONDS);

      if (prisma) {
        prisma.aircraftMetadata
          .upsert({
            where: { icao24: cleanHex },
            update: {
              registration: info.registration,
              manufacturer: info.manufacturer,
              model: info.model,
              typecode: info.typecode,
              operator: info.operator,
              operatorIcao: info.operatorIcao,
              source: info.source,
              fetchedAt: new Date(),
            },
            create: {
              icao24: cleanHex,
              registration: info.registration,
              manufacturer: info.manufacturer,
              model: info.model,
              typecode: info.typecode,
              operator: info.operator,
              operatorIcao: info.operatorIcao,
              source: info.source,
            },
          })
          .catch(() => undefined);
      }

      return info;
    } catch {
      return null;
    }
  });
}

export async function lookupCallsignRouteCodes(
  callsign: string
): Promise<{ originIcao: string; destinationIcao: string } | null> {
  if (!env.ENABLE_HEXDB_ENRICHMENT) return null;
  const clean = callsign.trim().toUpperCase();
  if (!clean) return null;

  const cacheKey = `hexdb:route:${clean}`;
  const cached = appCache.getFresh<{ originIcao: string; destinationIcao: string } | null>(cacheKey);
  if (cached) return cached.value;

  return appCache.singleFlight(cacheKey, async () => {
    try {
      const resp = await fetch(`${HEXDB_BASE}/route/icao/${encodeURIComponent(clean)}`, {
        headers: { 'User-Agent': 'SkyTrack/1.0' },
        signal: AbortSignal.timeout(6_000),
      });
      if (!resp.ok) {
        appCache.set(cacheKey, null, 1800);
        return null;
      }
      const data = (await resp.json()) as HexdbRouteResp;
      if (!data.route || !data.route.includes('-')) {
        appCache.set(cacheKey, null, 1800);
        return null;
      }
      const parts = data.route.split('-').map((s) => s.trim().toUpperCase());
      if (parts.length < 2 || !parts[0] || !parts[parts.length - 1]) {
        appCache.set(cacheKey, null, 1800);
        return null;
      }
      const result = {
        originIcao: parts[0],
        destinationIcao: parts[parts.length - 1],
      };
      appCache.set(cacheKey, result, 3600);
      return result;
    } catch {
      return null;
    }
  });
}
