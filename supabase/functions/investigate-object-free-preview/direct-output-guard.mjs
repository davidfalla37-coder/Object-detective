// The fast single-model route must not present an unsupported exact identification.
// No network calls, no additional model tokens and no user data storage.
const known=v=>typeof v==="string"&&v.trim()&&!/^(unknown|unidentified|not confirmed|n\/a)(?:\s*\([^)]*\))?$/i.test(v.trim());
const norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
export function guardDirectResult(result,confirmedOcr){
  const out={...result};
  const confidence=Number(out.confidence);
  const exactConfidence=Number(out.exact_match_confidence);
  out.confidence=Number.isFinite(confidence)?Math.max(0,Math.min(1,confidence)):0;
  out.exact_match_confidence=Number.isFinite(exactConfidence)?Math.max(0,Math.min(1,exactConfidence)):0;
  const corroborated=!!confirmedOcr&&known(out.brand)&&known(out.model_number)&&norm(out.brand)===norm(confirmedOcr.brand)&&norm(out.model_number)===norm(confirmedOcr.code);
  if(out.exact_match_status==="exact"&&!corroborated){
    out.exact_match_status="likely";
    out.exact_match_confidence=Math.min(out.exact_match_confidence,.74);
    out.exact_match_evidence="Candidate model from visual analysis; a matching maker and main-item model code have not been independently read from the same photograph.";
    out.explanation=out.exact_match_evidence;
    out.case_file_summary=out.exact_match_evidence;
    if(!known(out.next_photo)||/^(?:no (?:additional|further)|none\b|not needed\b|not applicable\b)/i.test(out.next_photo.trim())){
      out.next_photo="Photograph the main item's maker and model label, if available.";
    }
    out.compatibility="Exact fitment or compatibility is not confirmed; check manufacturer specifications.";
    out.value_reasoning="AI estimate only; the exact model and completed-sale prices are not verified.";
  }
  if(!known(out.object)||out.confidence<.55){
    out.exact_match_status="not_confirmed";
    out.exact_match_confidence=0;
    out.value_estimate="Unknown (GBP)";
    out.value_reasoning="Object identity is too uncertain for a useful estimate.";
    out.compatibility="Compatibility is not verified.";
    if(!known(out.next_photo)||/^(?:no (?:additional|further)|none\b|not needed\b|not applicable\b)/i.test(out.next_photo.trim()))out.next_photo="Photograph the main item clearly on its own and add a label photo if possible.";
  }
  return out;
}
