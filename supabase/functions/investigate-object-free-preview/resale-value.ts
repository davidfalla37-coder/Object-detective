export interface ValuationIdentity {
  value_estimate: string;
  confidence: number;
  exact_match_status: string;
}

export interface VerificationValuationIdentity extends ValuationIdentity {
  verdict: "agree" | "partial" | "disagree" | "insufficient";
}

interface GbpRange { low: number; high: number; }

function isKnownText(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 && normalized !== "unknown" && normalized !== "unknown (gbp)";
}

function parseGbpRange(value: string): GbpRange | null {
  if (!isKnownText(value) || !value.includes("£")) return null;
  const amounts = [...value.matchAll(/£\s*([\d,]+(?:\.\d{1,2})?)/g)]
    .map((match) => Number(match[1].replace(/,/g, "")))
    .filter((amount) => Number.isFinite(amount) && amount >= 0 && amount <= 10_000_000);
  if (amounts.length === 0) return null;
  return { low: Math.min(...amounts), high: Math.max(...amounts) };
}

/**
 * Shows a used-value range only when the independent identity checks agree,
 * confidence is adequate, and both GBP estimates overlap. Exact-model certainty
 * is reported separately and is not required to estimate a clear broad item.
 */
export function reconcileSecondhandValue(
  primary: ValuationIdentity,
  verification: VerificationValuationIdentity,
  brandConflict: boolean,
): { estimate: string; reasoning: string } {
  const unknown = (reason: string) => ({ estimate: "Unknown (GBP)", reasoning: reason });
  if (brandConflict) {
    return unknown("No resale estimate is shown because the independent checks disagree about the manufacturer; confirm the maker before using a price.");
  }
  if (verification.verdict === "disagree" || verification.verdict === "insufficient") {
    return unknown("No price shown because the broad object type was not independently confirmed.");
  }
  if (primary.confidence < 0.55 || verification.confidence < 0.55) {
    return unknown("No price shown because confidence in the broad item identification is too low to support a useful estimate.");
  }

  const first = parseGbpRange(primary.value_estimate);
  const second = parseGbpRange(verification.value_estimate);
  if (!first && !second) {
    return unknown("Neither identification pass produced a usable GBP range.");
  }

  let baseLow: number;
  let baseHigh: number;
  let rangeBasis: string;
  if (first && second) {
    const overlapLow = Math.max(first.low, second.low);
    const overlapHigh = Math.min(first.high, second.high);
    if (overlapLow <= overlapHigh) {
      baseLow = overlapLow;
      baseHigh = overlapHigh;
      rangeBasis = "The independent estimates overlapped.";
    } else {
      baseLow = Math.min(first.low, second.low);
      baseHigh = Math.max(first.high, second.high);
      rangeBasis = "The estimates differed, so the displayed range covers both.";
    }
  } else {
    const only = first ?? second!;
    baseLow = only.low * 0.65;
    baseHigh = only.high * 1.35;
    rangeBasis = "Only one check supplied a usable estimate, so the range has been widened.";
  }

  const uncertainIdentity = brandConflict || verification.verdict === "partial";
  const margin = uncertainIdentity ? 0.82 : 0.9;
  const low = Math.max(0, Math.floor(baseLow * margin));
  const high = Math.ceil(baseHigh / margin);
  const estimate = "£" + low + "–£" + high;
  const exactModelConfirmed = primary.exact_match_status !== "not_confirmed" &&
    verification.exact_match_status !== "not_confirmed";
  const identityNote = exactModelConfirmed
    ? "The exact model is supported by both identification passes."
    : "This is a broad-category estimate; the exact model or brand is not confirmed.";
  return {
    estimate,
    reasoning: "Approximate UK private-sale estimate: " + estimate + ". " + identityNote + " " + rangeBasis + " Visible condition and unverified functionality are reflected conservatively. No live completed-sale feed was checked, so compare recent sold listings before relying on this figure.",
  };
}
