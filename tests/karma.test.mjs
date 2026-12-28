import test from "node:test";
import assert from "node:assert/strict";

import { karmaLines } from "../src/lib/karma.ts";

test("las cuatro líneas del karma cuadran: I + N − M = K", () => {
  const lines = karmaLines({ initial: 5, given: 2, received: 3, total: 4 });

  assert.deepEqual(lines, [
    "5 karma inicial",
    "+2 karma por entregar reciclaje",
    "−3 karma por recibir reciclaje",
    "total: 4 karma",
  ]);
});

test("el karma inicial se muestra separado de lo ganado entregando", () => {
  const lines = karmaLines({ initial: 5, given: 0, received: 0, total: 5 });

  assert.equal(lines[0], "5 karma inicial");
  assert.equal(lines[1], "+0 karma por entregar reciclaje");
  assert.equal(lines[2], "−0 karma por recibir reciclaje");
  assert.equal(lines[3], "total: 5 karma");
});

test("el total puede quedar negativo", () => {
  const lines = karmaLines({ initial: 5, given: 0, received: 8, total: -3 });

  assert.equal(lines[0], "5 karma inicial");
  assert.equal(lines[1], "+0 karma por entregar reciclaje");
  assert.equal(lines[2], "−8 karma por recibir reciclaje");
  assert.equal(lines[3], "total: -3 karma");
});
