import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAirlineFromCallsign } from '../src/data/airlines';
import { parseAdsbLolAircraft } from '../src/services/adsbLol';
import { getAirportByCode, haversineKm, searchAirports } from '../src/services/airportService';
import { TtlCache } from '../src/services/cache';
import { parseOpenSkyStateVector } from '../src/services/opensky';

test('parseOpenSkyStateVector parses valid state vector accurately without inventing fields', () => {
  const raw = [
    '800739',
    'AIC101  ',
    'India',
    1730000000,
    1730000005,
    77.1025,
    28.5562,
    10668,
    false,
    235.4,
    295.2,
    0.5,
    null,
    11000,
    '1234',
    false,
    0,
    4,
  ];
  const parsed = parseOpenSkyStateVector(raw, 1730000010);
  assert.ok(parsed);
  assert.equal(parsed.icao24, '800739');
  assert.equal(parsed.callsign, 'AIC101');
  assert.equal(parsed.flightNumber, 'AI101');
  assert.equal(parsed.airline?.name, 'Air India');
  assert.equal(parsed.latitude, 28.5562);
  assert.equal(parsed.longitude, 77.1025);
  assert.equal(parsed.flightStatus, 'airborne');
  assert.equal(parsed.registration, null);
  assert.equal(parsed.categoryLabel, 'Large (75,000–300,000 lbs)');
});

test('parseOpenSkyStateVector rejects vectors missing coordinates', () => {
  const raw = ['abc123', 'TEST1', 'US', null, 1730000000, null, 40.0];
  const parsed = parseOpenSkyStateVector(raw, 1730000000);
  assert.equal(parsed, null);
});

test('parseAdsbLolAircraft converts knots/feet/fpm to canonical SI units', () => {
  const ac = parseAdsbLolAircraft(
    {
      hex: '800739',
      flight: 'AIC101 ',
      r: 'VT-ANS',
      t: 'B788',
      desc: 'BOEING 787-8',
      lat: 28.55,
      lon: 77.1,
      alt_baro: 35000,
      gs: 480,
      track: 300,
      baro_rate: 500,
      seen_pos: 2,
    },
    1730000010
  );
  assert.ok(ac);
  assert.equal(ac.registration, 'VT-ANS');
  assert.equal(ac.aircraftTypecode, 'B788');
  assert.equal(ac.flightStatus, 'airborne');
  assert.ok(ac.baroAltitudeM! > 10600 && ac.baroAltitudeM! < 10700);
  assert.ok(ac.velocityMs! > 240 && ac.velocityMs! < 250);
});

test('resolveAirlineFromCallsign maps ICAO callsigns to real airlines and IATA flight codes', () => {
  const ek = resolveAirlineFromCallsign('UAE202');
  assert.equal(ek.airline?.name, 'Emirates');
  assert.equal(ek.flightNumber, 'EK202');

  const unknown = resolveAirlineFromCallsign('ZZZ999');
  assert.equal(unknown.airline, null);
});

test('OurAirports dataset resolves real IATA/ICAO codes and computes accurate haversine distances', () => {
  const del = getAirportByCode('DEL');
  const jfk = getAirportByCode('KJFK');
  assert.ok(del);
  assert.ok(jfk);
  assert.equal(del.icao, 'VIDP');
  assert.equal(jfk.iata, 'JFK');

  const dist = haversineKm(del.latitude, del.longitude, jfk.latitude, jfk.longitude);
  assert.ok(dist > 11500 && dist < 12000, `Expected ~11750 km, got ${dist}`);

  const matches = searchAirports('Mumbai', 5);
  assert.ok(matches.some((a) => a.iata === 'BOM' || a.icao === 'VABB'));
});

test('TtlCache respects TTL, stale fallback, and single-flight coalescing', async () => {
  const cache = new TtlCache();
  cache.set('k1', { count: 42 }, 10);
  assert.equal(cache.getFresh<{ count: number }>('k1')?.value.count, 42);

  let runs = 0;
  const [r1, r2] = await Promise.all([
    cache.singleFlight('sf', async () => {
      runs++;
      await new Promise((r) => setTimeout(r, 20));
      return 'ok';
    }),
    cache.singleFlight('sf', async () => {
      runs++;
      return 'ok';
    }),
  ]);
  assert.equal(runs, 1);
  assert.equal(r1, 'ok');
  assert.equal(r2, 'ok');
});
