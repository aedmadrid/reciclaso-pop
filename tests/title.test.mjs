import test from "node:test";
import assert from "node:assert/strict";

import {
  TITLE_PHONE_MAX_WIDTH,
  titleWeight,
  titleWeightForWidth,
  typography,
} from "../src/theme/tokens.ts";

test("TitleFont es 300 en teléfono y 200 a partir de 600px", () => {
  assert.equal(TITLE_PHONE_MAX_WIDTH, 600);
  assert.equal(titleWeight.phone, "300");
  assert.equal(titleWeight.large, "200");
  assert.equal(titleWeightForWidth(320), "300");
  assert.equal(titleWeightForWidth(599), "300");
  assert.equal(titleWeightForWidth(600), "200");
  assert.equal(titleWeightForWidth(1024), "200");
});

test("el token de tipografía expone las dos variantes del display", () => {
  assert.equal(typography.display.fontFamily, "TitleFont");
  assert.equal(typography.display.fontWeight, "300");
  assert.equal(typography.display.fontSize, 40);
  assert.equal(typography.display.lineHeight, 46);

  assert.equal(typography.displayLarge.fontFamily, "TitleFont");
  assert.equal(typography.displayLarge.fontWeight, "200");
  assert.equal(typography.displayLarge.fontSize, 40);
  assert.equal(typography.displayLarge.lineHeight, 46);
});

test("h2 también cambia de peso y MainFont no se toca", () => {
  assert.equal(typography.h2.fontWeight, "300");
  assert.equal(typography.h2Large.fontWeight, "200");
  assert.equal(typography.body.fontFamily, "MainFont");
  assert.equal(typography.body.fontWeight, "400");
});
