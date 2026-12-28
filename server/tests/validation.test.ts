import { describe, expect, test } from "bun:test";
import {
  normalizeUsername,
  parseReceiver,
  textLength,
  validateItemFields,
} from "../src/validation";

const validTitle = "Mesa de madera";
const validDescription = "Una mesa que me sobra y está en buen estado.";

describe("validación de items", () => {
  test("acepta título, descripción y entre 1 y 4 fotos", () => {
    const result = validateItemFields({
      title: `  ${validTitle}  `,
      description: `  ${validDescription}  `,
      photoCount: 2,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.title).toBe(validTitle);
      expect(result.value.description).toBe(validDescription);
    }
  });

  test("rechaza títulos de menos de 3 o más de 80 caracteres", () => {
    const short = validateItemFields({
      title: "ab",
      description: validDescription,
      photoCount: 1,
    });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error.code).toBe("titulo_invalido");

    const long = validateItemFields({
      title: "x".repeat(81),
      description: validDescription,
      photoCount: 1,
    });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.error.code).toBe("titulo_invalido");
  });

  test("rechaza descripciones fuera de 3–600 caracteres", () => {
    const short = validateItemFields({
      title: validTitle,
      description: "no",
      photoCount: 1,
    });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error.code).toBe("descripcion_invalida");

    const long = validateItemFields({
      title: validTitle,
      description: "x".repeat(601),
      photoCount: 1,
    });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.error.code).toBe("descripcion_invalida");
  });

  test("rechaza 0 fotos", () => {
    const result = validateItemFields({
      title: validTitle,
      description: validDescription,
      photoCount: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("fotos_invalidas");
  });

  test("acepta 4 fotos y rechaza 5", () => {
    const four = validateItemFields({
      title: validTitle,
      description: validDescription,
      photoCount: 4,
    });
    expect(four.ok).toBe(true);

    const five = validateItemFields({
      title: validTitle,
      description: validDescription,
      photoCount: 5,
    });
    expect(five.ok).toBe(false);
    if (!five.ok) expect(five.error.code).toBe("fotos_invalidas");
  });

  test("calcula longitudes por puntos de código, como Postgres", () => {
    expect(textLength("mesa")).toBe(4);
    expect(textLength("🪵🪵")).toBe(2);
  });
});

describe("receptor del regalo", () => {
  test("acepta @usuario y lo normaliza sin @", () => {
    expect(parseReceiver("@LucAS")).toEqual({
      kind: "username",
      value: "LucAS",
    });
    expect(normalizeUsername("  @ana  ")).toBe("ana");
  });

  test("acepta un sub", () => {
    expect(parseReceiver("persona-123")).toEqual({
      kind: "sub",
      value: "persona-123",
    });
  });

  test("rechaza vacío o tipos que no son texto", () => {
    expect(parseReceiver("")).toBeNull();
    expect(parseReceiver("   ")).toBeNull();
    expect(parseReceiver("@")).toBeNull();
    expect(parseReceiver(null)).toBeNull();
    expect(parseReceiver(42)).toBeNull();
  });
});
