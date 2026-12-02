import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional().default(''),
  SKYTRACK_API_KEY: z.string().optional().default(''),
  OPENSKY_CLIENT_ID: z.string().optional().default(''),
  OPENSKY_CLIENT_SECRET: z.string().optional().default(''),
  AVIATIONSTACK_API_KEY: z.string().optional().default(''),
  AIRLABS_API_KEY: z.string().optional().default(''),
  LIVE_CACHE_TTL_SECONDS: z.coerce.number().int().min(5).max(300).default(15),
  METADATA_CACHE_TTL_SECONDS: z.coerce.number().int().min(60).default(86400),
  AIRPORT_BOARD_CACHE_TTL_SECONDS: z.coerce.number().int().min(30).default(120),
  ENABLE_ADSB_LOL_FALLBACK: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
  ENABLE_HEXDB_ENRICHMENT: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function getAllowedOrigins(): string[] {
  return env.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
