export interface ValuationIdentity {
  value_estimate: string;
  confidence: number;
  exact_match_status: string;
}

export interface VerificationValuationIdentity extends ValuationIdentity {
  verdict: "agree" | "partial" | "disagree" | "insufficient";
}

import { parseGbpRange, combineGbpRanges } from "./valuation-range.mjs";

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

  const range=combineGbpRanges(first,second,verification.verdict==="partial");
  if(!range) return unknown("The AI price estimates are too different or too broad to give a useful range. Check recent UK completed sales for the same model and condition.");
  const {low,high}=range;
  const rangeBasis="The two AI estimates overlap.";
  const estimate = "£" + low + "–£" + high;
  const exactModelConfirmed = primary.exact_match_status === "exact" &&
    verification.exact_match_status === "exact";
  const identityNote = exactModelConfirmed
    ? "The exact model is supported by both identification passes."
    : "This is a broad-category estimate; the exact model or brand is not confirmed.";
  return {
    estimate,
    reasoning: "Approximate UK private-sale estimate: " + estimate + ". " + identityNote + " " + rangeBasis + " Visible condition and unverified functionality are reflected conservatively. No live completed-sale feed was checked, so compare recent sold listings before relying on this figure.",
  };
}

