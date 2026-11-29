import type { Karma } from "./types.ts";

/**
 * Las tres líneas del bloque de karma del SPEC:
 *   «N karma por regalar material»
 *   «−M karma por recibir material»
 *   «total: K karma»
 *
 * El total siempre es `initial + given - received`. La primera línea suma el
 * karma inicial (el regalo de bienvenida) y lo ganado regalando, de forma que
 * N − M = K y las tres líneas cuadran.
 */
export function karmaLines(karma: Karma): [string, string, string] {
  const granted = karma.initial + karma.given;

  return [
    `${granted} karma por regalar material`,
    `−${karma.received} karma por recibir material`,
    `total: ${karma.total} karma`,
  ];
}
