import { PRODUCTS } from "./product-catalogue-data.mjs";
const norm=v=>String(v??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const contains=(v,p)=>(" "+norm(v)+" ").includes(" "+norm(p)+" ");
const known=v=>!!norm(v)&&! /^(unknown|not confirmed|unconfirmed|none)( |$)/.test(norm(v));
const codeKey=v=>norm(v).replace(/ /g,"");
function buildCodeIndex(products){const index=new Map();for(const row of products)for(const code of row.codes){const key=codeKey(code);const owners=index.get(key)||new Set();owners.add(row);index.set(key,owners);}return index;}
const types={"wireless earbuds":/\b(?:earbuds?|buds[23]|earphones?)\b/,"remote control":/\bremote\b/,"game controller":/\b(?:controller|gamepad)\b/,"wristwatch":/\b(?:watch|wristwatch)\b/,"electric toothbrush":/\btoothbrush\b/,"drill":/\bdrill\b/,"bath mixer tap":/\b(?:bath|bathtub)\b.*\b(?:mixer|tap|faucet|filler)\b/};
Object.assign(types,{"computer mouse":/\b(?:computer mouse|mouse|pointing device)\b/,"computer keyboard":/\bkeyboard\b/,"webcam":/\b(?:webcam|web camera)\b/,"smartphone":/\b(?:smartphone|mobile phone|cell phone|cellphone)\b/,"headphones":/\b(?:headphones|headset)\b/});
Object.assign(types,{"calculator":/^(?!.*\b(?:watch|wristwatch)\b).*\bcalculator\b/,"printer":/\bprinter\b/,"monitor":/\b(?:computer monitor|monitor|display screen|computer display)\b/,"digital camera":/^(?!.*\b(?:lens|webcam)\b).*\b(?:digital camera|camera|dslr|mirrorless)\b/,"tablet":/\b(?:tablet|tablet computer)\b/,"microphone":/\bmicrophone\b/,"synthesizer":/\b(?:synthesizer|synthesiser|synth)\b/,"camera lens":/\b(?:camera lens|lens)\b/,"laptop":/\b(?:laptop|notebook computer)\b/});
Object.assign(types,{"circular saw":/\bcircular saw\b/,"reciprocating saw":/\b(?:reciprocating saw|sawzall)\b/,"jigsaw":/\b(?:jigsaw|jig saw)\b/,"mitre saw":/\b(?:mitre|miter|chop) saw\b/,"belt sander":/\bbelt sander\b/,"orbital sander":/\borbital sander\b/,"grinder":/\b(?:angle grinder|grinder|grinding machine)\b/,"impact wrench":/\bimpact wrench\b/,"power screwdriver":/\b(?:electric|cordless|powered|power) screwdriver\b/});
Object.assign(types,{"car model":/\b(?:car|automobile|passenger vehicle|hatchback|saloon|sedan|coupe|convertible|suv|estate car|sports car|mpv)\b/});
Object.assign(types,{"mobile phone":/\b(?:mobile phone|cell phone|cellphone|smartphone|feature phone|flip phone|button phone)\b/,"television":/^(?!.*\b(?:remote|controller|stand|mount|replacement|screen protector)\b).*\b(?:television|tv set|smart tv|tv)\b/});
Object.assign(types,{
 "ball bearing":/\b(?:ball bearing|deep groove bearing)\b/,
 "circulation pump":/\b(?:circulation|circulating|circulator)\s*pump\b|\bcirculator\b/,
 "dishwasher":/\bdishwasher\b/,
 "electrical contactor":/\bcontactor\b/,
 "inductive proximity sensor":/\b(?:proximity sensor|inductive sensor|proximity switch)\b/,
 "industrial electric motor":/\b(?:electric motor|industrial motor|induction motor|ac motor)\b/,
 "motor circuit breaker":/\b(?:motor circuit breaker|motor protection circuit breaker|manual motor starter)\b/,
 "motorcycle oil filter":/\b(?:motorcycle|motorbike|bike|scooter)\b.*\boil filter\b|\boil filter\b.*\b(?:motorcycle|motorbike|bike|scooter)\b/,
 "vehicle air filter":/\bair filter\b/,
 "vehicle fuel filter":/\bfuel filter\b/,
 "vehicle oil filter":/\boil filter\b/,
 "vehicle wiper blade":/\bwiper blades?\b/,
 "washing machine":/\bwashing machine\b/
});
Object.assign(types,{
 "kettle":/\b(?:electric kettle|kettle)\b/,
 "toaster":/\btoaster\b(?!\s+oven\b)/,
 "microwave":/\bmicrowave\b/,
 "vacuum cleaner":/\b(?:vacuum cleaner|robot vacuum|cordless vacuum|hoover)\b/,
 "air fryer":/\bair fryer\b/,
 "fridge freezer":/\b(?:fridge freezer|refrigerator freezer|fridge with freezer|refrigerator with freezer)\b/,
 "tumble dryer":/\b(?:tumble dryer|clothes dryer)\b/,
 "oven":/^(?!.*\b(?:microwave|toaster)\b).*\boven\b/,
 "induction hob":/\b(?:induction hob|induction cooktop)\b/,
 "hand mixer":/\b(?:hand mixer|electric whisk)\b/,
 "blender":/\b(?:blender|liquidiser|liquidizer)\b/,
 "coffee machine":/\b(?:coffee machine|coffee maker|espresso machine|hot drinks machine|tassimo)\b/,
 "coffee grinder":/\bcoffee grinder\b/,
 "electric shaver":/\b(?:electric shaver|electric razor|shaver)\b/,
 "hair dryer":/\b(?:hair dryer|hairdryer|blow dryer)\b/,
 "steam iron":/\b(?:steam iron|clothes iron|garment iron)\b/
});
Object.assign(types,{
 "freezer":/^(?!.*\b(?:fridge|refrigerator)\b).*\b(?:freezer|chest freezer|upright freezer)\b/,
 "air conditioner":/\b(?:air conditioner|air conditioning unit|window ac|portable ac)\b/,
 "air purifier":/\b(?:air purifier|air cleaner)\b/,
 "dehumidifier":/\bdehumidifier\b/,
 "ceiling fan":/\bceiling fan\b/,
 "ventilating fan":/\b(?:ventilating fan|ventilation fan|extractor fan|exhaust fan|bathroom fan)\b/,
 "uninterruptible power supply":/\b(?:uninterruptible power supply|ups battery backup|ups power supply|ups unit)\b/
});
const requiresPrinted=row=>/^(vehicle |motorcycle |industrial |ball bearing$|circulation pump$|inductive proximity sensor$|electrical contactor$|motor circuit breaker$)/.test(row.type);
const carBadge=row=>row.type==="car model"&&row.codeOrigin==="vehicle model label";
const carPart=/\b(?:parts?|accessories|toy|miniature|die cast|diecast|scale model|model car|replica|engine|gearbox|transmission|bumper|wheel|tyre|tire|badge|emblem|key|manual|brochure|poster|photograph|picture|headlamp|headlight|taillight|tail light|grille|door|bonnet|windscreen|windshield|brake|filter|sensor|turbocharger|alternator|battery|mirror|seat cover)\b/;
const external=row=>row.sourcePolicy==="external-ocr-only"||String(row.source||"").startsWith("https://www.wikidata.org/");
const externalAccessory=v=>/\b(?:case|cover|skin|cable|adapter|adaptor|receiver|stand|mount|keycaps?|mouse\s*(?:pad|mat)|mousepad|screen protector|replacement|parts?|spare|battery|blades?|drill bits?|grinding discs?|sanding pads?|socket sets?|attachments?)\b/.test(norm(v).split(/\b(?:with|including|and its)\b/)[0]);
const accessory=/\b(?:replacement|compatible|spare|strap|band|charging case|charger|dock|brush head|cartridge|screen protector|shell|skin|manual|packaging|box|replica|toy)\b/;
function isAccessory(v){return accessory.test(norm(v).split(/\b(?:with|including|and its)\b/)[0]);}
function conflict(v){return /\b(?:mixed photos|different objects|different items|model conflict|conflicting model|brand conflict|conflicting manufacturer|manufacturer disagreement|brand disagreement)\b/.test(norm(v));}
function codeIn(text,code){
 // A joined prefix or suffix can denote another product. Treat punctuation
 // before whitespace as a boundary, but never truncate a longer identifier.
 const key=norm(code);
 if(!key)return false;
 const escaped=key.split(" ").join("[ ._,+/-]*");
 const raw=String(text).normalize("NFKC").replace(/[\u2010-\u2015\u2212]/g,"-");
 return new RegExp("(?<![a-z0-9])(?<![a-z0-9][._/-]+)"+escaped+"(?![a-z0-9]|[._/-]+[a-z0-9]|,[0-9])","i").test(raw);
}
function plainEvidence(v){
 // Number abbreviations on printed labels are not negations.
 const text=norm(String(v).replace(/\b(model|part|serial|item|product|type|cat|ref)\s+no[.:#]+(?=\s*[a-z0-9])/gi,"$1 number "));
 return !/\b(?:not|no|without|missing|unclear|possibly|maybe|unreadable|compatible|replacement|replica|different|conflict)\b/.test(text);
}

// Only expose reviewed exact-model reference metadata on a same-photo printed identity.
export function catalogueReference(row,printed){
 const x=row?.referenceImage;
 if(!printed||!x||x.match!=="exact-model"||!["CC0-1.0","CC-BY-4.0","CC-BY-SA-4.0","public-domain"].includes(x.licence)||!/^\d{4}-\d{2}-\d{2}$/.test(x.checked)||typeof x.credit!=="string"||!x.credit.trim()||x.credit.length>200)return null;
 try{
  const source=new URL(x.source),img=new URL(x.url),rights=new URL(x.licenceEvidence);
  if([source,img,rights].some(u=>u.protocol!=="https:"||u.username||u.password||u.port)||source.hostname!=="commons.wikimedia.org"||!/^\/wiki\/File:/.test(source.pathname)||!["upload.wikimedia.org","thumb.wikimedia.org"].includes(img.hostname)||!["commons.wikimedia.org","creativecommons.org"].includes(rights.hostname))return null;
  const title=decodeURIComponent(source.pathname.slice(11)).replace(/_/g," ");
  if(!row.codes.some(code=>codeIn(title,code))||!contains(title,row.brand))return null;
  return {source:x.source,url:x.url,credit:x.credit,licence:x.licence,licenceEvidence:x.licenceEvidence,checked:x.checked,match:x.match,codes:row.codes.slice(0,20)};
 }catch{return null;}
}

// Source-backed specifications describe the catalogue candidate, not the photographed item's condition.
export function catalogueTechnical(row,printed){
 if(!printed||!row?.specifications||typeof row.specifications!=="object"||Array.isArray(row.specifications))return null;
 try{
  const u=new URL(row.specificationSource);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!(approvedHosts.has(u.hostname)||["www.nikon.com","imaging.nikon.com"].includes(u.hostname)))return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(row.checked))return null;
  const entries=Object.entries(row.specifications).filter(([k,v])=>/^[\w .()/%-]{1,80}$/.test(k)&&(typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&v.trim()&&v.length<=160&&!/[\x00-\x1f<>]/.test(v))).slice(0,12);
  return entries.length?{source:u.href,checked:row.checked,fields:entries.map(([label,value])=>({label,value:String(value)}))}:null;
 }catch{return null;}
}

// Exact catalogue model-number evidence is separate from AI confidence,
// authenticity, condition, variant, vehicle fitment and whole-item verification.
export function verifiedCatalogueModel(row,result,byPhoto,printed,index){
 if(!row||!printed||result.is_vehicle_part===true&&row.type==='car model'||carBadge(row))return null;
 if(/\b(?:mixed|different|conflicting|conflict|mismatch|disagree|ambiguous|unreadable|unclear)\b/.test(norm([result.warning,result.exact_match_evidence,result.identifying_clues].join(' '))))return null;
 const codes=[...new Map(row.codes.map(c=>[codeKey(c),c])).values()].filter(c=>codeKey(c).length>=4&&/[a-z]/i.test(c)&&/\d/.test(c)&&index.get(codeKey(c))?.size===1&&[...byPhoto.values()].some(text=>contains(text,row.brand)&&codeIn(text,c)&&plainEvidence(text)));
 if(codes.length!==1)return null;
 const code=codes[0];
 // A labelled model must not contradict a different model name or part number.
 const consistent=value=>!known(value)||[row.name,code,...row.aliases].some(x=>norm(x)===norm(value)||codeKey(x)===codeKey(value));
 if(!consistent(result.model)||!consistent(result.model_number)||!consistent(result.reported_model_code)||!consistent(result.part_number))return null;
 let authority='source-record';
 try{
  const u=new URL(row.source);
  if(u.protocol!=='https:'||u.username||u.password||u.port||!approvedHosts.has(u.hostname))return null;
  if(u.hostname==='data.energystar.gov'&&row.sourceLicense==='EPA open data'&&row.codeOrigin==='model number'&&validCatalogueRow(row,norm(row.brand)))authority='official-model-number';
  else if(!external(row)&&['www.samsung.com','www.playstation.com','www.bosch-diy.com','www.bosch-professional.com','www.ia.omron.com','www.abb.com','www.se.com','www.skf.com','www.mann-filter.com','www.lg.com','wilo.com','ap-ecat.boschaftermarket.com','av.jpn.support.panasonic.com','www.bosch-home.co.uk','www.philips.co.uk'].includes(u.hostname)&&validCatalogueRow(row,norm(row.brand)))authority='manufacturer-catalogue';
  else if(u.hostname==='www.wikidata.org'&&row.sourceLicense==='CC0-1.0'&&validCatalogueRow(row,norm(row.brand)))authority='community-catalogue';
  else return null;
 }catch{return null;}
 return {status:authority==='community-catalogue'?'printed-code-source-match':'exact-catalogue-model',authority,code,model:row.name,source:row.source,scope:'Model designation only; not proof of variant, authenticity, condition or fitment.'};
}

export function lookupCatalogue(result,rawOcr=[],products=PRODUCTS){
 const regularProducts=products.filter(row=>!carBadge(row));
 const codeIndex=buildCodeIndex(regularProducts);
 if(!result||result.user_correction||result.user_confirmed_result||isAccessory(result.object)||conflict([result.warning,result.exact_match_evidence,result.identifying_clues].join(" ")))return null;
 const brand=result.brand;
 if(!known(brand))return null;
 const context=norm(result.object);
 const eligible=regularProducts.filter(row=>norm(row.brand)===norm(brand)&&types[row.type]?.test(context)&&(!external(row)||!externalAccessory(context)));
 const byPhoto=new Map();
 for(const e of Array.isArray(rawOcr)?rawOcr:[]){
  if(!Number.isInteger(e?.photoIndex)||e.photoIndex<0||e.photoIndex>14||typeof e.text!=="string")continue;
  byPhoto.set(e.photoIndex,(byPhoto.get(e.photoIndex)||"")+" "+e.text.slice(0,1800));
 }
 // Vehicle labels are not electronic part numbers and never participate in ordinary product matching.
 if(types["car model"].test(norm([result.object,result.category].join(" ")))){
  const vehicleContext=norm([result.object,result.category].join(" "));
  if(result.is_vehicle_part===true||carPart.test(vehicleContext)||isAccessory(vehicleContext))return null;
  const possible=products.filter(row=>carBadge(row)&&norm(row.brand)===norm(brand));
  const matches=possible.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>contains(text,row.brand)&&contains(text,code)&&plainEvidence(text))));
  if(matches.length!==1)return null;
  const row=matches[0],reportedName=String(result.model||""),reportedNumber=String(result.model_number||"");
  const agrees=value=>!known(value)||norm(value)===norm(row.name)||row.codes.some(code=>norm(value)===norm(code));
  if(!agrees(reportedName)||!agrees(reportedNumber))return null;
  return {id:row.id,brand:row.brand,name:row.name,type:row.type,source:row.source,checked:row.checked,basis:"same-photo manufacturer and model badge; vehicle family only, not year, trim, VIN or part fitment",level:"candidate",imageRights:row.imageRights};
 }
 if(!eligible.length)return null;
 const observed=regularProducts.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code))));
 if(observed.length>1||observed.some(row=>!eligible.includes(row)))return null;
 const printed=eligible.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code)&&contains(text,row.brand)&&plainEvidence(text))));
 const model=String(result.model_number||"");
 const owners=known(model)?codeIndex.get(codeKey(model)):null;
 const reported=owners?.size===1?[...owners][0]:null;
 if(printed.length===1&&known(model)&&(!reported||reported!==printed[0]))return null;
 const named=eligible.filter(row=>row.aliases.some(a=>norm(a)===norm(result.model)));
 if(printed.length===1&&named.length&&!named.includes(printed[0]))return null;
 // A catalogue record is a candidate, not proof that this photographed item is genuine or exact.
 let row=null,basis="";
 if(printed.length===1){row=printed[0];basis=external(row)?(String(row.source).startsWith("https://data.energystar.gov/")?"same-photo brand and model number; ENERGY STAR source lead":row.codeOrigin==="model label"?"same-photo brand and model label; Wikidata source lead":"same-photo brand and code; Wikidata source lead"):"same-photo brand and catalogue code";}
 else if(["likely","exact"].includes(result.exact_match_status)&&reported&&!external(reported)&&eligible.includes(reported)&&(!observed.length||observed[0]===reported)){row=reported;basis="reported model code (not independently confirmed)";}
 else if(["likely","exact"].includes(result.exact_match_status)&&!known(model)&&named.length===1&&!external(named[0])&&!observed.length){row=named[0];basis="reported model name (not independently confirmed)";}
 else if(!known(model)&&!known(result.model)&&!observed.length){
   const clues=[result.object,result.variant,result.identifying_clues].join(" ");
   const visual=eligible.filter(x=>!external(x)&&x.features?.length&&x.features.every(group=>group.some(f=>contains(clues,f)))&&plainEvidence(clues)&&!/\b(?:junior|kids|children|child|io)\b/.test(norm(clues)));
   if(visual.length===1){row=visual[0];basis="reported design features (family lead only)";}
 }
 if(row&&requiresPrinted(row)&&printed.length!==1)return null;
 const modelVerification=verifiedCatalogueModel(row,result,byPhoto,printed.length===1,codeIndex);
 const referenceImage=catalogueReference(row,printed.length===1),technical=catalogueTechnical(row,printed.length===1);
 return row?{id:row.id,brand:row.brand,name:row.name,type:row.type,source:row.source,checked:row.checked,basis,level:"candidate",imageRights:row.imageRights,...(referenceImage?{referenceImage}:{}),...(technical?{technical}:{}),...(modelVerification?{modelVerification}:{})}:null;
}
export function withCatalogue(result,ocr,products=PRODUCTS){
 const candidate=lookupCatalogue(result,ocr,products);
 return {...result,catalogue_match:candidate,catalogue_revision:"2026-12-17.2"};
}

const approvedHosts=new Set(["www.samsung.com","digprjsurvey.amazon.com","www.playstation.com","gshock.casio.com","www.electricteeth.com","www.plumbworld.co.uk","www.bosch-diy.com","www.wikidata.org","www.ia.omron.com","www.bosch-home.co.uk","av.jpn.support.panasonic.com","www.bosch-professional.com","www.lg.com","www.skf.com","www.philips.co.uk","www.home-appliances.philips","www.hiflofiltro.com","www.abb.com","www.se.com","ap-ecat.boschaftermarket.com","www.mann-filter.com","wilo.com","data.energystar.gov"]);
export function validCatalogueRow(r,brand){
 try{const u=new URL(r.source);return /^[a-z0-9-]{3,100}$/.test(r.id)&&norm(r.brand)===brand&&typeof r.name==="string"&&r.name.length<=160&&Object.hasOwn(types,r.type)&&Array.isArray(r.codes)&&r.codes.length<=20&&r.codes.every(x=>typeof x==="string"&&x.length<=80&&codeKey(x).length>=4)&&Array.isArray(r.aliases)&&r.aliases.length<=30&&r.aliases.every(x=>typeof x==="string"&&x.length<=160)&&(!r.features||Array.isArray(r.features)&&r.features.length<=10&&r.features.every(g=>Array.isArray(g)&&g.length<=20&&g.every(x=>typeof x==="string"&&x.length<=120)))&&u.protocol==="https:"&&!u.username&&!u.password&&approvedHosts.has(u.hostname)&&(u.hostname!=="www.wikidata.org"||(/^\/wiki\/Q[1-9]\d*$/.test(u.pathname)&&!u.search&&!u.hash&&r.sourcePolicy==="external-ocr-only"&&r.sourceLicense==="CC0-1.0"&&r.aliases.length===0&&!r.features))&&(u.hostname!=="data.energystar.gov"||(!u.port&&!u.search&&!u.hash&&r.sourcePolicy==="external-ocr-only"&&r.sourceLicense==="EPA open data"&&r.codeOrigin==="model number"&&r.aliases.length===0&&!r.features&&r.codes.length===1&&/^[A-Za-z0-9][A-Za-z0-9._/-]{3,59}$/.test(r.codes[0])&&/[a-z]/i.test(r.codes[0])&&/\d/.test(r.codes[0])&&({"monitor":"qbg3-d468","washing machine":"bghd-e2wd","tumble dryer":"t9u7-4d2j","television":"pd96-rr3d","printer":"t2v6-g4nf","fridge freezer":"p5st-her9","dishwasher":"q8py-6w3f","freezer":"8t9c-g3tn","air conditioner":"5xn2-dv4h","air purifier":"gaa3-swy6","dehumidifier":"mgiu-hu4z","ceiling fan":"2te3-nmxp","ventilating fan":"8dv7-nngq","uninterruptible power supply":"ifxy-2uty"})[r.type]===u.pathname.slice(3)&&u.pathname.startsWith("/d/")&&r.id.startsWith("epa-"+u.pathname.slice(3)+"-")&&/^epa-[a-z0-9]{4}-[a-z0-9]{4}-\d{5,12}$/.test(r.id)))&&(r.type!=="car model"||(r.codeOrigin==="vehicle model label"&&r.sourcePolicy==="external-ocr-only"&&r.codes.length===1&&norm(r.codes[0]).length>=4))&&r.imageRights==="link-only"&&/^\d{4}-\d{2}-\d{2}$/.test(r.checked);}catch{return false;}
}
export async function withCatalogueFromStore(result,ocr,{url,key,fetcher=globalThis.fetch}={}){
 const brand=norm(result?.brand);
 if(!known(brand)||brand.length>100||!url||!key)return withCatalogue(result,ocr);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),800);
 try{
  const endpoint=new URL("/rest/v1/od_preview_catalogue_v1",url);
  if(endpoint.protocol!=="https:")return withCatalogue(result,ocr);
  endpoint.searchParams.set("select","record");endpoint.searchParams.set("brand_key","eq."+(brand==="mann filter"?"mann-filter":brand));endpoint.searchParams.set("limit","251");
  const res=await fetcher(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key},signal:controller.signal});
  if(!res.ok)return withCatalogue(result,ocr);
  const rows=await res.json();
  if(!Array.isArray(rows)||!rows.length||rows.length>250||!rows.every(x=>validCatalogueRow(x.record,brand)))return withCatalogue(result,ocr);
  const records=rows.map(x=>x.record);
  const products=[...PRODUCTS.filter(x=>norm(x.brand)!==brand),...records];
  return {...withCatalogue(result,ocr,products),catalogue_store:"database"};
 }catch{return withCatalogue(result,ocr);}
 finally{clearTimeout(timer);}
}
// Only normalized, hashed code candidates leave the edge process; no photos or raw OCR are sent to the lookup.
export async function catalogueCodeHashes(ocr){
 const byPhoto=new Map();
 for(const e of Array.isArray(ocr)?ocr:[]){
  if(!Number.isInteger(e?.photoIndex)||e.photoIndex<0||e.photoIndex>14||typeof e.text!=="string")continue;
  byPhoto.set(e.photoIndex,(byPhoto.get(e.photoIndex)||"")+" "+e.text.slice(0,1800));
 }
 const keys=new Set();
 for(const text of byPhoto.values()){
  const words=norm(text).split(" ").filter(Boolean);
  for(let i=0;i<words.length;i++){
   let k="";
   for(let j=i;j<Math.min(words.length,i+8);j++){
    k+=words[j];if(k.length>80)break;
    if(k.length>=4&&/[a-z]/.test(k)&&/\d/.test(k))keys.add(k);
    if(keys.size>1024)return null;
   }
  }
 }
 const encoder=new TextEncoder();
 return Promise.all([...keys].map(async k=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(k))),b=>b.toString(16).padStart(2,"0")).join("")));
}
export async function withIndexedCatalogue(result,ocr,{url,key,fetcher=globalThis.fetch}={}){
 const brand=norm(result?.brand);
 if(!known(brand)||brand.length>100||!url||!key)return withCatalogue(result,ocr);
 let hashes;
 try{hashes=await catalogueCodeHashes(ocr);}catch{return withCatalogueFromStore(result,ocr,{url,key,fetcher});}
 // Preserve the bounded brand lookup for unusually dense OCR rather than truncate evidence.
 if(hashes===null||brand==="mann filter")return withCatalogueFromStore(result,ocr,{url,key,fetcher});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),800);
 try{
  const endpoint=new URL("/rest/v1/rpc/od_preview_catalogue_find_v2",url);
  if(endpoint.protocol!=="https:")return withCatalogue(result,ocr);
  const res=await fetcher(endpoint,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_brand:brand,p_hashes:hashes}),signal:controller.signal});
  if(!res.ok)return withCatalogue(result,ocr);
  const rows=await res.json();
  if(!Array.isArray(rows)||rows.length>250||!rows.every(x=>validCatalogueRow(x.record,brand)))return withCatalogue(result,ocr);
  const records=rows.map(x=>x.record);
  const ids=new Set(records.map(r=>r.id));
  // Keep the original curated fallback for records absent from a sparse response, plus competing seed brands.
  const products=[...PRODUCTS.filter(x=>!ids.has(x.id)),...records];
  return {...withCatalogue(result,ocr,products),catalogue_store:"indexed_database"};
 }catch{return withCatalogue(result,ocr);}
 finally{clearTimeout(timer);}
}
export function withPreviewCatalogue(result,ocr){
 return withIndexedCatalogue(result,ocr,{url:Deno.env.get("SUPABASE_URL"),key:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")});
}
