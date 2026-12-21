import {blockedIdentityReason,disputedModelEvidence} from "../_shared/identity-label-evidence.mjs";
// The fast single-model route must not present an unsupported exact identification.
// No network calls, no additional model tokens and no user data storage.
const known=v=>typeof v==="string"&&v.trim()&&!/^(unknown|unidentified|not confirmed|n\/a)(?:\s*\([^)]*\))?$/i.test(v.trim());
const norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
function withoutModel(result){
  let broad=String(result.object||"");
    for(const term of [result.model,result.model_number,result.part_number,result.reported_model_code,result.variant].filter(known).sort((a,b)=>b.length-a.length)){
      const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      broad=broad.replace(new RegExp("(^|[^a-z0-9])"+escaped+"(?=$|[^a-z0-9])","gi"),"$1");
    }
  return broad.replace(/\s+/g," ").trim();
}
export function guardDirectResult(result,confirmedOcr,originals=[]){
  const out={...result};
  const originalBlocked=blockedIdentityReason(result);
  const confidence=Number(out.confidence);
  const exactConfidence=Number(out.exact_match_confidence);
  out.confidence=Number.isFinite(confidence)?Math.max(0,Math.min(1,confidence)):0;
  out.exact_match_confidence=Number.isFinite(exactConfidence)?Math.max(0,Math.min(1,exactConfidence)):0;
  const corroborated=!!confirmedOcr&&known(out.brand)&&known(out.model_number)&&norm(out.brand)===norm(confirmedOcr.brand)&&norm(out.model_number)===norm(confirmedOcr.code);
  const disputed=!corroborated&&disputedModelEvidence(result,originals);
  delete out.printed_model_confirmed;
  if(corroborated&&confirmedOcr.explicit===true&&!originalBlocked&&out.confidence>=.85){
    out.printed_model_confirmed=true;
    out.exact_match_evidence="Maker and printed main-item model code match the text independently read from the same photo. Catalogue, authenticity and compatibility are not independently verified.";
    if(/(?:model|maker|manufacturer|label)/i.test(String(out.next_photo||"")))out.next_photo="Printed model code read; check manufacturer specifications if exact variant or compatibility matters.";
  }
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
  // A broad object identification can be useful without a named exact candidate.
  // Never present a high model confidence for an unconfirmed or visual-only match.
  if(out.exact_match_status==="likely"&&!known(out.model)&&!known(out.model_number)&&!known(out.part_number)){
    out.exact_match_status="not_confirmed";
    out.exact_match_evidence="The object type may be identifiable, but no unique model or reference has been established.";
  }
  if(out.exact_match_status==="likely")out.exact_match_confidence=Math.min(out.exact_match_confidence,.74);
  if(out.exact_match_status==="not_confirmed")out.exact_match_confidence=0;
  const blocked=originalBlocked||blockedIdentityReason(out)||(!known(out.object)?'uncertain_object':'');
  if(blocked){
    delete out.printed_model_confirmed;
    out.identity_evidence_blocked=blocked;
    out.exact_match_status="not_confirmed";
    out.exact_match_confidence=0;
    const mixed=blocked==="conflicting_identity";
    out.exact_match_evidence=mixed?"The photos or identity evidence conflict. No unique model is confirmed.":"The photographed object is not identified with enough certainty to establish a model or reference.";
    out.explanation=out.exact_match_evidence;
    out.case_file_summary=out.exact_match_evidence;
    // The model, its price and fitment must disappear together, including
    // the fields downstream catalogue/search code would otherwise reuse.
    const broad=withoutModel(out);
    out.object=mixed?"Mixed photographs — identify one item":broad.replace(/\s+/g," ").trim()||"Unidentified object";
    for(const field of ["model","model_number","variant","part_number","age_era_estimate"])out[field]="Unknown";
    for(const field of ["reported_model_code","compatible_vehicles","common_failures","fitting_difficulty","fitment_notes","vehicle_type"])out[field]="";
    out.purpose="Object type needs further confirmation.";
    out.identifying_clues=out.exact_match_evidence;
    out.buyer_seller_check="Confirm the identity before buying or selling.";
    out.completeness_check="Not confirmed.";
    out.confidence_booster="Photograph one item clearly, including its label.";
    out.value_estimate="Unknown (GBP)";
    out.value_reasoning="Object identity is too uncertain for a useful estimate.";
    out.compatibility="Compatibility is not verified.";
    out.is_vehicle_part=false;
    if(mixed){out.brand="Unknown";out.manufacturer="Unknown";out.confidence=Math.min(out.confidence,.55);out.next_photo="Photograph one item on its own, then add its label.";out.warning=out.exact_match_evidence;}
    else if(!known(out.next_photo)||/^(?:no (?:additional|further)|none\b|not needed\b|not applicable\b)/i.test(out.next_photo.trim()))out.next_photo="Photograph the main item clearly on its own and add a label photo if possible.";
  }else if(disputed){
    delete out.printed_model_confirmed;
    // Do not display an identifier contradicted by the actual text as a
    // "likely match", and do not pass it to catalogue/retailer searches.
    out.identity_model_disputed=true;
    out.object=withoutModel(out)||"Unidentified object";
    for(const field of ["model","model_number","part_number","variant","age_era_estimate"])out[field]="Unknown";
    for(const field of ["reported_model_code","compatible_vehicles","fitment_notes","common_failures","fitting_difficulty"])out[field]="";
    out.exact_match_status="not_confirmed";out.exact_match_confidence=0;
    out.exact_match_evidence="The printed identifier is ambiguous, conflicts with the main model, or belongs to a secondary label. No model is confirmed.";
    out.explanation=out.exact_match_evidence;out.case_file_summary=out.exact_match_evidence;out.identifying_clues=out.exact_match_evidence;
    out.compatibility="Specific compatibility is not verified.";
    out.value_estimate="Unknown (GBP)";out.value_reasoning="The reported model was not verified; a model-specific valuation is not available.";
    out.next_photo="Photograph the main item's manufacturer and model label, separately from serial or accessory markings.";
    out.confidence_booster=out.next_photo;out.buyer_seller_check="Verify the main item label before buying, selling or fitting.";
  }else if(!corroborated){
    // Likely and unconfirmed results may still have a useful broad-item
    // estimate, but not verified model-specific compatibility or a sold price.
    out.compatibility="Specific compatibility is not independently verified; check the manufacturer specification.";
    if(out.exact_match_status==="likely")out.value_reasoning="Approximate used-item estimate only; exact model and completed-sale prices are not verified.";
    for(const field of ["compatible_vehicles","fitment_notes","common_failures","fitting_difficulty"])out[field]="";
  }
  return out;
}
