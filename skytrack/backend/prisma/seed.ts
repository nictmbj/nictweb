import { PrismaClient } from '@prisma/client';
import { AIRLINES } from '../data/airlines';
import airportsData from '../data/airports.json';
import { AirportInfo } from '../types/aviation';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Seeding SkyTrack PostgreSQL + PostGIS database...');

  // Ensure PostGIS extension is enabled
  await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS postgis;`);

  // Seed Airlines
  for (const airline of AIRLINES) {
    await prisma.airline.upsert({
      where: { icao: airline.icao },
      update: {
        iata: airline.iata,
        name: airline.name,
        callsign: airline.callsign,
        country: airline.country,
        logoUrl: airline.logoUrl,
      },
      create: {
        icao: airline.icao,
        iata: airline.iata,
        name: airline.name,
        callsign: airline.callsign,
        country: airline.country,
        logoUrl: airline.logoUrl,
      },
    });
  }
  console.log(`Seeded ${AIRLINES.length} airlines.`);

  // Seed Airports in batches
  const airports = airportsData as AirportInfo[];
  const BATCH_SIZE = 250;
  for (let i = 0; i < airports.length; i += BATCH_SIZE) {
    const chunk = airports.slice(i, i + BATCH_SIZE);
    await prisma.airport.createMany({
      data: chunk.map((ap) => ({
        icao: ap.icao,
        iata: ap.iata,
        name: ap.name,
        city: ap.city,
        country: ap.country,
        region: ap.region ?? null,
        latitude: ap.latitude,
        longitude: ap.longitude,
        elevationFt: ap.elevationFt,
        type: ap.type,
        scheduled: Boolean(ap.scheduled),
      })),
      skipDuplicates: true,
    });
  }

  // Populate PostGIS Point geometry column
  await prisma.$executeRawUnsafe(`
    UPDATE "Airport"
    SET "geom" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)
    WHERE "geom" IS NULL;
  `);

  console.log(`Seeded ${airports.length} airports with PostGIS geometries.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
