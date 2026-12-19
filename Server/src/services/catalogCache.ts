const DEFAULT_TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

let catalogEntry: CacheEntry<unknown> | null = null;

export function getCachedCatalog<T>(): T | null {
  if (!catalogEntry) return null;
  if (Date.now() >= catalogEntry.expiresAt) {
    catalogEntry = null;
    return null;
  }
  return catalogEntry.value as T;
}

export function setCachedCatalog<T>(value: T, ttlMs = DEFAULT_TTL_MS): void {
  catalogEntry = {
    value,
    expiresAt: Date.now() + ttlMs,
  };
}

export function invalidateCatalogCache(): void {
  catalogEntry = null;
}
