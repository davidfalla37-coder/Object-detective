import test from "node:test";
import assert from "node:assert/strict";
import { formatExtractedEvidence, finalizeIdentityPresentation, applyAgreedVisualModelCode, applyDirectModelMarkIdentity, findAgreedVisualModelCode, findOcrConfirmedModelCode, normalizeManufacturerMarkEvidence } from "../supabase/functions/investigate-object-free-preview/identity-ocr.mjs";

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


test("agrees on the drill model from independent visual evidence and keeps the battery code separate", () => {
  const primary = {
    brand: "DeWalt",
    object: "DeWalt cordless drill with rechargeable battery",
    category: "power tool",
    model: "Unknown",
    model_number: "Unknown",
    exact_match_evidence: "Visible label on the drill showing model DCD776 and 18V XR branding; battery pack labeled DCB181, 18V 1.5Ah.",
    identifying_clues: "The drill model code DCD776 is on the drill body; the battery model DCB181 is on the battery pack.",
  };
  const verification = {
    brand: "DEWALT",
    model: "Unknown",
    model_number: "Unknown",
    evidence: "Drill model code DCD776 and battery model DCB181 are visible on separate close-up labels.",
  };
  assert.deepEqual(findAgreedVisualModelCode(primary, verification), { brand: "DeWalt", code: "DCD776" });
  const result = applyAgreedVisualModelCode({
    object: "DeWalt cordless drill with rechargeable battery",
    category: "power tool",
    purpose: "To drill holes and drive screws.",
    brand: "DeWalt",
    model: "Unknown",
    model_number: "Unknown",
    variant: "Unknown",
    confidence: 0.9,
    exact_match_confidence: 0.7,
    exact_match_status: "not_confirmed",
    exact_match_evidence: primary.exact_match_evidence,
    identifying_clues: primary.identifying_clues,
    case_file_summary: "DeWalt cordless drill.",
    explanation: "Exact model not confirmed.",
    warning: "",
    next_photo: "Take a label photo.",
  }, primary, verification);
  assert.equal(result.model_number, "DCD776");
  assert.equal(result.exact_match_status, "exact");
  assert.match(result.object, /DCD776/);
});

test("does not promote conflicting model codes from the two visual checks", () => {
  const primary = {
    brand: "DeWalt",
    exact_match_evidence: "Visible model label on the drill reads DCD776.",
  };
  const verification = {
    brand: "DeWalt",
    evidence: "The drill model label reads DCD780.",
  };
  assert.equal(findAgreedVisualModelCode(primary, verification), null);
});

test("does not promote a battery-only code as the drill model", () => {
  const primary = {
    brand: "DeWalt",
    exact_match_evidence: "The battery pack label shows DCB181.",
  };
  const verification = {
    brand: "DeWalt",
    evidence: "The battery label shows DCB181.",
  };
  assert.equal(findAgreedVisualModelCode(primary, verification), null);
});


test("retains a reported main-item label without inflating exact confidence", () => {
  const primary = {brand:"DeWalt", model_number:"Unknown", exact_match_evidence:"The label on the side of the drill clearly states DEWALT DCD776 TYPE 20."};
  const result = finalizeIdentityPresentation({object:"DeWalt cordless drill",brand:"DeWalt",model_number:"Unknown",exact_match_status:"not_confirmed",exact_match_confidence:0.74,condition:"Used — Visible evidence: used",exact_match_evidence:primary.exact_match_evidence,explanation:"Repeated old explanation"},primary,null);
  assert.equal(result.reported_model_code,"DCD776");
  assert.equal(result.exact_match_status,"not_confirmed");
  assert.equal(result.exact_match_confidence,0.74);
  assert.equal(result.condition,"Used");
  assert.equal(result.explanation,primary.exact_match_evidence);
});
test("does not offer a conflicting reported model", () => {
  const result = finalizeIdentityPresentation({brand:"DeWalt",model_number:"Unknown",exact_match_status:"not_confirmed"},
    {model_number:"DCD780",exact_match_evidence:"The label reads DEWALT DCD776."},null);
  assert.equal(result.reported_model_code,undefined);
});
test("independent model evidence survives a with-battery clause", () => {
  const primary={brand:"DeWalt",exact_match_evidence:"Drill label reads DCD776 with battery model DCB181."};
  const verification={brand:"DEWALT",evidence:"Drill label reads DCD776 with battery model DCB181."};
  assert.deepEqual(findAgreedVisualModelCode(primary,verification),{brand:"DeWalt",code:"DCD776"});
});


test("real phone OCR survives request sanitization and identifies main product", () => {
  const raw = [{photoIndex:0,text:"DEWALT DCD776 TYPE 20\n18V\u0000"},{photoIndex:1,text:"DEWALT DCB181 1.5Ah battery"}];
  const transmitted = formatExtractedEvidence(raw);
  assert.deepEqual(JSON.parse(transmitted),[{photo:1,text:"DEWALT DCD776 TYPE 20\n18V"},{photo:2,text:"DEWALT DCB181 1.5Ah battery"}]);
  const result = findOcrConfirmedModelCode({brand:"DeWalt",model_number:"DCD776",exact_match_evidence:"Drill model DCD776; battery model DCB181."},{brand:"DEWALT"},transmitted);
  assert.deepEqual(result,{brand:"DeWalt",code:"DCD776"});
});
test("phone OCR keeps model codes across watches and earbuds and preserves photo indices", () => {
  const raw = [{photoIndex:2,text:"CASIO GA-2000 5590\nWATER RESIST 20BAR"},{photoIndex:4,text:"SAMSUNG SM-R630 EP-OR630"}];
  assert.deepEqual(JSON.parse(formatExtractedEvidence(raw)),[{photo:3,text:raw[0].text},{photo:5,text:raw[1].text}]);
  assert.deepEqual(findOcrConfirmedModelCode({brand:"Casio",model_number:"GA-2000"},null,formatExtractedEvidence(raw)),{brand:"Casio",code:"GA-2000"});
  assert.deepEqual(findOcrConfirmedModelCode({brand:"Samsung",model_number:"SM-R630"},null,formatExtractedEvidence(raw)),{brand:"Samsung",code:"SM-R630"});
});

test("same-photo evidence returns the maker actually matching the code",()=>{assert.deepEqual(findOcrConfirmedModelCode({brand:"Other",model_number:"DCD776"},{brand:"DeWalt"},formatExtractedEvidence([{photoIndex:0,text:"DEWALT DCD776 TYPE 20"}])),{brand:"DeWalt",code:"DCD776"});});
test("separate accessory alone cannot become the model",()=>{assert.equal(findOcrConfirmedModelCode({brand:"DeWalt",model_number:"DCB181",exact_match_evidence:"Battery model DCB181."},null,formatExtractedEvidence([{photoIndex:0,text:"DEWALT DCB181"}])),null);});
