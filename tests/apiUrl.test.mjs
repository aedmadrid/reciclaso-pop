import test from "node:test";
import assert from "node:assert/strict";

import {
  feedPath,
  joinApi,
  mediaUrl,
  personPath,
  resolveApiBase,
} from "../src/lib/apiUrl.ts";

test("en web la API vive en el mismo origen", () => {
  assert.equal(resolveApiBase(true, "https://otro.example/api"), "/api");
});

test("en nativo se usa EXPO_PUBLIC_API_URL sin barra final", () => {
  assert.equal(resolveApiBase(false, "https://api.example/api/"), "https://api.example/api");
  assert.equal(resolveApiBase(false, ""), "/api");
});

test("joinApi une base y ruta sin duplicar barras", () => {
  assert.equal(joinApi("/api", "/feed"), "/api/feed");
  assert.equal(joinApi("/api/", "feed"), "/api/feed");
});

test("las fotos salen de /media y respetan el origen de la API", () => {
  assert.equal(mediaUrl("/api", "abc"), "/media/abc");
  assert.equal(
    mediaUrl("https://api.example/api", "abc"),
    "https://api.example/media/abc",
  );
});

test("el cursor del feed se escapa", () => {
  assert.equal(feedPath(null, 20), "/feed?limit=20");
  assert.equal(
    feedPath("2026-01-01T00:00:00.000Z,id", 10),
    "/feed?limit=10&cursor=2026-01-01T00%3A00%3A00.000Z%2Cid",
  );
});

test("el usuario del perfil público se escapa", () => {
  assert.equal(personPath("ana"), "/people/ana");
  assert.equal(personPath("a/b"), "/people/a%2Fb");
});
