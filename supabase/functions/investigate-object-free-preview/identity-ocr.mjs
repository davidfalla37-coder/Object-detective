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

  // A model code on a photo can resolve a visual-pass disagreement only when
  // the same printed maker is present in that very photo.
  const candidateText = [
    primary?.model, primary?.model_number,
    verification?.model, verification?.model_number,
    primary?.exact_match_evidence, primary?.identifying_clues,
    ...rows.map(row => row.text),
  ].filter(known).join(" ").normalize("NFKC").replace(/[‐‑‒–—−]/g, "-");
  const modelCodePattern = /\b[A-Z]{1,8}\s*[-/]\s*[A-Z0-9]{0,10}\d[A-Z0-9]*(?:\s*[-/]\s*[A-Z0-9]{1,10})?\b/gi;
  const candidates = [...new Set([...candidateText.matchAll(modelCodePattern)]
    .map(match => match[0].replace(/\s+/g, "").replace(/[—–]/g, "-")))];
  if (!candidates.length) return null;

  const normalizeId = value => String(value).normalize("NFKC")
    .replace(/[‐‑‒–—−]/g, "-").toLowerCase().replace(/[^a-z0-9]/g, "");
  const groups = new Map();
  for (const row of rows) {
    groups.set(row.photo, (groups.get(row.photo) ?? "") + " " + row.text);
  }

  const matches = [];
  for (const [photo, text] of groups) {
    const normalizedPhoto = normalizeId(text);
    const printedMaker = normalizedBrands.find(brand => brand && normalizedPhoto.includes(brand));
    if (!printedMaker) continue;
    const candidatesOnPhoto = candidates.filter(code => normalizedPhoto.includes(normalizeId(code)));
    if (candidatesOnPhoto.length) matches.push({ photo, brand: printedMaker, codes: candidatesOnPhoto });
  }
  if (!matches.length) return null;

  // Do not fuse conflicting identities from separate photos or choose between
  // multiple unrelated product codes on the same maker-marked photo.
  const distinctBrands = [...new Set(matches.map(match => match.brand))];
  const distinctCodes = [...new Set(matches.flatMap(match => match.codes.map(normalizeId)))];
  if (distinctBrands.length !== 1 || distinctCodes.length !== 1) return null;
  const code = matches.flatMap(match => match.codes)
    .sort((a, b) => normalizeId(b).length - normalizeId(a).length)[0];
  return { brand: distinctBrands[0] === "casio" ? "Casio" : brandClaims.find(claim => normalizeManufacturer(claim) === distinctBrands[0]) ?? distinctBrands[0], code };
}
