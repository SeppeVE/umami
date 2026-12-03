const CACHE_TTL = 60 * 60 * 1000;

const cache = new Map<string, { expires: number; value: unknown }>();

/** Caches successful results in memory so dashboard reloads don't hit API quotas. */
export async function cached<T>(key: string, fn: () => Promise<T>, ttl = CACHE_TTL): Promise<T> {
  const hit = cache.get(key);

  if (hit && hit.expires > Date.now()) {
    return hit.value as T;
  }

  const value = await fn();

  cache.set(key, { expires: Date.now() + ttl, value });

  if (cache.size > 500) {
    const now = Date.now();
    for (const [k, v] of cache) {
      if (v.expires <= now) cache.delete(k);
    }
  }

  return value;
}

export function toDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function normalizeHost(value: string) {
  let host = value.trim().toLowerCase();

  if (host.startsWith('sc-domain:')) {
    host = host.slice('sc-domain:'.length);
  } else {
    try {
      host = new URL(host.includes('://') ? host : `https://${host}`).hostname;
    } catch {
      // keep as-is
    }
  }

  return host.replace(/^www\./, '').replace(/\/$/, '');
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
