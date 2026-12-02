-- Enable PostGIS extension (Supabase / Neon / self-hosted PostgreSQL)
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS "Airport" (
  "id" SERIAL PRIMARY KEY,
  "icao" VARCHAR(8) NOT NULL UNIQUE,
  "iata" VARCHAR(4),
  "name" TEXT NOT NULL,
  "city" TEXT,
  "country" VARCHAR(4) NOT NULL,
  "region" TEXT,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "elevationFt" INTEGER,
  "type" TEXT NOT NULL,
  "scheduled" BOOLEAN NOT NULL DEFAULT FALSE,
  "geom" geometry(Point, 4326),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Airport_iata_idx" ON "Airport"("iata");
CREATE INDEX IF NOT EXISTS "Airport_name_idx" ON "Airport"("name");
CREATE INDEX IF NOT EXISTS "Airport_city_idx" ON "Airport"("city");
CREATE INDEX IF NOT EXISTS "Airport_country_idx" ON "Airport"("country");
CREATE INDEX IF NOT EXISTS "Airport_geom_gix" ON "Airport" USING GIST ("geom");

CREATE TABLE IF NOT EXISTS "Airline" (
  "id" SERIAL PRIMARY KEY,
  "icao" VARCHAR(4) NOT NULL UNIQUE,
  "iata" VARCHAR(3),
  "name" TEXT NOT NULL,
  "callsign" TEXT,
  "country" TEXT,
  "logoUrl" TEXT
);

CREATE INDEX IF NOT EXISTS "Airline_iata_idx" ON "Airline"("iata");
CREATE INDEX IF NOT EXISTS "Airline_name_idx" ON "Airline"("name");

CREATE TABLE IF NOT EXISTS "AircraftMetadata" (
  "icao24" VARCHAR(8) PRIMARY KEY,
  "registration" TEXT,
  "manufacturer" TEXT,
  "model" TEXT,
  "typecode" TEXT,
  "operator" TEXT,
  "operatorIcao" TEXT,
  "source" TEXT NOT NULL,
  "fetchedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "AircraftMetadata_registration_idx" ON "AircraftMetadata"("registration");
CREATE INDEX IF NOT EXISTS "AircraftMetadata_operatorIcao_idx" ON "AircraftMetadata"("operatorIcao");

CREATE TABLE IF NOT EXISTS "FlightPositionHistory" (
  "id" BIGSERIAL PRIMARY KEY,
  "icao24" VARCHAR(8) NOT NULL,
  "callsign" VARCHAR(16),
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "altitudeM" DOUBLE PRECISION,
  "velocityMs" DOUBLE PRECISION,
  "headingDeg" DOUBLE PRECISION,
  "verticalRate" DOUBLE PRECISION,
  "onGround" BOOLEAN,
  "source" TEXT NOT NULL,
  "geom" geometry(Point, 4326),
  "observedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "FlightPositionHistory_icao24_observedAt_idx" ON "FlightPositionHistory"("icao24", "observedAt" DESC);
CREATE INDEX IF NOT EXISTS "FlightPositionHistory_callsign_idx" ON "FlightPositionHistory"("callsign");
CREATE INDEX IF NOT EXISTS "FlightPositionHistory_geom_gix" ON "FlightPositionHistory" USING GIST ("geom");

CREATE TABLE IF NOT EXISTS "SavedFlight" (
  "id" SERIAL PRIMARY KEY,
  "clientId" VARCHAR(64) NOT NULL DEFAULT 'default',
  "icao24" VARCHAR(8) NOT NULL,
  "callsign" VARCHAR(16),
  "flightIata" VARCHAR(16),
  "airlineName" TEXT,
  "depAirport" VARCHAR(8),
  "arrAirport" VARCHAR(8),
  "notes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("clientId", "icao24")
);

CREATE TABLE IF NOT EXISTS "FavouriteAirport" (
  "id" SERIAL PRIMARY KEY,
  "clientId" VARCHAR(64) NOT NULL DEFAULT 'default',
  "airportIcao" VARCHAR(8) NOT NULL REFERENCES "Airport"("icao") ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("clientId", "airportIcao")
);

CREATE TABLE IF NOT EXISTS "SearchHistory" (
  "id" SERIAL PRIMARY KEY,
  "clientId" VARCHAR(64) NOT NULL DEFAULT 'default',
  "query" TEXT NOT NULL,
  "searchType" TEXT NOT NULL DEFAULT 'flight',
  "matchedIcao" VARCHAR(8),
  "callsign" VARCHAR(16),
  "airlineName" TEXT,
  "routeLabel" TEXT,
  "searchedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "SearchHistory_clientId_searchedAt_idx" ON "SearchHistory"("clientId", "searchedAt" DESC);

CREATE TABLE IF NOT EXISTS "ApiIngestionLog" (
  "id" SERIAL PRIMARY KEY,
  "provider" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "aircraftCount" INTEGER NOT NULL DEFAULT 0,
  "latencyMs" INTEGER,
  "message" TEXT,
  "recordedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "ApiIngestionLog_provider_recordedAt_idx" ON "ApiIngestionLog"("provider", "recordedAt" DESC);
