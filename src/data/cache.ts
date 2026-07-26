interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
}

/** Shared process-wide cache (bootstrap-static is ~1.5MB and shared by all routes). */
export const appCache = new TtlCache();

export const BOOTSTRAP_TTL_MS = 60 * 60 * 1000; // 1 hour
export const FIXTURES_TTL_MS = 30 * 60 * 1000; // 30 minutes
