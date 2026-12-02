interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

/**
 * In-memory TTL cache with single-flight coalescing and stale fallback support.
 * Prevents thundering herds and protects upstream aviation API quotas.
 */
export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private cooldowns = new Map<string, number>();

  getFresh<T>(key: string): { value: T; ageSeconds: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    const now = Date.now();
    if (now > entry.expiresAt) return null;
    return {
      value: entry.value as T,
      ageSeconds: Math.max(0, Math.round((now - entry.fetchedAt) / 1000)),
    };
  }

  getStale<T>(key: string, maxStaleMs = 10 * 60 * 1000): { value: T; ageSeconds: number } | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    const now = Date.now();
    if (now - entry.fetchedAt > maxStaleMs) return null;
    return {
      value: entry.value as T,
      ageSeconds: Math.max(0, Math.round((now - entry.fetchedAt) / 1000)),
    };
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    const now = Date.now();
    this.store.set(key, {
      value,
      fetchedAt: now,
      expiresAt: now + ttlSeconds * 1000,
    });
  }

  async singleFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }
    const promise = fn().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }

  setCooldown(provider: string, seconds: number): void {
    this.cooldowns.set(provider, Date.now() + seconds * 1000);
  }

  getCooldownRemaining(provider: string): number {
    const until = this.cooldowns.get(provider);
    if (!until) return 0;
    const remaining = Math.ceil((until - Date.now()) / 1000);
    if (remaining <= 0) {
      this.cooldowns.delete(provider);
      return 0;
    }
    return remaining;
  }

  clear(): void {
    this.store.clear();
  }

  stats(): { keys: number; activeCooldowns: Record<string, number> } {
    const activeCooldowns: Record<string, number> = {};
    for (const [provider] of this.cooldowns) {
      const rem = this.getCooldownRemaining(provider);
      if (rem > 0) activeCooldowns[provider] = rem;
    }
    return { keys: this.store.size, activeCooldowns };
  }
}

export const appCache = new TtlCache();
