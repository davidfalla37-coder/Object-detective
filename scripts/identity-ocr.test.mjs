import test from "node:test";
import assert from "node:assert/strict";
import { applyDirectModelMarkIdentity, findOcrConfirmedModelCode, normalizeManufacturerMarkEvidence } from "../supabase/functions/investigate-object-free-preview/identity-ocr.mjs";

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

test("confirms a compact alphanumeric appliance model code from the same maker-marked photo", () => {
  const evidence = JSON.stringify([{ photo: 0, text: "WHIRLPOOL WFW5605MW WASHER" }]);
  assert.deepEqual(findOcrConfirmedModelCode(
    { brand: "Whirlpool", model: "WFW5605MW", model_number: "WFW5605MW" },
    { brand: "Whirlpool" },
    evidence,
  ), { brand: "Whirlpool", code: "WFW5605MW" });
});

test("does not promote a compact model code when its maker is only on another photo", () => {
  const evidence = JSON.stringify([
    { photo: 0, text: "WHIRLPOOL" },
    { photo: 1, text: "WFW5605MW" },
  ]);
  assert.equal(findOcrConfirmedModelCode(
    { brand: "Whirlpool", model: "WFW5605MW", model_number: "WFW5605MW" },
    null,
    evidence,
  ), null);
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


test("applies a printed code to a Casio watch when the marketed name is unresolved", () => {
  const mark = normalizeManufacturerMarkEvidence({
    readable: true, brand: "Casio", model_readable: false, model: "Unknown",
    model_number: "GA-2000", evidence: "CASIO and GA-2000 are on the case back.",
  });
  const result = applyDirectModelMarkIdentity({
    object: "Casio watch", category: "watch", purpose: "timekeeping",
    brand: "Casio", model: "Unknown", model_number: "Unknown", variant: "Unknown",
    confidence: 0.8, exact_match_confidence: 0.35, exact_match_status: "not_confirmed",
    exact_match_evidence: "Model uncertain.", identifying_clues: "Unknown",
    case_file_summary: "Casio watch.", explanation: "Exact model not confirmed.",
    warning: "", next_photo: "Take a close-up.",
  }, mark);
  assert.equal(result.object, "Casio GA-2000 watch");
  assert.equal(result.model, "GA-2000");
  assert.equal(result.exact_match_status, "exact");
});

test("preserves the item type for a model-coded power tool", () => {
  const mark = normalizeManufacturerMarkEvidence({
    readable: true, brand: "Bosch", model_readable: false, model: "Unknown",
    model_number: "GSB 18V-55", evidence: "BOSCH and GSB 18V-55 are printed on the drill.",
  });
  const result = applyDirectModelMarkIdentity({
    object: "cordless drill", category: "power tools", purpose: "drilling",
    brand: "Unknown", model: "Unknown", model_number: "Unknown", variant: "Unknown",
    confidence: 0.8, exact_match_confidence: 0.4, exact_match_status: "not_confirmed",
    exact_match_evidence: "Model uncertain.", identifying_clues: "Unknown",
    case_file_summary: "cordless drill.", explanation: "Exact model not confirmed.",
    warning: "", next_photo: "Take a close-up.",
  }, mark);
  assert.equal(result.object, "Bosch GSB 18V-55 cordless drill");
  assert.equal(result.model_number, "GSB 18V-55");
  assert.equal(result.exact_match_status, "exact");
});

test("preserves the item type for a model-coded home appliance", () => {
  const mark = normalizeManufacturerMarkEvidence({
    readable: true, brand: "Whirlpool", model_readable: false, model: "Unknown",
    model_number: "WFW5605MW", evidence: "Whirlpool WFW5605MW on the washer label.",
  });
  const result = applyDirectModelMarkIdentity({
    object: "front-load washing machine", category: "home appliances", purpose: "washing clothes",
    brand: "Unknown", model: "Unknown", model_number: "Unknown", variant: "Unknown",
    confidence: 0.8, exact_match_confidence: 0.4, exact_match_status: "not_confirmed",
    exact_match_evidence: "Model uncertain.", identifying_clues: "Unknown",
    case_file_summary: "washing machine.", explanation: "Exact model not confirmed.",
    warning: "", next_photo: "Take a close-up.",
  }, mark);
  assert.equal(result.object, "Whirlpool WFW5605MW front-load washing machine");
});

test("maps the readable Samsung earbuds model code while retaining the set type", () => {
  const mark = normalizeManufacturerMarkEvidence({
    readable: true, brand: "Samsung", model_readable: false, model: "Unknown",
    model_number: "SM-R630", evidence: "Samsung model code SM-R630; EP-OR630 is the cradle code.",
  });
  const result = applyDirectModelMarkIdentity({
    object: "Samsung wireless earbuds with charging case", category: "wireless earbuds",
    purpose: "audio listening", brand: "Unknown", model: "Unknown", model_number: "Unknown",
    variant: "Unknown", confidence: 0.8, exact_match_confidence: 0.4,
    exact_match_status: "not_confirmed", exact_match_evidence: "Model uncertain.",
    identifying_clues: "Unknown", case_file_summary: "earbuds.",
    explanation: "Exact model not confirmed.", warning: "", next_photo: "Take a close-up.",
  }, mark);
  assert.equal(result.object, "Samsung Galaxy Buds3 Pro wireless earbuds with charging case");
});


test("confirms the drill model while excluding the attached battery model code", () => {
  const primary = {
    brand: "DeWalt",
    model: "DCD776",
    model_number: "DCD776",
    exact_match_evidence: "Drill label reads DEWALT DCD776 TYPE 20; battery label reads DEWALT DCB181 18V 1.5Ah battery.",
    identifying_clues: "The DCD776 code is on the drill body and DCB181 is on the battery pack.",
  };
  const evidence = JSON.stringify([
    { photo: 0, text: "DEWALT DCD776 TYPE 20 18V" },
    { photo: 1, text: "DEWALT DCB181 18V 1.5Ah Li-ion battery" },
  ]);
  assert.deepEqual(findOcrConfirmedModelCode(primary, { brand: "DeWalt" }, evidence), {
    brand: "DeWalt",
    code: "DCD776",
  });
});
