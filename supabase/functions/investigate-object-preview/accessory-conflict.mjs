const known = v => typeof v === "string" && !!v.trim() && !/^(?:unknown(?:\s*\([^)]*\))?|unconfirmed|n\/a)$/i.test(v.trim());
const norm = v => String(v??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const maker = v => /^(gshock|babyg|casio)$/.test(norm(v)) ? "casio" : norm(v);
const same = (a,b) => known(a)&&known(b)&&norm(a)===norm(b);
const sameMaker = (a,b) => known(a)&&known(b)&&maker(a)===maker(b);
const escape = s => [...String(s)].map(c=>"\\^$.*+?()[]{}|".includes(c)?"\\"+c:c).join("");
const remove = (s,t) => known(t) ? String(s??"").replace(new RegExp("(^|[^a-z0-9])"+escape(t)+"(?=$|[^a-z0-9])","gi"),"$1") : String(s??"");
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

// A conflict between explicit object types must survive all subsequent model/brand overrides.
export function hasAccessoryTypeConflict(primary,verification){
  if(!verification)return false;
  const a=distinctObjectKind(primary),b=distinctObjectKind(verification);
  return !!a&&!!b&&a!==b;
}
export function unresolvedTypeResult(primary){
  const warning="Independent checks disagree about the item type. Photograph one item on its own, then add its label.";
  return {...primary,object:"Unconfirmed object",category:"Unconfirmed",brand:"Unknown",manufacturer:"Unknown",model:"Unknown",model_number:"Unknown",variant:"Unknown",exact_match_status:"not_confirmed",exact_match_confidence:0,confidence:Math.min(.45,Number(primary.confidence)||0),value_estimate:"Unknown (GBP)",value_reasoning:"Identity is disputed; no reliable price is available.",condition:"Cannot tell",condition_grade:"cannot_tell",condition_evidence:"Unknown",purpose:"Object type needs confirmation.",explanation:warning,warning,exact_match_evidence:warning,case_file_summary:warning,next_photo:"Photograph one item on its own, then add its label.",identifying_clues:"Unknown",buyer_seller_check:"Confirm the item before buying or selling.",completeness_check:"Unknown",confidence_booster:"Add a clear label photograph.",age_era_estimate:"Unknown",compatibility:"Compatibility not verified.",is_vehicle_part:false,vehicle_type:"Unknown",part_number:"Unknown",compatible_vehicles:"Unknown",fitment_notes:"Unknown",common_failures:"Unknown",fitting_difficulty:"Unknown",vehicle_safety:"Unknown"};
}
