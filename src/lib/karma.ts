import type { Karma } from "./types.ts";

/**
 * Desglose del bloque de karma:
 *   «I karma inicial»
 *   «+N karma por entregar reciclaje»
 *   «−M karma por recibir reciclaje»
 *   «total: K karma»
 */
export function karmaLines(karma: Karma): [string, string, string, string] {
  return [
    `${karma.initial} karma inicial`,
    `+${karma.given} karma por entregar reciclaje`,
    `−${karma.received} karma por recibir reciclaje`,
    `total: ${karma.total} karma`,
  ];
}
