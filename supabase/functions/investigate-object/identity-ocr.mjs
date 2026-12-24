/**
 * Confirms a printed product model from OCR while preserving the relationship
 * between OCR segments and the original photo. Full-frame and crop OCR may be
 * separate segments, but they are still evidence from the same photo.
 */

export function normalizeManufacturerMarkEvidence(parsed) {
  const known = value => typeof value === "string" && value.trim() !== "" &&
    !/^unknown(?:\s*\(gbp\))?$/i.test(value.trim());
  const readable = parsed?.readable === true && known(parsed?.brand);
  const brand = readable ? String(parsed.brand).trim() : "Unknown";
  const modelReadable = parsed?.model_readable === true && known(parsed?.model);
  const model = modelReadable ? String(parsed.model).trim() : "Unknown";
  // The model-name flag and the printed product-code field are separate
  // evidence. Preserve a clear product code when the marketed name is unknown.
  const modelNumber = readable && known(parsed?.model_number)
    ? String(parsed.model_number).trim()
    : "Unknown";
  const evidence = typeof parsed?.evidence === "string" ? parsed.evidence.trim() : "";
  return readable || modelReadable
    ? { readable, brand, model_readable: modelReadable, model, model_number: modelNumber, evidence }
    : null;
}


function removePhrase(text, phrase) {
  const source = String(text ?? "");
  const needle = String(phrase ?? "").trim();
  if (!needle) return source;
  const lowerSource = source.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  let result = "";
  let cursor = 0;
  let match = lowerSource.indexOf(lowerNeedle, cursor);
  while (match >= 0) {
    result += source.slice(cursor, match);
    cursor = match + needle.length;
    match = lowerSource.indexOf(lowerNeedle, cursor);
  }
  return result + source.slice(cursor);
}

export function applyDirectModelMarkIdentity(result, evidence) {
  const known = value => typeof value === "string" && value.trim() !== "" &&
    !/^unknown(?:\s*\(gbp\))?$/i.test(value.trim());
  if (!evidence?.readable || !known(evidence.brand)) return result;
  const markedModel = evidence.model_readable && known(evidence.model) ? evidence.model.trim() : "Unknown";
  const markedCode = known(evidence.model_number) ? evidence.model_number.trim() : "Unknown";
  if (!known(markedModel) && !known(markedCode)) return result;

  const brand = evidence.brand.trim();
  const normalizedBrand = brand.toLowerCase().replace(/[^a-z0-9]+/g, "");
  let model = known(markedModel) ? markedModel : markedCode;
  const code = known(markedCode) ? markedCode : model;
  const context = [result.object, result.category, result.purpose].filter(known).join(" ").toLowerCase();
  const isEarbuds = /\b(?:wireless\s+)?earbuds?\b/.test(context);

  // Resolve a manufacturer code to its marketed name when the mapping is known.
  if (normalizedBrand === "samsung" && isEarbuds &&
      /\bSM\s*[-‐‑‒–—−]?\s*R\s*[-‐‑‒–—−]?\s*630\b/i.test(code)) {
    model = "Galaxy Buds3 Pro";
  }

  const identityTerms = [
    brand, result.brand, result.model, result.model_number, result.variant,
    markedModel, markedCode,
  ].filter(known).sort((a, b) => b.length - a.length);
  let suffix = String(result.object ?? "");
  for (const term of identityTerms) suffix = removePhrase(suffix, term);
  suffix = suffix
    .replace(/\b(?:unknown|not confirmed|exact model|likely object)\b/gi, " ")
    .replace(/[|,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!suffix || /^(?:item|object|product|device)$/i.test(suffix)) {
    suffix = known(result.category) ? result.category.trim() : "";
  }
  if (!suffix && /\bwatch\b/.test(context)) suffix = "watch";
  if (!suffix && isEarbuds) suffix = "wireless earbuds with charging case";

  const object = [brand, model, suffix].filter(known).join(" ").replace(/\s+/g, " ").trim();
  const output = {
    ...result,
    object,
    brand,
    manufacturer: brand,
    model,
    model_number: code,
    exact_match_status: "exact",
    exact_match_confidence: Math.max(Number(result.exact_match_confidence) || 0, 0.9),
    confidence: Math.max(Number(result.confidence) || 0, 0.85),
    exact_match_evidence: String(evidence.evidence ?? "").trim() ||
      `The independent marking check reads ${brand} and product model ${code} on the photographed item.`,
    case_file_summary: `${object}; the independent marking check reads ${brand} and product model ${code} on the item.`,
    identifying_clues: [result.identifying_clues, evidence.evidence]
      .filter(known).join(" ").trim(),
    next_photo: "The maker and printed model are identified from the item marking.",
  };
  output.explanation = [
    String(result.explanation ?? "").replace(/(?:the exact model is|exact model(?: is)? not confirmed)[^.]*\./gi, "").trim(),
    output.exact_match_evidence,
  ].filter(Boolean).join(" ");
  output.warning = String(result.warning ?? "")
    .replace(/The identification checks disagreed about the manufacturer\.[^.!?]*(?:[.!?]|$)/i, "")
    .replace(/Exact-model and compatibility claims are withheld[^.!?]*(?:[.!?]|$)/i, "")
    .trim();
  return output;
}

export function findOcrConfirmedModelCode(primary, verification, ocrEvidence) {
  let entries;
  try {
    entries = JSON.parse(ocrEvidence);
  } catch {
    return null;
  }
  if (!Array.isArray(entries)) return null;

  const rows = entries.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object" || typeof entry.text !== "string") return [];
    const photo = Number.isInteger(entry.photo) ? `photo:${entry.photo}`
      : Number.isInteger(entry.photoIndex) ? `photo:${entry.photoIndex}`
      : `segment:${index}`;
    return [{ photo, text: entry.text }];
  });
  if (!rows.length) return null;

  const normalizeManufacturer = value => {
    const normalized = String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
    return normalized.includes("gshock") || normalized.includes("babyg") ? "casio" : normalized;
  };
  const known = value => typeof value === "string" && value.trim() !== "" &&
    !/^unknown(?:\s*\(gbp\))?$/i.test(value.trim());
  const brandClaims = [primary?.brand, verification?.brand].filter(known);
  const normalizedBrands = [...new Set(brandClaims.map(normalizeManufacturer))];
  const modelCodePattern = /\b(?:[A-Z]{1,8}\s*[-/]\s*[A-Z0-9]{0,10}\d[A-Z0-9]*(?:\s*[-/]\s*[A-Z0-9]{1,10})?|(?=[A-Z0-9]{4,16}\b)(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z]{1,8}\d[A-Z0-9]*)\b/gi;
  const normalizeId = value => String(value).normalize("NFKC")
    .replace(/[‐‑‒–—−]/g, "-").toLowerCase().replace(/[^a-z0-9]/g, "");
  const extractCodes = value => [...String(value ?? "").matchAll(modelCodePattern)]
    .map(match => match[0].replace(/\s+/g, "").replace(/[—–]/g, "-"))
    .filter(code => !/^(?:TYPE|MODEL|SERIAL|LOT|REV|VOLT|WATT|MAH|AH)\d/i.test(code));
  const groups = new Map();
  for (const row of rows) {
    groups.set(row.photo, (groups.get(row.photo) ?? "") + " " + row.text);
  }
  const hasMakerAndCodeOnSamePhoto = code => {
    const codeId = normalizeId(code);
    return [...groups.values()].some(text => {
      const normalizedPhoto = normalizeId(text);
      const printedMaker = normalizedBrands.some(brand => brand && normalizedPhoto.includes(brand));
      return printedMaker && normalizedPhoto.includes(codeId);
    });
  };

  // A code explicitly assigned to the main object's label/model takes priority.
  // Accessory codes (for example, a drill battery's DCB181) remain attached to
  // that component and must not cancel the drill's DCD776 identity.
  const primaryFields = [primary?.model_number, primary?.model].filter(known);
  const primaryFieldCodes = [...new Set(primaryFields.flatMap(extractCodes))];
  const evidenceTexts = [
    primary?.exact_match_evidence,
    primary?.identifying_clues,
    primary?.case_file_summary,
  ].filter(known);
  const mainObjectPattern = /\b(?:main (?:product|item)|product label|drill|driver|saw|hammer|grinder|sander|tool|watch|camera|phone|laptop|tablet|remote|vehicle|car|motorcycle|radio|headphones?|earbuds?|machine|appliance|device)\b/i;
  const accessoryPattern = /\b(?:battery(?:\s+pack)?|charger|charging case|case|accessory|replacement part|spare part)\b/i;
  const componentClauseSplit = /[.!?;\n]+|,\s*(?:and\s+)?(?=(?:the\s+)?(?:battery|charger|charging case|case|accessory|replacement|spare part)\b)|\s+and\s+(?=(?:the\s+)?(?:battery|charger|charging case|case|accessory|replacement|spare part)\b)/i;
  const mainObjectCodes = [];
  const accessoryOnlyCodes = [];
  for (const text of evidenceTexts) {
    for (const sentence of text.split(componentClauseSplit)) {
      const codes = extractCodes(sentence);
      if (!codes.length) continue;
      if (mainObjectPattern.test(sentence) && !accessoryPattern.test(sentence)) {
        mainObjectCodes.push(...codes);
      } else if (accessoryPattern.test(sentence)) {
        accessoryOnlyCodes.push(...codes);
      }
    }
  }
  const accessoryIds = new Set(accessoryOnlyCodes.map(normalizeId));
  const mainCandidates = [...new Set([
    ...primaryFieldCodes.filter(code => !accessoryIds.has(normalizeId(code))),
    ...mainObjectCodes,
  ])];
  if (mainCandidates.length) {
    const confirmedMain = [...new Map(mainCandidates
      .filter(hasMakerAndCodeOnSamePhoto)
      .map(code => [normalizeId(code), code])).values()];
    if (confirmedMain.length === 1) {
      const code = confirmedMain[0];
      return {
        brand: brandClaims.find(claim => [...groups.values()].some(text => normalizeId(text).includes(normalizeManufacturer(claim)) && normalizeId(text).includes(normalizeId(code)))) ?? normalizedBrands[0],
        code,
      };
    }
    // Do not fall back to an accessory's code if a main-item code was cited
    // but could not be read or if multiple main-item codes remain ambiguous.
    return null;
  }

  // Fallback for items whose primary response did not identify a model code:
  // accept only one unique maker-and-code pair across the photos.
  const candidateText = [
    primary?.exact_match_evidence, primary?.identifying_clues,
    verification?.evidence, ...rows.map(row => row.text),
  ].filter(known).join(" ");
  const candidates = [...new Set(extractCodes(candidateText))].filter(code => !accessoryIds.has(normalizeId(code)));
  const matches = [];
  for (const [photo, text] of groups) {
    const normalizedPhoto = normalizeId(text);
    const printedMaker = normalizedBrands.find(brand => brand && normalizedPhoto.includes(brand));
    if (!printedMaker) continue;
    const codes = candidates.filter(code => normalizedPhoto.includes(normalizeId(code)));
    if (codes.length) matches.push({ photo, brand: printedMaker, codes });
  }
  const distinctBrands = [...new Set(matches.map(match => match.brand))];
  const distinctCodes = [...new Set(matches.flatMap(match => match.codes.map(normalizeId)))];
  if (distinctBrands.length !== 1 || distinctCodes.length !== 1) return null;
  const code = matches.flatMap(match => match.codes)
    .sort((a, b) => normalizeId(b).length - normalizeId(a).length)[0];
  return {
    brand: distinctBrands[0] === "casio" ? "Casio"
      : brandClaims.find(claim => normalizeManufacturer(claim) === distinctBrands[0]) ?? distinctBrands[0],
    code,
  };
}


export function findAgreedVisualModelCode(primary, verification) {
  const known = value => typeof value === "string" && value.trim() !== "" &&
    !/^unknown(?:\s*\([^)]*\))?$/i.test(value.trim());
  const normalizeId = value => String(value ?? "").normalize("NFKC")
    .replace(/[‐‑‒–—−]/g, "-").toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalizeBrand = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  const primaryBrand = known(primary?.brand) ? primary.brand.trim() : "";
  const verificationBrand = known(verification?.brand) ? verification.brand.trim() : "";
  if (!primaryBrand || !verificationBrand || normalizeBrand(primaryBrand) !== normalizeBrand(verificationBrand)) {
    return null;
  }

  const codePattern = /\b(?:[A-Z]{1,8}\s*[-/]\s*[A-Z0-9]{0,10}\d[A-Z0-9]*(?:\s*[-/]\s*[A-Z0-9]{1,10})?|(?=[A-Z0-9]{4,16}\b)(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z]{1,8}\d[A-Z0-9]*)\b/gi;
  const mainObjectPattern = /\b(?:drill|driver|saw|hammer|grinder|sander|tool|watch|camera|phone|laptop|tablet|remote|vehicle|car|motorcycle|radio|headphones?|earbuds?|machine|appliance|device|main (?:product|item))\b/i;
  const accessoryPattern = /\b(?:battery(?:\s+pack)?|charger|charging case|case|accessory|replacement part|spare part)\b/i;
  const splitComponents = /[.!?;\n]+|(?:,\s*|\s+(?:and|with|while)\s+)(?:and\s+)?(?=(?:the\s+)?(?:battery|charger|charging case|case|accessory|replacement|spare part)\b)/i;
  const extractMainCodes = texts => {
    const codes = new Map();
    for (const text of texts) {
      for (const clause of String(text ?? "").split(splitComponents)) {
        if ((!mainObjectPattern.test(clause) && !/\b(?:main|product|manufacturer|body|identification|rating)\s+(?:label|plate|marking)\b/i.test(clause)) || accessoryPattern.test(clause)) continue;
        for (const match of clause.matchAll(codePattern)) {
          const code = match[0].replace(/\s+/g, "").replace(/[—–]/g, "-").toUpperCase();
          if (/^(?:TYPE|MODEL|SERIAL|LOT|REV|VOLT|WATT|MAH|AH)\d/i.test(code)) continue;
          codes.set(normalizeId(code), code);
        }
      }
    }
    return codes;
  };

  const primaryCodes = extractMainCodes([
    primary?.exact_match_evidence, primary?.identifying_clues, primary?.case_file_summary,
  ].filter(known));
  const verificationCodes = extractMainCodes([
    verification?.evidence,
  ].filter(known));
  if (primaryCodes.size !== 1 || verificationCodes.size !== 1) return null;
  const [[primaryId, primaryCode]] = primaryCodes;
  const [[verificationId]] = verificationCodes;
  if (primaryId !== verificationId) return null;
  return { brand: primaryBrand, code: primaryCode };
}

export function applyAgreedVisualModelCode(result, primary, verification, manufacturerEvidence = null) {
  const agreed = findAgreedVisualModelCode(primary, verification);
  if (!agreed) return result;
  const known = value => typeof value === "string" && value.trim() !== "" &&
    !/^unknown(?:\s*\([^)]*\))?$/i.test(value.trim());
  const normalize = value => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (manufacturerEvidence?.readable) {
    if (known(manufacturerEvidence.brand) && normalize(manufacturerEvidence.brand) !== normalize(agreed.brand)) return result;
    if (known(manufacturerEvidence.model_number) && normalize(manufacturerEvidence.model_number) !== normalize(agreed.code)) return result;
    if (manufacturerEvidence.model_readable && known(manufacturerEvidence.model) &&
        normalize(manufacturerEvidence.model) !== normalize(agreed.code)) return result;
  }
  const mark = {
    ...(manufacturerEvidence ?? {}),
    readable: true,
    brand: agreed.brand,
    model_readable: false,
    model: "Unknown",
    model_number: agreed.code,
    evidence: [
      manufacturerEvidence?.evidence,
      "Independent visual checks agree on main-item model code " + agreed.code +
        "; attached-component codes are kept separate.",
    ].filter(value => typeof value === "string" && value.trim()).join(" "),
  };
  return applyDirectModelMarkIdentity(result, mark);
}

// Present evidence without promoting a single unverified visual reading to an exact match.
export function finalizeIdentityPresentation(result, primary, verification) {
  const known = v => typeof v === "string" && v.trim() && !/^unknown(?:\s*\([^)]*\))?$/i.test(v.trim());
  const norm = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const output = {...result};
  const labelCode = /\b(?:label|plate|marking|sticker)\b[^.!?;]{0,55}?\b(?:reads?|states?|shows?|says?|printed|marked|lists?)\b\s*[:'’"“]?\s*([A-Z][A-Z0-9 .&-]{1,30}?)\s+([A-Z]{1,8}[- ]?\d[A-Z0-9-]{1,15})\b/gi;
  if (output.exact_match_status !== "exact") {
    const candidates = new Map();
    for (const source of [primary?.exact_match_evidence, primary?.identifying_clues, primary?.case_file_summary, verification?.evidence]) {
      for (const m of String(source ?? "").matchAll(labelCode)) {
        const maker = norm(m[1]), code = m[2].toUpperCase();
        if (!known(output.brand) || maker !== norm(output.brand)) continue;
        const preceding = String(source).slice(Math.max(0,m.index-45),m.index);
        if (/\b(?:battery|charger|charging case|accessory|serial)\s*$/i.test(preceding)) continue;
        candidates.set(norm(code),code);
      }
    }
    if (candidates.size === 1) {
      const [id,code] = [...candidates][0];
      const structured = [primary?.model_number, verification?.model_number, output.model_number].filter(known);
      if (structured.every(v => norm(v) === id)) output.reported_model_code = code;
    }
  }
  output.condition = String(output.condition ?? "Unknown").split(" — Visible evidence: ")[0];
  // Final status and evidence are displayed separately; don't carry stale
  // pre-reconciliation confidence claims or duplicate the case-file summary.
  output.explanation = known(output.exact_match_evidence) ? output.exact_match_evidence : "";
  return output;
}

// Preserve OCR letters, numbers and line boundaries. Strip only actual control
// characters, not the literal letters/digits in escaped Unicode notation.
export function formatExtractedEvidence(value,limit=10) {
  if (!Array.isArray(value)) return "";
  const evidence = value.slice(0, limit).flatMap((entry, index) => {
    if (!entry || typeof entry !== "object" || typeof entry.text !== "string") return [];
    const text = entry.text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").trim().slice(0, 1500);
    if (!text) return [];
    const photo = Number.isInteger(entry.photoIndex) ? entry.photoIndex + 1 : index + 1;
    return [{photo, text}];
  });
  return evidence.length ? JSON.stringify(evidence) : "";
}

