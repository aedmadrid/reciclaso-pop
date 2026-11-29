/**
 * Karma de ReciclASO POP.
 *
 * El karma vive en VerificASO (`reciclaso_karma`, ver `docs/verificaso-karma.sql`).
 * Aquí solo están los tipos y el cálculo del total, que nunca se almacena:
 * `total = 5 + given − received` (puede quedar negativo, es orientativo).
 */
export interface Karma {
  initial: number;
  given: number;
  received: number;
  total: number;
}

export const KARMA_INITIAL = 5;

export function emptyKarma(): Karma {
  return { initial: KARMA_INITIAL, given: 0, received: 0, total: KARMA_INITIAL };
}

export function karmaFromCounts(given: number, received: number): Karma {
  const g = Number.isFinite(given) ? given : 0;
  const r = Number.isFinite(received) ? received : 0;
  return { initial: KARMA_INITIAL, given: g, received: r, total: KARMA_INITIAL + g - r };
}
