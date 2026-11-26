import test from "node:test";
import assert from "node:assert/strict";

import {
  isAedmHttpUrl,
  stripAppParam,
  toAppUrl,
} from "../src/lib/appUrl.ts";

test("toAppUrl añade app=1 a la raíz y a subdominios AEDM", () => {
  assert.equal(toAppUrl("https://aedm.org.es"), "https://aedm.org.es?app=1");
  assert.equal(
    toAppUrl("https://votaso.aedm.org.es"),
    "https://votaso.aedm.org.es?app=1",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas"),
    "https://aedm.org.es/notas?app=1",
  );
});

test("toAppUrl respeta query y hash", () => {
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?filtro=1"),
    "https://aedm.org.es/notas?filtro=1&app=1",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?filtro=1#top"),
    "https://aedm.org.es/notas?filtro=1&app=1#top",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas#top"),
    "https://aedm.org.es/notas?app=1#top",
  );
});

test("toAppUrl no duplica app=1", () => {
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?app=1"),
    "https://aedm.org.es/notas?app=1",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?app=1#top"),
    "https://aedm.org.es/notas?app=1#top",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?x=1&app=1"),
    "https://aedm.org.es/notas?x=1&app=1",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es/notas?app=10"),
    "https://aedm.org.es/notas?app=10&app=1",
  );
});

test("toAppUrl normaliza dominios AEDM sin esquema", () => {
  assert.equal(
    toAppUrl("aedm.org.es/notas"),
    "https://aedm.org.es/notas?app=1",
  );
  assert.equal(
    toAppUrl("  aedm.org.es  "),
    "https://aedm.org.es?app=1",
  );
});

test("toAppUrl no toca dominios ajenos ni esquemas que no son http", () => {
  assert.equal(
    toAppUrl("https://example.com/notas?x=1#top"),
    "https://example.com/notas?x=1#top",
  );
  assert.equal(
    toAppUrl("https://aedm.org.es.evil.com/notas"),
    "https://aedm.org.es.evil.com/notas",
  );
  assert.equal(toAppUrl("mailto:info@aedm.org.es"), "mailto:info@aedm.org.es");
});

test("isAedmHttpUrl distingue la casa de un host parecido", () => {
  assert.equal(isAedmHttpUrl("https://aedm.org.es/"), true);
  assert.equal(isAedmHttpUrl("http://sub.aedm.org.es/x"), true);
  assert.equal(isAedmHttpUrl("https://aedm.org.es.evil.com/"), false);
  assert.equal(isAedmHttpUrl("https://example.com/"), false);
});

test("stripAppParam deja la URL canónica", () => {
  assert.equal(
    stripAppParam("https://aedm.org.es/notas?app=1"),
    "https://aedm.org.es/notas",
  );
  assert.equal(
    stripAppParam("https://aedm.org.es/notas?x=1&app=1#top"),
    "https://aedm.org.es/notas?x=1#top",
  );
});
