export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Límite básico en memoria por ventana fija. Suficiente para una instancia y
 * para frenar fuerza bruta contra el handoff. No usa timers: se limpia de
 * forma perezosa al llenarse.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  now?: () => number;
}) {
  const buckets = new Map<string, Bucket>();
  const now = options.now ?? Date.now;

  function prune(current: number): void {
    if (buckets.size < 5_000) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= current) buckets.delete(key);
    }
  }

  return {
    check(key: string): RateLimitResult {
      const current = now();
      prune(current);

      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= current) {
        buckets.set(key, { count: 1, resetAt: current + options.windowMs });
        return {
          allowed: true,
          remaining: options.max - 1,
          retryAfterSeconds: 0,
        };
      }

      bucket.count += 1;
      if (bucket.count <= options.max) {
        return {
          allowed: true,
          remaining: options.max - bucket.count,
          retryAfterSeconds: 0,
        };
      }

      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAt - current) / 1000),
        ),
      };
    },

    reset(): void {
      buckets.clear();
    },
  };
}
