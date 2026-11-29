import { describe, expect, test } from "bun:test";
import {
  decodeCursor,
  encodeCursor,
  parseLimit,
} from "../src/pagination";

const ID = "3f0c8a2e-1b2d-4c3e-8f90-123456789abc";

describe("cursor del feed (created_at, id)", () => {
  test("codifica y decodifica sin perder la fecha ni el id", () => {
    const createdAt = "2026-11-28T10:20:30.123Z";
    const cursor = encodeCursor(createdAt, ID);

    expect(cursor).toBe(`${createdAt},${ID}`);
    expect(decodeCursor(cursor)).toEqual({
      createdAt,
      id: ID,
    });
  });

  test("acepta un Date y lo pasa a ISO", () => {
    const date = new Date("2026-01-02T03:04:05.000Z");
    expect(decodeCursor(encodeCursor(date, ID))?.createdAt).toBe(
      date.toISOString(),
    );
  });

  test("rechaza cursores con fecha o uuid inválidos", () => {
    expect(decodeCursor("")).toBeNull();
    expect(decodeCursor("sin-coma")).toBeNull();
    expect(decodeCursor("2026-11-28,no-es-uuid")).toBeNull();
    expect(decodeCursor("no-es-fecha," + ID)).toBeNull();
    expect(decodeCursor("," + ID)).toBeNull();
  });
});

describe("limit de página", () => {
  test("20 por defecto y entre 1 y 50", () => {
    expect(parseLimit(undefined)).toBe(20);
    expect(parseLimit("")).toBe(20);
    expect(parseLimit("abc")).toBe(20);
    expect(parseLimit("0")).toBe(1);
    expect(parseLimit("7")).toBe(7);
    expect(parseLimit("500")).toBe(50);
  });
});
