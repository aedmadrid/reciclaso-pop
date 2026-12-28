import type { Karma } from "./types.ts";

/**
 * Las tres líneas del bloque de karma del SPEC:
 *   «N karma por entregar reciclaje»
 *   «−M karma por recibir reciclaje»
 *   «total: K karma»
 *
 * El total siempre es `initial + given - received`. La primera línea suma el
 * karma inicial (el de bienvenida) y lo ganado entregando materiales, de forma que
 * N − M = K y las tres líneas cuadran.
 */
export function karmaLines(karma: Karma): [string, string, string] {
  const granted = karma.initial + karma.given;

  return [
    `${granted} karma por entregar reciclaje`,
    `−${karma.received} karma por recibir reciclaje`,
    `total: ${karma.total} karma`,
  ];
}
