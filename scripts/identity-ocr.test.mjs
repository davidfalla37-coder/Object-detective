import test from "node:test";
import assert from "node:assert/strict";
import { findOcrConfirmedModelCode, normalizeManufacturerMarkEvidence } from "../supabase/functions/investigate-object-free-preview/identity-ocr.mjs";

const primary = { brand: "Casio", model: "Unknown", model_number: "5590", exact_match_evidence: "CASIO GA-2000 5590" };

test("joins full-frame and crop OCR segments from the same original photo", () => {
  const evidence = JSON.stringify([
    { photo: 3, text: "CASIO WATER RESIST 20BAR" },
    { photo: 3, text: "GA-2000 5590 Carbon Core Guard" },
  ]);
  assert.deepEqual(findOcrConfirmedModelCode(primary, { brand: "G-Shock" }, evidence), { brand: "Casio", code: "GA-2000" });
});

test("does not combine maker and model code from different photos", () => {
  const evidence = JSON.stringify([
    { photo: 1, text: "CASIO" },
    { photo: 2, text: "GA-2000" },
  ]);
  assert.equal(findOcrConfirmedModelCode(primary, null, evidence), null);
});

test("uses the maker actually printed in the OCR row when visual checks conflict", () => {
  const evidence = JSON.stringify([
    { photo: 0, text: "CASIO GA-2000 5590" },
    { photo: 1, text: "G-SHOCK" },
  ]);
  assert.deepEqual(findOcrConfirmedModelCode(primary, { brand: "Seiko" }, evidence), { brand: "Casio", code: "GA-2000" });
});

test("does not promote a module number by itself to product model", () => {
  const evidence = JSON.stringify([{ photo: 0, text: "CASIO 5590 WATER RESIST 20BAR" }]);
  assert.equal(findOcrConfirmedModelCode(primary, null, evidence), null);
});

test("rejects multiple incompatible product codes on maker-marked evidence", () => {
  const evidence = JSON.stringify([
    { photo: 0, text: "CASIO GA-2000 GA-2100" },
  ]);
  assert.equal(findOcrConfirmedModelCode(primary, null, evidence), null);
});


test("preserves a verified printed model code when the marketed model name is unresolved", () => {
  assert.deepEqual(normalizeManufacturerMarkEvidence({
    readable: true,
    brand: "Casio",
    model_readable: false,
    model: "Unknown",
    model_number: "GA-2000",
    evidence: "CASIO and GA-2000 are printed on the case back.",
  }), {
    readable: true,
    brand: "Casio",
    model_readable: false,
    model: "Unknown",
    model_number: "GA-2000",
    evidence: "CASIO and GA-2000 are printed on the case back.",
  });
});

test("does not accept a model code without a readable maker or model-name check", () => {
  assert.equal(normalizeManufacturerMarkEvidence({
    readable: false,
    brand: "Unknown",
    model_readable: false,
    model: "Unknown",
    model_number: "GA-2000",
    evidence: "A code may be present.",
  }), null);
});
