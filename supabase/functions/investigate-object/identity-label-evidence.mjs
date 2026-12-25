// Shared, deterministic evidence guard; no network or additional model calls.
// Positive evidence must bind an exact, non-incidental code to the main item.
const plain=value=>String(value??'').normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g,'-');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// A single photograph can contain two independent candidate objects. Do not
// confuse these with a main item pictured with its own accessories or packaging.
function describesSeparateSameKind(object){
 const text=plain(object);
 const boundary=/\b(?:shown|pictured|photographed)\s+(?:beside|next to|alongside|with)\s+(?:(?:a|an|the)\s+)?(?:separate|another|second|different)\b/i.exec(text);
 if(!boundary)return false;
 const kinds=/\b(?:batter(?:y|ies)|chargers?|drills?|watches|watch|controllers?|remotes?|scales?|phones?|laptops?|monitors?|cameras?|printers?|speakers?|motorcycles?|cars?|vehicles?)\b/gi;
 const nouns=t=>new Set([...t.matchAll(kinds)].map(m=>m[0].toLowerCase().replace(/batteries$/,'battery').replace(/watches$/,'watch').replace(/s$/,'')));
 const left=nouns(text.slice(0,boundary.index)),right=nouns(text.slice(boundary.index+boundary[0].length));
 return [...left].some(kind=>right.has(kind));
}
export function blockedIdentityReason(result){
 if(!result)return 'missing_result';
 if(result.identity_evidence_blocked)return result.identity_evidence_blocked;
 if(describesSeparateSameKind(result.object))return 'conflicting_identity';
 const text=[result.warning,result.exact_match_evidence,result.identifying_clues,result.case_file_summary].join(' ');
 if(/\b(?:mixed (?:photos|photographs|images|items)|different (?:objects|items|products)|conflicting (?:model|manufacturer|brand|item|object|identity|label)|(?:model|brand|manufacturer|identity) (?:conflict|mismatch|disagreement)|photos (?:do not|don't) (?:show|depict) the same)\b/i.test(text))return 'conflicting_identity';
 if(result.confidence!==undefined&&result.confidence!==null&&result.confidence!==''&&Number.isFinite(Number(result.confidence))&&Number(result.confidence)<.55)return 'uncertain_object';
 if(/^(?:unknown|unidentified|not identified)(?:\s*\([^)]*\))?$/i.test(String(result.object??'').trim()))return 'uncertain_object';
 return '';
}
// Separators inside a code may be missing in OCR, but adjoining segments are
// not word boundaries: SM-R630/XYZ is not SM-R630.
export function modelCodeOnLabel(text,code,result){
 const chunks=plain(code).trim().match(/[a-z0-9]+/gi)||[];
 if(!chunks.length)return false;
 const raw=plain(text);
 const re=new RegExp('(?<![a-z0-9])(?<![a-z0-9][._/-]+)'+chunks.map(esc).join('[ ._/-]*')+'(?![a-z0-9]|[._/-]+[a-z0-9]|,[0-9])','gi');
 const head=plain(result?.object).toLowerCase().split(/\b(?:with|including|alongside|and its)\b/)[0];
 for(const m of raw.matchAll(re)){
  // Do not join label roles across lines or unrelated clauses.
  const preceding=raw.slice(Math.max(0,m.index-100),m.index);
  const prefix=preceding.split(/[;|]/).at(-1);
  const currentLine=prefix.split(/\n/).at(-1);
  const normalized=currentLine.replace(/\b(model|part|item|product|ref|reference|serial|batch|type|lot)\s+no(?:[.:#]+|(?=\s|$))/gi,'$1 number ');
  if(/\b(?:not|no|without|possibly|maybe|unreadable|unclear|compatible with|replacement for|replica)\b/i.test(normalized)||/\b(?:not|possibly|maybe|unreadable|unclear|compatible with|replacement for)\s*(?:model\s*)?[:#.-]*\s*$/i.test(prefix))continue;
  const incidental=/\b(?:serial|s\s*\/\s*n|batch|lot|module|calibre|caliber|movement|revision|rev|type|casting|patent|copyright|fcc\s*id)\s*(?:(?:number|no\.?|id|code|reference|ref\.?)\s*)?[:#.-]*\s*$/i;
  if(incidental.test(prefix))continue;
  const component=prefix.match(/\b(accessory|charging case|charging cradle|charging dock|charger|cradle|battery pack|battery|watch strap|strap|adapter|adaptor)\s*[:#.-]*\s*(?:(?:model|part|product|ref(?:erence)?)(?:\s+(?:number|no\.?|code))?\s*)?[:#.-]*\s*$/i)?.[1]?.toLowerCase();
  if(component&&!new RegExp('\\b'+esc(component)+'\\b','i').test(head))continue;
  return true;
 }
 return false;
}

// A returned model code appearing only as a serial/accessory/longer model
// is not a likely primary-product model. A separately observed competing
// maker-specific code is also a reason to request the main label.
export function disputedModelEvidence(result,rows){
 if(!Array.isArray(rows)||!result)return false;
 const code=String(result.model_number??'').trim();
 const key=v=>plain(v).toLowerCase().replace(/[^a-z0-9]/g,'');
 const target=key(code),brand=String(result.brand??'').trim();
 if(target.length<4||!/\d/.test(target)||!brand||/^(unknown|unconfirmed)$/i.test(brand))return false;
 const makerKey=key(brand);
 const photos=new Map();
 for(const row of rows)if(Number.isInteger(row?.photoIndex)&&typeof row.text==='string')photos.set(row.photoIndex,(photos.get(row.photoIndex)||'')+'\n'+row.text);
 const matching=[...photos.values()].filter(text=>key(text).includes(makerKey));
 if(matching.some(text=>key(text).includes(target))&&!matching.some(text=>modelCodeOnLabel(text,code,result)))return true;
 const stem=target.match(/^[a-z]{2,}(?=\d)/)?.[0];
 if(!stem)return false;
 // Match full model-like tokens from maker-marked text; only other
 // same-prefix primary codes are conflicts, not unrelated accessory IDs.
 for(const text of matching)for(const m of plain(text).matchAll(/\b[A-Z]{1,8}(?:[-/][A-Z]{0,6})?\d[A-Z0-9._/-]{1,24}\b/gi)){
   const other=key(m[0]);
   if(other!==target&&other.startsWith(stem)&&modelCodeOnLabel(text,m[0],result))return true;
 }
 return false;
}

