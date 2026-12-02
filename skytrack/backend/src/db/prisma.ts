import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

let prismaInstance: PrismaClient | null = null;
let dbConnected = false;
let dbLastError: string | null = env.DATABASE_URL ? null : 'DATABASE_URL not configured';

export function getPrisma(): PrismaClient | null {
  if (!env.DATABASE_URL) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prismaInstance;
}

export async function initDatabase(): Promise<boolean> {
  const client = getPrisma();
  if (!client) {
    dbConnected = false;
    dbLastError = 'DATABASE_URL not configured (running with in-memory cache fallback)';
    return false;
  }
  try {
    await client.$queryRaw`SELECT 1`;
    dbConnected = true;
    dbLastError = null;
    return true;
  } catch (err) {
    dbConnected = false;
    dbLastError = err instanceof Error ? err.message : String(err);
    return false;
  }
}

export function getDatabaseStatus(): { configured: boolean; connected: boolean; error: string | null } {
  return {
    configured: Boolean(env.DATABASE_URL),
    connected: dbConnected,
    error: dbLastError,
  };
}
