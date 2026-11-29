import type { AppConfig } from "./config.js";
import type { DbPool } from "./db.js";
import type { RateLimitResult } from "./rateLimit.js";

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(): void;
}

export interface AppContext {
  pool: DbPool;
  config: AppConfig;
  itemLimiter: RateLimiter;
}
