import { describe, expect, test } from "bun:test";
import { newPkce, newState, sanitizeNext } from "../src/oauth";

describe("sanitizeNext del callback OAuth", () => {
  test("acepta rutas internas normales", () => {
    expect(sanitizeNext("/")).toBe("/");
    expect(sanitizeNext("/item/123?x=1")).toBe("/item/123?x=1");
    expect(sanitizeNext("/persona/@ana")).toBe("/persona/@ana");
  });

  test("rechaza destinos externos o peligrosos", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "/con\nsalto",
      "/con\x00nulo",
      "",
      null,
      123,
    ]) {
      expect(sanitizeNext(value)).toBeNull();
    }
  });
});

describe("PKCE y state", () => {
  test("genera verifier, challenge S256 y state distintos", () => {
    const pair = newPkce();
    expect(pair.method).toBe("S256");
    expect(pair.verifier.length).toBeGreaterThanOrEqual(43);
    expect(pair.challenge).not.toBe(pair.verifier);
    expect(newState()).not.toBe(newState());
  });
});
