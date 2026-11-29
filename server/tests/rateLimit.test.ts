import { describe, expect, test } from "bun:test";
import { createRateLimiter } from "../src/rateLimit";

describe("rate limit básico", () => {
  test("permite hasta el máximo y luego bloquea con Retry-After", () => {
    let now = 1_000_000;
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
      now: () => now,
    });

    expect(limiter.check("ip:1").allowed).toBe(true);
    expect(limiter.check("ip:1").allowed).toBe(true);

    const blocked = limiter.check("ip:1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Otra clave tiene su propia ventana.
    expect(limiter.check("ip:2").allowed).toBe(true);
  });

  test("la ventana se reinicia al pasar el tiempo", () => {
    let now = 0;
    const limiter = createRateLimiter({
      windowMs: 1_000,
      max: 1,
      now: () => now,
    });

    expect(limiter.check("k").allowed).toBe(true);
    expect(limiter.check("k").allowed).toBe(false);

    now = 1_001;
    expect(limiter.check("k").allowed).toBe(true);
  });
});
