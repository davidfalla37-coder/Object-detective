// Evidence-origin and literal-transcription check shared by every identity route.
// One model call per investigation; this module never fetches or stores data.
import {blockedIdentityReason,modelCodeOnLabel,disputedModelEvidence} from "./identity-label-evidence.mjs";
const known=v=>typeof v==="string"&&!!v.trim()&&!/^(?:unknown|unidentified|unconfirmed|not confirmed|n\/a|none)(?:\s*\([^)]*\))?$/i.test(v.trim());
const key=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const plain=v=>String(v??"").normalize("NFKC").replace(/[\u2010-\u2015\u2212]/g,"-");
const escaped=v=>v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const codeLike=v=>known(v)&&/^[a-z0-9][a-z0-9 ._/-]{2,39}$/i.test(plain(v).trim())&&/\d/.test(v)&&key(v).length>=4;
const same=(a,b)=>known(a)&&known(b)&&key(a)===key(b);
const caption=/\b(?:image|photo(?:graph)?|picture|listing|website|screen(?:shot)?|external|added|overlay|watermark)\s+(?:caption|watermark|overlay|annotation|title|text)\b|\b(?:caption|watermark|text overlay|overlaid text)\s+(?:reads?|says?|states?|shows?|appears|contains|identifies|suggests)\b/i;
const relevantFields=["model","model_number","variant","part_number","reported_model_code"];
const nonPrimary=new Set(["photo_caption","secondary_component","serial_or_other","unlinked_packaging"]);
const roleLabel=/^\s*(model(?:\s+(?:number|no\.?|code))?|model\s*#|part(?:\s+(?:number|no\.?|code))?|p\s*\/\s*n|product\s+(?:code|number)|ref(?:erence)?(?:\s+(?:number|no\.?|code))?)(?=[\s:#.-]|$)\s*[:#.-]?\s*(.*?)\s*$/i;
function makerPresent(text,brand){
 const label=plain(brand).replace(/^\s*(?:likely|probably|possibly)\s+/i,"").replace(/\s*\((?:likely|probable|possible|unconfirmed)\)\s*$/i,"").trim();
 if(!known(label))return false;
 const canonical=/^(?:g[- ]?shock|baby[- ]?g)$/i.test(label)?"Casio":label;
 const words=canonical.match(/[a-z0-9]+/gi)||[];
 return words.length>0&&new RegExp("(^|[^a-z0-9])"+words.map(escaped).join("[\\s._-]*")+"(?=$|[^a-z0-9])","i").test(plain(text));
}
function explicitPrimaryCodes(original,rows){
 // Additional correction only uses an explicitly labelled, maker-marked
 // original photograph. Naked tokens, cross-photo joins and incidental labels
 // are not enough. Ambiguous accessory contexts are intentionally excluded.
 const grouped=new Map(),codes=new Map();
 for(const row of rows||[])if(Number.isInteger(row?.photoIndex)&&known(row.text))grouped.set(row.photoIndex,(grouped.get(row.photoIndex)||"")+"\n"+row.text);
 const head=plain(original.object).split(/\b(?:with|including|alongside|and its)\b/i)[0];
 const incidental=/\b(?:accessory|charging case|charging cradle|charging dock|charger|adapter|adaptor|battery pack|battery|watch strap|strap)\b/gi;
 for(const text of grouped.values()){
  if(!makerPresent(text,original.brand))continue;
  const lines=plain(text).split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
   const m=lines[i].match(roleLabel);
   if(!m)continue;
   // A separately printed service part number is not a competing model.
   if(known(original.model_number)&&!/^model/i.test(m[1]))continue;
   if(!known(original.model_number)&&known(original.part_number)&&/^model/i.test(m[1]))continue;
   const code=(m[2]||lines[i+1]||"").trim();
   if(!codeLike(code)||/\b(?:unknown|serial|batch|lot|voltage|revision|type|compatible|replacement|not|unclear)\b/i.test(code))continue;
   const context=lines.slice(Math.max(0,i-2),i+1).join(" ");
   if([...context.matchAll(incidental)].some(x=>!new RegExp("\\b"+escaped(x[0])+"\\b","i").test(head)))continue;
   if(!modelCodeOnLabel(lines[i]+(m[2]?"":" "+code),code,original))continue;
   codes.set(key(code),code);
  }
 }
 return codes;
}
function broadTitle(original){
 let title=String(original.object||"");
 const candidates=relevantFields.map(k=>original[k]).filter(known);
 const terms=[...new Set(candidates.flatMap(v=>[v,v.replace(/^\s*(?:likely|probably|possibly)\s+/i,"").replace(/\s*\((?:likely|probable|possible|unconfirmed)\)\s*$/i,"").trim()]).filter(known))].sort((a,b)=>b.length-a.length);
 for(const term of terms){
  title=title.replace(new RegExp("(^|[^a-z0-9])"+escaped(term)+"(?=$|[^a-z0-9])","gi"),"$1");
  if(codeLike(term)){const chunks=plain(term).match(/[a-z0-9]+/gi)||[];title=title.replace(new RegExp("(^|[^a-z0-9])"+chunks.map(escaped).join("[ ._/-]*")+"(?=$|[^a-z0-9])","gi"),"$1");}
 }
 // Model-generated titles can retain a tentative identifier that was omitted
 // from every structured field (e.g. "(likely 222K)"). On a disputed model
 // never leave that code in the headline as an apparent identification.
 title=title.replace(/\(\s*(?:likely|probably|possibly|possible|probable|candidate|tentative)\s+(?:model\s+)?(?=[a-z0-9._/-]{3,39}\s*\))(?=[a-z0-9._/-]*\d)(?=[a-z0-9._/-]*[a-z])[a-z0-9][a-z0-9._/-]{2,38}\s*\)/gi,"");
 title=title.replace(/\(\s*(?:likely|possible|probable)\s*\)/gi,"").replace(/\b(?:likely|probably|possibly)\s*$/i,"").replace(/\s+/g," ").replace(/^[\s,;:/-]+|[\s,;:/-]+$/g,"").trim();
 return title&&title!==original.brand?title:known(original.category)?original.category:"Unidentified object";
}
function clearModel(out,original,message,next){
 return {...out,object:broadTitle(original),model:"Unknown",model_number:"Unknown",part_number:"Unknown",variant:"Unknown",reported_model_code:"",
  age_era_estimate:"Unknown",identity_model_disputed:true,printed_model_confirmed:undefined,exact_match_status:"not_confirmed",exact_match_confidence:0,
  exact_match_evidence:message,explanation:message,case_file_summary:message,identifying_clues:message,
  compatibility:"Specific compatibility is not verified.",compatible_vehicles:"",fitment_notes:"",common_failures:"",fitting_difficulty:"",
  value_estimate:"Unknown (GBP)",value_reasoning:"Model-specific value is withheld until the identifier is verified.",
  next_photo:next,confidence_booster:next,buyer_seller_check:"Verify the main item label before buying, selling or fitting."};
}
// A missing/unreadable unique identifier is not evidence against a clearly
// recognizable product family. Only keep an independently named, visually
// supported family; never recover a disputed physical code or a caption.
function preserveVisualFamily(guarded,original,raw,rows,transcript,source,next){
 if(!["visual_family","unknown"].includes(source)||known(transcript)||rows.size||guarded.identity_model_disputed||guarded.identity_evidence_blocked||Number(original.confidence)<.85)return null;
 const declared=known(raw?.visual_product_family)?plain(raw.visual_product_family).trim():"";
 const inferred=source==="visual_family"&&known(original.model)?plain(original.model).trim():"";
 const family=(declared||inferred).replace(/^\s*(?:likely|probably|possibly)\s+/i,"").replace(/\s*\((?:likely|probable|possible|unconfirmed)\)\s*$/i,"").trim();
 if(!known(family)||family.length>80||!/[a-z]/i.test(family)||/\b(?:serial|batch|lot|caption|unknown|unidentified|not confirmed)\b/i.test(family))return null;
 // Never promote a code-shaped value matching the reported unique code. A
 // digit-bearing marketed family may still be named (e.g. GA-2000 series).
 const identifiers=[original.model_number,original.part_number,original.reported_model_code,original.variant].filter(known);
 if(identifiers.some(v=>same(family,v)))return null;
 if(codeLike(family)&&!/[a-z]{3,}\s|\b(?:family|series|range)\b/i.test(family))return null;
 const normalizedTitle=key(original.object),normalizedModel=key(original.model),familyKey=key(family);
 if(!familyKey||(!normalizedTitle.includes(familyKey)&&!normalizedModel.includes(familyKey))||same(family,original.brand)||same(family,original.category))return null;
 const message="The visible design supports the "+family+" product family, but no unique printed model or variant code is confirmed.";
 const out=clearModel(guarded,original,message,next);
 // No catalogue/price/fitment promotion: original evidence rows remain
 // disabled for this family-only result. Existing comparison-photo code
 // receives the named family and broad object, not a fabricated code.
 return {...out,object:out.object+" — likely "+family+" family",model:family,identity_model_disputed:undefined,model_label_unverified:true,exact_match_status:"likely",exact_match_confidence:Math.min(.74,Math.max(0,Number(guarded.exact_match_confidence)||.65))};
}
// Recover a candidate when the model field was omitted, not when a competing
// model/serial was asserted. The exact status still requires the existing
// independent verification path. The visual transcript is useful on iPhone
// even when the platform supplies no native OCR.
function recoverMissingModel(guarded,original,raw,rows,labels,transcript,source,labelPhoto){
 if(guarded.identity_model_disputed||guarded.identity_evidence_blocked||Number(original.confidence)<.85||
    !known(original.brand)||raw?.model_identifier_uncertain===true||
    !["main_item_label","unknown"].includes(source)||
    relevantFields.some(k=>known(original[k]))||labels.size>1)return null;
 const narrative=[original.warning,original.exact_match_evidence,original.identifying_clues,original.case_file_summary].join(" ");
 // A missing structured field must not let external captions, packages,
 // serials, compatibility labels, or secondary components bypass the guard.
 if(caption.test(narrative)||/\b(?:packaging|carton|box label|listing|serial|batch|module|calibre|caliber|accessory|secondary component|replacement for|compatible with|unreadable|ambiguous)\b/i.test(narrative))return null;
 const explicit=labels.size===1?[...labels.values()][0]:"";
 const isCode=v=>codeLike(v)&&/[a-z]/i.test(v)&&! /^(?:type|model|serial|lot|rev|volt|watt|mah|ah|fcc|ce)\d/i.test(key(v));
 // OCR alone needs an explicit Model/Part/Ref label. A bare code on a
 // faceplate can be used only when the visual reading identifies its role.
 // No cross-photo joining, no guessed characters, no code completion.
 const visual=source==="main_item_label"&&isCode(transcript)?transcript:"";
 if(explicit&&visual&&!same(explicit,visual))return null;
 if(known(transcript)&&!visual)return null;
 const candidate=visual||explicit;
 if(!isCode(candidate))return null;
 // If the only local label carrying the code is clearly a package, caption,
 // or compatibility/secondary label, do not use it as direct evidence.
 if(rows.some(row=>makerPresent(row.text,original.brand)&&modelCodeOnLabel(row.text,candidate,original)&&
   /\b(?:retail box|packaging|carton|photo caption|watermark|compatible with|replacement for|secondary component)\b/i.test(row.text)))return null;
 // When same-brand OCR provides competing codes or shows this string only
 // in a serial/secondary role, retain uncertainty rather than recovering.
 if(disputedModelEvidence({...original,model_number:candidate},rows))return null;
 const samePhoto=rows.some(row=>makerPresent(row.text,original.brand)&&modelCodeOnLabel(row.text,candidate,original));
 const message=samePhoto
   ?"A candidate main-item model code "+candidate+" was recovered from the label evidence. Maker and code appear in the same original photo; independent model verification is pending."
   :"The visual analysis read "+candidate+" on the main item. Independent model verification is pending.";
 const out=clearModel(guarded,original,message,labelPhoto);
 const title=out.object;
 return {...out,object:key(title).includes(key(candidate))?title:title+" — likely "+candidate,
  model:candidate,model_number:candidate,identity_model_disputed:undefined,model_label_unverified:true,
  exact_match_status:"likely",exact_match_confidence:samePhoto?.74:.65,
  // The original model-free estimate was not specific to a claimed model.
  // Retain it as broad and explicitly unverified, never a catalogue price.
  value_estimate:guarded.value_estimate,
  value_reasoning:"Approximate used-object estimate only; candidate model and completed-sale prices are not verified.",
  next_photo:labelPhoto,confidence_booster:labelPhoto};
}
export function enforceExactModelEvidence(guarded,original,raw,rows=[]){
 // Existing low-confidence/mixed-photo and other hard identity guards win.
 if(blockedIdentityReason(original)||guarded.identity_evidence_blocked)return guarded;
 const source=raw?.model_identifier_source;
 const transcript=known(raw?.model_identifier_text)?plain(raw.model_identifier_text).trim():"";
 const ambiguous=raw?.model_identifier_uncertain===true;
 const claimed=known(original.model_number)?original.model_number:known(original.part_number)?original.part_number:"";
 const labels=explicitPrimaryCodes(original,rows);
 const hasModel=relevantFields.some(k=>known(original[k]));
 const labelPhoto="Photograph the main item's manufacturer and model label straight on, with every character sharp.";
 // Handle the historic caption failure as well as structured evidence. An
 // image caption is not a product label, even when the caption looks precise.
 const evidenceText=[original.exact_match_evidence,original.identifying_clues].join(" ");
 const legacyCaption=caption.test(evidenceText)&&(!source||source==="unknown"||
  /\b(?:no (?:maker|model|identifier|mark|manufacturer)|not (?:visible|printed|readable)|only (?:in|from) (?:the )?(?:caption|watermark))\b/i.test(evidenceText)||
  !claimed||!labels.has(key(claimed)));
 if(hasModel&&(nonPrimary.has(source)||legacyCaption)){
  return clearModel(guarded,original,"The identifier is from a caption, secondary item or non-model marking, not a verified main-item model.",labelPhoto);
 }
 if(!hasModel){
  const recovered=recoverMissingModel(guarded,original,raw,rows,labels,transcript,source,labelPhoto);
  if(recovered)return recovered;
 }
 // Disagreement between explicit maker-marked original labels (including
 // digit-first codes) is held, regardless of the model's declared confidence.
 if(labels.size>1||(labels.size===1&&claimed&&!labels.has(key(claimed)))||(!claimed&&hasModel&&source==="main_item_label"&&codeLike(transcript)&&labels.size===1)){
  const observed=labels.size===1?[...labels.values()][0]:"";
  // A literal main-label transcription independently agreeing with the sole
  // explicit on-device OCR can recover a wrong structured model reading.
  // Because the first response disagreed, display the corrected code only
  // as likely; block automatic catalogue promotion until a fresh label photo.
  if(source==="main_item_label"&&!ambiguous&&observed&&codeLike(transcript)&&same(observed,transcript)){
   const out=clearModel(guarded,original,"The initial model field was absent or disagreed with the label. The literal label reading and independent same-photo OCR agree on "+observed+"; verify the code before relying on it.",labelPhoto);
   return {...out,model:observed,model_number:observed,exact_match_status:"likely",exact_match_confidence:.74};
  }
  return clearModel(guarded,original,observed?"The visual identifier conflicts with the explicit label reading ("+observed+"). No exact model is confirmed.":"More than one explicit model label was read. No exact model is confirmed.",labelPhoto);
 }
 if(!hasModel)return guarded;
 if(ambiguous){
  return preserveVisualFamily(guarded,original,raw,labels,transcript,source,labelPhoto)||clearModel(guarded,original,"One or more characters in the model identifier are ambiguous. No exact model is confirmed.",labelPhoto);
 }
 if((source==="main_item_label"||source==="matching_packaging")&&claimed&&(!known(transcript)||transcript.length>80||!same(claimed,transcript))){
  return clearModel(guarded,original,"The returned model code does not agree with a complete literal main-item label reading. No exact model is confirmed.",labelPhoto);
 }
 if(source==="unknown"&&claimed){
  return preserveVisualFamily(guarded,original,raw,labels,transcript,source,labelPhoto)||clearModel(guarded,original,"A model code was returned without an identified evidence source. No exact model is confirmed.",labelPhoto);
 }
 if(source==="matching_packaging"&&(guarded.exact_match_status==="exact"||guarded.exact_match_status==="likely")){
  return {...guarded,model_label_unverified:true,printed_model_confirmed:undefined,exact_match_status:"likely",exact_match_confidence:Math.min(guarded.exact_match_confidence,.74),
   exact_match_evidence:"Matching packaging identifies a candidate model; the item's own model label is not independently confirmed.",
   compatibility:"Specific compatibility is not independently verified.",next_photo:labelPhoto};
 }
 // A visually supported marketed FAMILY may still be useful (including
 // reference photos); do not turn a visual family into a literal model code.
 if(source==="visual_family"&&!guarded.identity_model_disputed&&(known(original.model_number)||known(original.part_number))){
  return {...guarded,model_label_unverified:true,model_number:"Unknown",part_number:"Unknown",reported_model_code:"",printed_model_confirmed:undefined,
   exact_match_status:known(guarded.model)&&["likely","exact"].includes(guarded.exact_match_status)?"likely":"not_confirmed",exact_match_confidence:known(guarded.model)&&["likely","exact"].includes(guarded.exact_match_status)?Math.min(guarded.exact_match_confidence,.74):0,
   exact_match_evidence:"A visual product family is suggested, but no unique printed model or part code is confirmed.",next_photo:labelPhoto};
 }
 return guarded;
}
