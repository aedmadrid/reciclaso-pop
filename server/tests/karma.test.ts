import { describe, expect, test } from "bun:test";
import { emptyKarma, karmaFromCounts } from "../src/karma";

describe("karma (vive en VerificASO, aquí solo el cálculo)", () => {
  test("un usuario nuevo arranca con 5 de karma", () => {
    expect(emptyKarma()).toEqual({
      initial: 5,
      given: 0,
      received: 0,
      total: 5,
    });
  });

  test("regalar suma +1 y recibir resta -1", () => {
    expect(karmaFromCounts(1, 0)).toEqual({
      initial: 5,
      given: 1,
      received: 0,
      total: 6,
    });
    expect(karmaFromCounts(0, 1)).toEqual({
      initial: 5,
      given: 0,
      received: 1,
      total: 4,
    });
  });

  test("el total se calcula y puede quedar negativo", () => {
    expect(karmaFromCounts(0, 7)).toEqual({
      initial: 5,
      given: 0,
      received: 7,
      total: -2,
    });
    expect(karmaFromCounts(2, 9).total).toBe(-2);
  });

  test("nunca se almacena un total: solo initial/given/received/total calculados", () => {
    const karma = karmaFromCounts(3, 1);
    expect(karma.total).toBe(7);
    expect(Object.keys(karma).sort()).toEqual([
      "given",
      "initial",
      "received",
      "total",
    ]);
  });
});
