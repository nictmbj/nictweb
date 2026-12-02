# SkyTrack REST & WebSocket API Documentation

Base URL (local): `http://localhost:4000/api`  
WebSocket URL (local): `ws://localhost:4000/ws`

---

## 1. Health & Telemetry Status

### `GET /api/health`
Returns basic liveness status.

### `GET /api/status`
Returns database connectivity, WebSocket client count, indexed airports count, active cache cooldowns, and configured aviation provider modes (`opensky`, `adsbLol`, `hexdb`, `aviationstack`, `airlabs`).

---

## 2. Live Flights

### `GET /api/flights`
Fetch live ADS-B aircraft positions from OpenSky Network (with TTL caching and real `adsb.lol` regional fallback).
- Optional query params: `lamin`, `lomin`, `lamax`, `lomax` (geographic bounding box in decimal degrees).
- Response includes: `status` (`live` | `cached` | `unavailable`), `stale`, `ageSeconds`, `provider`, `authMode`, `totalInFeed`, `airborneCount`, `onGroundCount`, `airlinesRepresented`, `aircraft[]`.

### `GET /api/flights/search`
Search live flights in the active feed + `adsb.lol` hex/callsign lookup.
- Query params: `q`, `airline`, `airport`, `registration`, `icao24`, `aircraftType`, `minAltFt`, `maxAltFt`, `minSpeedKts`, `maxSpeedKts`.

### `GET /api/flights/:id`
Retrieve enriched real-time details for a single aircraft by `icao24` hex (e.g. `800739`), callsign (e.g. `AIC101`), or flight number.
- Enriches aircraft registration, model, typecode (`hexdb.io` / `adsb.lol`), route & schedules (`Aviationstack` / `AirLabs` / `hexdb.io` + `OurAirports`), and flight trail (`OpenSky /tracks/all` + observed history).

### `GET /api/flights/:id/trail`
Returns historical track waypoints for the requested aircraft.

---

## 3. Airports

### `GET /api/airports`
- Search by query: `?q=Delhi&limit=25`
- Bounding box query: `?lamin=...&lomin=...&lamax=...&lomax=...`

### `GET /api/airports/nearby`
PostGIS spatial (`ST_DWithin`) or Haversine radius lookup: `?lat=28.55&lon=77.10&radiusKm=150&limit=15`.

### `GET /api/airports/:code`
Lookup airport by IATA (`DEL`) or ICAO (`VIDP`).

### `GET /api/airports/:code/boards`
Returns airport metadata, Arrivals & Departures schedules (when Aviationstack, AirLabs, or OpenSky OAuth2 is configured), and live terminal ADS-B traffic within ~55 km.

---

## 4. Dashboard & User Preferences

### `GET /api/dashboard/summary`
Aggregated dashboard telemetry: active feed counts, top airlines, recent searches, saved flights, favourite airports, and database health.

### `GET /api/user/saved-flights` | `POST /api/user/saved-flights` | `DELETE /api/user/saved-flights/:icao24`
Manage bookmarked flights (scoped by `x-client-id` header; protected by `x-api-key` if `SKYTRACK_API_KEY` is configured).

### `GET /api/user/favourite-airports` | `POST /api/user/favourite-airports` | `DELETE /api/user/favourite-airports/:icao`
Manage favourite airports.

---

## 5. WebSocket Protocol (`/ws`)
- On connect, server pushes `{ "type": "feed_update", "payload": FeedResponse }`.
- Client may send `{ "type": "subscribe", "bbox": { "lamin", "lomin", "lamax", "lomax" } }` to receive viewport-filtered live broadcasts.
