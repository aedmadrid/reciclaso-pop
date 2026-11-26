import test from "node:test";
import assert from "node:assert/strict";

import { VERIFICASO_URL } from "../src/lib/config.ts";
import {
  isAedmUrl,
  isVotasoUrl,
  sessionUrl,
  verificasoPath,
} from "../src/lib/sessionUrl.ts";

const TOKEN = "tok en&con=cosas/raras?y#hash";
const ENCODED = encodeURIComponent(TOKEN);

test("VerificASO: sin token pide login nativo y guarda la ruta pendiente", () => {
  const target = sessionUrl(
    "https://verificaso.aedm.org.es/notas?filtro=1#top",
    null,
  );

  assert.equal(target.needsLogin, true);
  assert.equal(target.url, "https://verificaso.aedm.org.es/notas?filtro=1#top");
  assert.equal(target.pendingPath, "/notas?filtro=1");
});

test("VerificASO: con token entra por /app/enter y escapa token y next", () => {
  const target = sessionUrl(
    "https://verificaso.aedm.org.es/notas?filtro=1#top",
    TOKEN,
  );

  assert.equal(target.needsLogin, false);
  const url = new URL(target.url);
  assert.equal(url.origin + url.pathname, `${VERIFICASO_URL}/app/enter`);
  assert.equal(url.searchParams.get("token"), TOKEN);
  assert.equal(url.searchParams.get("next"), "/notas?filtro=1");
  assert.equal(url.hash, "");
});

test("VerificASO: no vuelve a envolver una URL que ya es /app/enter", () => {
  const raw = `${VERIFICASO_URL}/app/enter?token=abc&next=%2Fnotas`;
  const target = sessionUrl(raw, TOKEN);

  assert.equal(target.needsLogin, false);
  assert.equal(target.url, raw);
});

test("VotaSO: sin token pide login", () => {
  const target = sessionUrl("https://votaso.aedm.org.es/votar", null);

  assert.equal(target.needsLogin, true);
  assert.equal(target.url, "https://votaso.aedm.org.es/votar");
});

test("VotaSO: con token añade app=1 y app_token sin duplicar app=1", () => {
  const target = sessionUrl(
    "https://votaso.aedm.org.es/votar?x=1#top",
    TOKEN,
  );

  assert.equal(target.needsLogin, false);
  const url = new URL(target.url);
  assert.equal(url.origin + url.pathname, "https://votaso.aedm.org.es/votar");
  assert.equal(url.searchParams.get("x"), "1");
  assert.equal(url.searchParams.get("app"), "1");
  assert.equal(url.searchParams.get("app_token"), TOKEN);
  assert.equal(url.hash, "#top");
  assert.equal((target.url.match(/app=1/g) ?? []).length, 1);
});

test("VotaSO: no duplica app_token si ya viene puesto", () => {
  const raw = "https://votaso.aedm.org.es/votar?app=1&app_token=previo";
  const target = sessionUrl(raw, TOKEN);

  assert.equal(target.needsLogin, false);
  assert.equal(target.url, raw);
});

test("resto de AEDM: añade app=1 sin pedir login", () => {
  const target = sessionUrl("https://aedm.org.es/notas?x=1#top", TOKEN);

  assert.equal(target.needsLogin, false);
  assert.equal(target.url, "https://aedm.org.es/notas?x=1&app=1#top");
});

test("dominios ajenos: no se modifican", () => {
  const target = sessionUrl("https://example.com/notas?x=1#top", TOKEN);

  assert.equal(target.needsLogin, false);
  assert.equal(target.url, "https://example.com/notas?x=1#top");
});

test("verificasoPath y los predicados de host", () => {
  assert.equal(
    verificasoPath("https://verificaso.aedm.org.es/notas?x=1#top"),
    "/notas?x=1",
  );
  assert.equal(verificasoPath("https://verificaso.aedm.org.es"), "/");
  assert.equal(verificasoPath("https://votaso.aedm.org.es/"), null);
  assert.equal(isVotasoUrl("https://votaso.aedm.org.es/votar"), true);
  assert.equal(isAedmUrl("https://aedm.org.es/notas"), true);
  assert.equal(isAedmUrl("https://verificaso.aedm.org.es/notas"), true);
  assert.equal(isAedmUrl("https://example.com/notas"), false);
});

test("el token también se escapa en VotaSO", () => {
  const target = sessionUrl("https://votaso.aedm.org.es/", TOKEN);
  assert.ok(target.url.includes(`app_token=${ENCODED}`));
});
