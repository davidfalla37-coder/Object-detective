import { blockedIdentityReason, modelCodeOnLabel } from "../_shared/identity-label-evidence.mjs";
import { findOcrConfirmedModelCode, findAgreedVisualModelCode, applyDirectModelMarkIdentity } from "./identity-ocr.mjs";
export const ENGINE_REVISION = "identity-v3";
const known = v => typeof v === "string" && !!v.trim() && !/^(?:unknown(?:\s*\([^)]*\))?|unconfirmed|n\/a)$/i.test(v.trim());
const norm = v => String(v??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const maker = v => /^(gshock|babyg|casio)$/.test(norm(v)) ? "casio" : norm(v);
const same = (a,b) => known(a)&&known(b)&&norm(a)===norm(b);
const sameMaker = (a,b) => known(a)&&known(b)&&maker(a)===maker(b);
const escape = s => [...String(s)].map(c=>"\\^$.*+?()[]{}|".includes(c)?"\\"+c:c).join("");
const remove = (s,t) => known(t) ? String(s??"").replace(new RegExp("(^|[^a-z0-9])"+escape(t)+"(?=$|[^a-z0-9])","gi"),"$1") : String(s??"");
const score = n => Number.isFinite(Number(n))?Math.max(0,Math.min(1,Number(n))):0;
const ignored = new Set("the and with from used item device product this that electronic electronics general unknown cordless wireless rechargeable branded brand model power tool tools".split(" "));
function objectTerms(r) {
  let s=String(r?.object??"");
  for(const t of [r?.brand,r?.model,r?.model_number,r?.variant])s=remove(s,t);
  return new Set(s.toLowerCase().replace(/[^a-z0-9]+/g," ").split(/\s+/).map(w=>w.length>3&&w.endsWith("s")?w.slice(0,-1):w).filter(w=>w.length>2&&!ignored.has(w)));
}
// A shared host-device word is not evidence that its accessory is the same object.
// Only classify explicit, high-signal object names; leave other categories to the existing comparator.
function distinctObjectKind(r) {
  let title=String(r?.object??"").toLowerCase();
  for(const t of [r?.brand,r?.model,r?.model_number,r?.variant])title=remove(title,t);
  title=title.split(/\b(?:with|including|alongside|and its)\b/)[0].trim();
  if(/\b(?:remote control|remote controller|tv remote|television remote|remote handset)\b/.test(title))return "remote";
  if(/\b(?:watch strap|watch band|watch bracelet|replacement strap)\b/.test(title))return "watch-strap";
  if(/\b(?:phone case|smartphone case|phone cover|mobile phone cover)\b/.test(title))return "phone-case";
  if(/\b(?:battery charger|charging dock|charging cradle|charging case)\b/.test(title)&&!/\b(?:earbuds?|headphones?)\b.*\b(?:and|plus)\b/.test(title))return "charger";
  if(/\b(?:battery pack|replacement battery|battery)\b/.test(title)&&!/\b(?:drill|driver|saw|phone|watch|camera)\b.*\b(?:and|plus)\b/.test(title)&&!/\bbattery[- ]powered\b/.test(title))return "battery";
  if(/\b(?:earbuds?|earphones?|in-ear headphones?)\b/.test(title))return "earbuds";
  if(/\b(?:television|tv set|smart tv|tv)\b/.test(title))return "television";
  if(/\b(?:wristwatch|smartwatch|watch)\b/.test(title))return "watch";
  if(/\b(?:smartphone|mobile phone|cell phone|phone)\b/.test(title))return "phone";
  if(/\b(?:drill|drill driver|impact driver)\b/.test(title))return "drill";
  return "";
}
export function compareObjectTypes(primary,verification) {
  if(!verification||verification.verdict==="insufficient")return "insufficient";
  if(verification.verdict==="disagree")return "disagree";
  const kindA=distinctObjectKind(primary),kindB=distinctObjectKind(verification);
  if(kindA&&kindB&&kindA!==kindB)return "disagree";
  const a=objectTerms(primary),b=objectTerms(verification);
  if(!a.size||!b.size)return "insufficient";
  if(![...a].some(w=>b.has(w))&&!(kindA&&kindA===kindB))return "disagree";
  if(known(primary.brand)&&known(verification.brand)&&!sameMaker(primary.brand,verification.brand))return "partial";
  if(known(primary.model_number)&&known(verification.model_number)&&!same(primary.model_number,verification.model_number))return "partial";
  return verification.verdict==="partial"?"partial":"agree";
}
function labelRoleCodes(primary,verification) {
  const texts=[primary?.exact_match_evidence,primary?.identifying_clues,primary?.case_file_summary,verification?.evidence];
  const excluded=new Set();
  for(const raw of texts)for(const clause of String(raw??"").split(/[.;\n]|,\s*|\s+(?:and|with|while)\s+/i)){
    if(!/\b(?:battery(?: pack)?|charger|charging (?:case|cradle)|cradle|accessory|serial|module|calibre|batch)\b/i.test(clause))continue;
    for(const m of clause.matchAll(/\b[A-Z]{1,8}(?:[-/][A-Z]{0,5})?\d[A-Z0-9-]{1,14}\b/gi))excluded.add(norm(m[0]));
  }
  return excluded;
}
function codeOnText(text,code) {
  const pieces=String(code??"").normalize("NFKC").trim().split(/[\s‐‑‒–—−/-]+/).filter(Boolean);
  return pieces.length>0&&new RegExp("(^|[^a-z0-9])"+pieces.map(escape).join("[\\s‐‑‒–—−/-]*")+"(?=$|[^a-z0-9])","i").test(String(text??"").normalize("NFKC"));
}
// An explicit model field on the main photographed component is stronger
// than an incidental mention of "battery" or "charger" in AI evidence.
// Require the returned model, exact label role, maker on the same original
// photo, and no separately labelled competing model. Never infer a new code.
function explicitSamePhotoModel(primary,verification,grouped) {
  const brand=primary?.brand,code=primary?.model_number;
  if(!known(brand)||!known(code)||!/[a-z]/i.test(code)||!/\d/.test(code)||norm(code).length<4)return null;
  if(verification?.verdict==="disagree"||verification&&known(verification.brand)&&!sameMaker(brand,verification.brand))return null;
  const modelLabel=/^\s*(?:model(?:\s+(?:number|no\.?|code))?|model\s*#)\s*[:#.-]?\s*([a-z0-9][a-z0-9 ._/-]{2,38})\s*$/i;
  const photos=[...grouped.values()];
  let matched=false;
  for(const text of photos){
    const lines=text.normalize('NFKC').split(/\r?\n/);
    let localMatch=false,localConflict=false;
    for(let i=0;i<lines.length;i++){
      // Accept printed "Model:" followed on the next line by the code.
      const line=lines[i].trim();const next=/^model(?:\s+(?:number|no\.?|code))?\s*[:#.-]?$/i.test(line)?line+' '+(lines[i+1]||'').trim():line;
      const read=next.match(modelLabel)?.[1]?.trim();
      if(!read||!/[a-z]/i.test(read)||!/\d/.test(read))continue;
      if(norm(read)!==norm(code)){localConflict=true;continue;}
      if(codeOnText(text,brand)&&modelCodeOnLabel(text,code,primary)&&modelCodeOnLabel(next,code,primary))localMatch=true;
    }
    if(localMatch&&localConflict)return {conflicting:true};
    matched ||= localMatch;
  }
  return matched?{brand,code,explicit:true}:null;
}
export function strictOcrIdentity(primary,verification,ocrEvidence) {
  if(blockedIdentityReason(primary))return null;
  let pair=findOcrConfirmedModelCode(primary,verification,ocrEvidence);
  let rows;try{rows=JSON.parse(ocrEvidence)}catch{return null}
  if(!Array.isArray(rows))return null;
  const grouped=new Map();
  for(const r of rows){if(!r||!known(r.text))continue;const id=r.photo??r.photoIndex;if(!Number.isInteger(id))continue;grouped.set(id,(grouped.get(id)||"")+"\n"+r.text)}
  const excluded=labelRoleCodes(primary,verification);
  // Explicit model fields outrank incidental codes in descriptive evidence.
  const agreed=known(primary?.model_number)&&same(primary.model_number,verification?.model_number)&&sameMaker(primary.brand,verification?.brand)?{brand:primary.brand,code:primary.model_number}:null;
  if(agreed&&!excluded.has(norm(agreed.code))&&[...grouped.values()].some(t=>codeOnText(t,agreed.brand)&&modelCodeOnLabel(t,agreed.code,primary)))pair=agreed;
  // A structured model agreed by both checks and printed alongside its maker
  // is evidence even when the investigated object is itself a component.
  if(!pair && agreed && [...grouped.values()].some(t=>codeOnText(t,agreed.brand)&&modelCodeOnLabel(t,agreed.code,primary))) {
    const category=String(primary.category??"").trim().toLowerCase();
    const componentMain=/^(?:battery(?: pack)?|charger|charging case|cradle|accessory|replacement part|spare part)s?$/.test(category);
    if(componentMain && compareObjectTypes(primary,verification)==="agree")pair=agreed;
  }
  const explicit = explicitSamePhotoModel(primary,verification,grouped);
  if(explicit?.conflicting)return null;
  if(explicit)pair=explicit;
  if(!pair)return null;
  const relevant=[...grouped.values()].filter(t=>codeOnText(t,pair.brand)&&modelCodeOnLabel(t,pair.code,primary));
  if(!relevant.length)return null;
  const stem=norm(pair.code).match(/^[a-z]+/)?.[0]||"";
  for(const t of [...grouped.values()].filter(t=>codeOnText(t,pair.brand)))for(const m of t.matchAll(/\b[A-Z]{1,8}(?:[-/][A-Z]{0,5})?\d[A-Z0-9-]{1,14}\b/gi)){
    const id=norm(m[0]);const prefix=t.slice(Math.max(0,m.index-28),m.index);if(/\b(?:serial(?:\s*(?:no|number))?|s\/n|batch|lot|revision|rev|type)\s*[:#.-]?\s*$/i.test(prefix))continue;if(id!==norm(pair.code)&&!excluded.has(id)&&stem&&id.startsWith(stem)&&! /^(type|model|serial|rev|lot)\d/i.test(id))return null;
  }
  return pair;
}
function cleanTitle(primary,verification,mark,identity) {
  let title=known(primary?.object)?primary.object:known(verification?.object)?verification.object:"Unidentified object";
  const terms=[primary?.brand,verification?.brand,mark?.brand,identity?.brand,primary?.model,verification?.model,primary?.model_number,verification?.model_number,primary?.variant,verification?.variant,mark?.model,mark?.model_number,identity?.code].filter(known).sort((a,b)=>b.length-a.length);
  for(const term of terms)title=remove(title,term);
  title=title.replace(/[\s,;:]+/g," ").replace(/^[\s-]+|[\s-]+$/g,"").trim();
  return title|| (known(primary?.category)?primary.category:"item");
}
export function resolveFinalIdentity(primary,verification,ocrEvidence,mark) {
  const verdict=compareObjectTypes(primary,verification);
  const looseOcr=findOcrConfirmedModelCode(primary,verification,ocrEvidence);
  const ocr=strictOcrIdentity(primary,verification,ocrEvidence);
  const disputedOcr=!!looseOcr&&!ocr;
  const visual=findAgreedVisualModelCode(primary,verification);
  const printedCode=known(mark?.model_number)?mark.model_number:mark?.model_readable&&known(mark?.model)?mark.model:null;
  const printed=mark?.readable&&known(mark.brand)&&known(printedCode)?{brand:mark.brand,code:printedCode}:null;
  let identity=null,source="",exact=false;
  if(ocr){identity=ocr;source="same-photo OCR";exact=verdict!=="disagree";}
  else if(printed){
    identity=printed;source="independent label reading";
    const corroborates=visual&&sameMaker(visual.brand,printed.brand)&&same(visual.code,printed.code);
    const contradicts=visual&&(!sameMaker(visual.brand,printed.brand)||!same(visual.code,printed.code));
    if(contradicts){identity=null;source="conflicting label readings";}
    else exact=!!corroborates&&verdict==="agree"&&!disputedOcr;
  }else if(visual&&verdict==="agree"){identity=visual;source="agreeing visual label readings";}
  // Even a readable model label may belong to a different item in mixed photographs.
  if(verdict==="disagree"){identity=null;exact=false;source="conflicting object types";}
  const sharedBrand=sameMaker(primary?.brand,verification?.brand)?primary.brand:"";
  // Brand-only OCR is independent of exact model confirmation.
  let rows=[];try{rows=JSON.parse(ocrEvidence)}catch{}
  const candidates=[primary?.brand,verification?.brand].filter(known);
  const supported=candidates.filter(b=>Array.isArray(rows)&&rows.some(r=>known(r?.text)&&codeOnText(r.text,b)));
  const ocrBrand=supported.length&&supported.every(b=>sameMaker(b,supported[0]))?supported[0]:"";
  const brand=identity?.brand||(mark?.readable&&known(mark.brand)?mark.brand:ocrBrand||sharedBrand)||"Unknown";
  const generic=cleanTitle(primary,verification,mark,identity);
  const out={...primary,engine_revision:ENGINE_REVISION,brand,manufacturer:brand,object:[known(brand)?brand:"",generic].filter(Boolean).join(" "),model:"Unknown",model_number:"Unknown",variant:"Unknown",reported_model_code:"",exact_match_status:"not_confirmed",exact_match_confidence:0,confidence:verdict==="agree"?Math.min(score(primary.confidence),score(verification?.confidence)):Math.min(score(primary.confidence),verdict==="disagree"?.55:.75)};
  if(identity){
    const marketed=printed&&sameMaker(printed.brand,identity.brand)&&same(printed.code,identity.code)&&mark.model_readable&&known(mark.model)?mark.model:"Unknown";
    const formatted=applyDirectModelMarkIdentity({...out,object:generic},{readable:true,brand:identity.brand,model_readable:known(marketed),model:marketed,model_number:identity.code,evidence:""});
    out.object=formatted.object;out.model=formatted.model;out.model_number=identity.code;
    out.exact_match_status=exact?"exact":"likely";
    out.exact_match_confidence=exact?0.9:Math.min(0.74,Math.max(score(primary.exact_match_confidence),score(verification?.exact_match_confidence),0.5));
    out.exact_match_evidence=source+": "+identity.brand+" "+identity.code+". "+(exact?"Printed model identifier supported; variant and authenticity are not verified.":"Candidate model; further confirmation is needed.");
  }else out.exact_match_evidence=source==="conflicting label readings"?"Independent label readings conflict. No exact model is claimed.":"A unique main-item model identifier could not be confirmed.";
  if(verdict==="agree"&&known(verification?.condition)){
    out.condition=verification.condition;out.condition_grade=verification.condition_grade||out.condition_grade;out.condition_evidence=verification.condition_evidence||out.condition_evidence;
  }
  out.condition=String(out.condition||"Unknown").split(" — Visible evidence: ")[0];
  const modelAgreesWithPrimary=identity&&sameMaker(primary.brand,identity.brand)&&(same(primary.model_number,identity.code)||same(primary.model,identity.code));
  const modelAgreesWithVerifier=identity&&sameMaker(verification?.brand,identity.brand)&&(same(verification?.model_number,identity.code)||same(verification?.model,identity.code));
  if(!exact||!modelAgreesWithPrimary){
    out.compatibility="Specific compatibility is not verified; check the manufacturer specification before purchase or fitting.";
    out.age_era_estimate="Unknown";out.part_number="";out.compatible_vehicles="";out.fitment_notes="";out.common_failures="";out.fitting_difficulty="";
  }
  if(identity&&!modelAgreesWithPrimary){out.purpose="Use depends on the confirmed item type and manufacturer instructions.";out.completeness_check="Check the photographed components against the manufacturer specification.";out.buyer_seller_check="Verify the printed model identifier and condition before buying or selling.";}
  if(verdict==="disagree"){
    out.value_estimate="Unknown (GBP)";
    out.value_reasoning="Object type is disputed; a defensible valuation is not available.";
    out.purpose="Object type needs further confirmation.";
    out.warning="The visual checks disagree about the type of object. Do not rely on model-specific details.";
  }else out.warning=known(primary.warning)?primary.warning:"";
  if(verdict==="disagree")out.exact_match_evidence="The visual checks disagree about the object type. Photograph one item at a time; no model is confirmed.";
  if(disputedOcr&&!exact)out.exact_match_evidence+=" The OCR text contains an ambiguous or nonmatching identifier.";
  out.next_photo=verdict==="disagree"?"Photograph the main item on its own, then add its label.":exact?"No additional photo needed for the printed model identifier.":identity?"Verify the candidate model against the manufacturer's label or manual.":known(brand)?"Brand identified; photograph the main item model or capacity marking if available.":"Check the main item's maker and model label, rather than accessory or serial numbers.";
  out.identifying_clues=[out.exact_match_evidence,verdict==="agree"&&modelAgreesWithPrimary?primary.identifying_clues:"",printed&&identity&&same(printed.code,identity.code)?mark.evidence:""].filter(known).join(" ");out.case_file_summary=out.object+". "+out.exact_match_evidence;out.explanation=out.exact_match_evidence;
  return {result:out,verdict,modelPriceSupported:!!(exact&&modelAgreesWithPrimary&&modelAgreesWithVerifier)};
}
