import { PRODUCTS } from "./product-catalogue-data.mjs";
const norm=v=>String(v??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const contains=(v,p)=>(" "+norm(v)+" ").includes(" "+norm(p)+" ");
const known=v=>!!norm(v)&&! /^(unknown|not confirmed|unconfirmed|none)( |$)/.test(norm(v));
const codeKey=v=>norm(v).replace(/ /g,"");
function buildCodeIndex(products){const index=new Map();for(const row of products)for(const code of row.codes){const key=codeKey(code);if(index.has(key)&&index.get(key)!==row)index.set(key,null);else index.set(key,row);}return index;}
const types={"wireless earbuds":/\b(?:earbuds?|buds[23]|earphones?)\b/,"remote control":/\bremote\b/,"game controller":/\b(?:controller|gamepad)\b/,"wristwatch":/\b(?:watch|wristwatch)\b/,"electric toothbrush":/\btoothbrush\b/,"drill":/\bdrill\b/,"bath mixer tap":/\b(?:bath|bathtub)\b.*\b(?:mixer|tap|faucet|filler)\b/};
Object.assign(types,{
 "ball bearing":/\b(?:ball bearing|deep groove bearing)\b/,
 "calculator":/\bcalculator\b/,
 "camera lens":/\b(?:camera lens|photographic lens|zoom lens)\b/,
 "car model":/\b(?:car|automobile|vehicle|hatchback|saloon|sedan|coupe|suv|estate)\b/,
 "belt sander":/\bbelt sander\b/,
 "circular saw":/\bcircular saw\b/,
 "circulation pump":/\b(?:circulation|circulating|circulator)\s*pump\b|\bcirculator\b/,
 "computer keyboard":/\bkeyboard\b/,
 "computer mouse":/\bmouse\b/,
 "digital camera":/\b(?:digital camera|camera|dslr|mirrorless)\b/,
 "dishwasher":/\bdishwasher\b/,
 "electrical contactor":/\bcontactor\b/,
 "grinder":/\bgrinder\b/,
 "headphones":/\bheadphones?\b/,
 "impact wrench":/\bimpact wrench\b/,
 "inductive proximity sensor":/\b(?:proximity sensor|inductive sensor|proximity switch)\b/,
 "industrial electric motor":/\b(?:electric motor|industrial motor|induction motor|ac motor)\b/,
 "jigsaw":/\bjigsaw\b/,
 "laptop":/\b(?:laptop|notebook computer)\b/,
 "mitre saw":/\b(?:mitre|miter) saw\b/,
 "mobile phone":/\b(?:mobile phone|cell phone|smartphone|feature phone|handset)\b/,
 "monitor":/\b(?:computer monitor|monitor|display monitor)\b/,
 "motor circuit breaker":/\b(?:motor circuit breaker|motor protection circuit breaker|manual motor starter)\b/,
 "motorcycle oil filter":/\b(?:motorcycle|motorbike|bike|scooter)\b.*\boil filter\b|\boil filter\b.*\b(?:motorcycle|motorbike|bike|scooter)\b/,
 "orbital sander":/\borbital sander\b/,
 "power screwdriver":/\b(?:power|electric|cordless) screwdriver\b/,
 "printer":/\bprinter\b/,
 "reciprocating saw":/\breciprocating saw\b/,
 "smartphone":/\b(?:smartphone|mobile phone|cell phone)\b/,
 "tablet":/\btablet\b/,
 "television":/\b(?:television|tv)\b/,
 "vehicle air filter":/\bair filter\b/,
 "vehicle fuel filter":/\bfuel filter\b/,
 "vehicle oil filter":/\boil filter\b/,
 "vehicle wiper blade":/\bwiper blades?\b/,
 "washing machine":/\bwashing machine\b/,
 "webcam":/\bwebcam\b/
});
const accessory=/\b(?:replacement|compatible|spare|strap|band|charging case|charger|dock|brush head|cartridge|screen protector|shell|skin|manual|packaging|box|replica|toy)\b/;
function isAccessory(v){return accessory.test(norm(v).split(/\b(?:with|including|and its)\b/)[0]);}
function conflict(v){return /\b(?:mixed photos|different objects|different items|model conflict|conflicting model|brand conflict|conflicting manufacturer|manufacturer disagreement|brand disagreement)\b/.test(norm(v));}
function codeIn(text,code){
 const escaped=norm(code).split(" ").join("[^a-z0-9]*");
 return new RegExp("(?:^|[^a-z0-9])"+escaped+"(?:$|[^a-z0-9])","i").test(String(text));
}
function plainEvidence(v){
 const text=norm(v);
 return !/\b(?:not|no|without|missing|unclear|possibly|maybe|unreadable|compatible|replacement|replica|different|conflict)\b/.test(text);
}
export function lookupCatalogue(result,rawOcr=[],products=PRODUCTS){
 if(!result||result.user_correction||result.user_confirmed_result||isAccessory(result.object)||conflict([result.warning,result.exact_match_evidence,result.identifying_clues].join(" ")))return null;
 const brand=result.brand;
 if(!known(brand))return null;
 const context=norm(result.object);
 const eligible=products.filter(row=>norm(row.brand)===norm(brand)&&types[row.type]?.test(context));
 if(!eligible.length)return null;
 const codeIndex=buildCodeIndex(eligible);
 const requiresPrinted=row=>row.sourcePolicy==='external-ocr-only'||/^(vehicle |motorcycle |industrial |car model$|ball bearing$|circulation pump$|inductive proximity sensor$|electrical contactor$|motor circuit breaker$)/.test(row.type);
 const byPhoto=new Map();
 for(const e of Array.isArray(rawOcr)?rawOcr:[]){
  if(!Number.isInteger(e?.photoIndex)||e.photoIndex<0||e.photoIndex>14||typeof e.text!=="string")continue;
  byPhoto.set(e.photoIndex,(byPhoto.get(e.photoIndex)||"")+" "+e.text.slice(0,1800));
 }
 const observed=products.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code))));
 if(observed.length>1||observed.some(row=>!eligible.includes(row)))return null;
 const printed=eligible.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code)&&contains(text,row.brand)&&plainEvidence(text))));
 const model=String(result.model_number||"");
 const reported=known(model)?codeIndex.get(codeKey(model)):null;
 if(printed.length===1&&known(model)&&(!reported||reported!==printed[0]))return null;
 const named=eligible.filter(row=>row.aliases.some(a=>norm(a)===norm(result.model)));
 if(printed.length===1&&named.length&&!named.includes(printed[0]))return null;
 // A catalogue record is a candidate, not proof that this photographed item is genuine or exact.
 let row=null,basis="";
 if(printed.length===1){row=printed[0];basis="same-photo brand and catalogue code";}
 else if(["likely","exact"].includes(result.exact_match_status)&&reported&&eligible.includes(reported)&&(!observed.length||observed[0]===reported)){row=reported;basis="reported model code (not independently confirmed)";}
 else if(["likely","exact"].includes(result.exact_match_status)&&!known(model)&&named.length===1&&!observed.length){row=named[0];basis="reported model name (not independently confirmed)";}
 else if(!known(model)&&!known(result.model)&&!observed.length){
   const clues=[result.object,result.variant,result.identifying_clues].join(" ");
   const visual=eligible.filter(x=>x.features?.length&&x.features.every(group=>group.some(f=>contains(clues,f)))&&plainEvidence(clues)&&!/\b(?:junior|kids|children|child|io)\b/.test(norm(clues)));
   if(visual.length===1){row=visual[0];basis="reported design features (family lead only)";}
 }
 if(row&&requiresPrinted(row)&&printed.length!==1)return null;
 return row?{id:row.id,brand:row.brand,name:row.name,type:row.type,source:row.source,checked:row.checked,basis,level:"candidate",imageRights:row.imageRights}:null;
}
export function withCatalogue(result,ocr,products=PRODUCTS){
 const candidate=lookupCatalogue(result,ocr,products);
 return {...result,catalogue_match:candidate,catalogue_revision:"2026-12-15.3"};
}

const approvedHosts=new Set(["www.samsung.com","digprjsurvey.amazon.com","www.playstation.com","gshock.casio.com","www.electricteeth.com","www.plumbworld.co.uk","www.bosch-diy.com","www.wikidata.org","www.ia.omron.com","www.bosch-home.co.uk","av.jpn.support.panasonic.com","www.bosch-professional.com","www.lg.com","www.skf.com","www.philips.co.uk","www.hiflofiltro.com","www.abb.com","www.se.com","ap-ecat.boschaftermarket.com","www.mann-filter.com","wilo.com"]);
export function validCatalogueRow(r,brand){
 try{const u=new URL(r.source);return /^[a-z0-9-]{3,100}$/.test(r.id)&&norm(r.brand)===brand&&typeof r.name==="string"&&r.name.length<=160&&Object.hasOwn(types,r.type)&&Array.isArray(r.codes)&&r.codes.length<=20&&r.codes.every(x=>typeof x==="string"&&x.length<=80&&codeKey(x).length>=4)&&Array.isArray(r.aliases)&&r.aliases.length<=30&&r.aliases.every(x=>typeof x==="string"&&x.length<=160)&&(!r.features||Array.isArray(r.features)&&r.features.length<=10&&r.features.every(g=>Array.isArray(g)&&g.length<=20&&g.every(x=>typeof x==="string"&&x.length<=120)))&&u.protocol==="https:"&&!u.username&&!u.password&&approvedHosts.has(u.hostname)&&(u.hostname!=="www.wikidata.org"||(/^\/wiki\/Q[1-9][0-9]*$/.test(u.pathname)&&r.sourcePolicy==="external-ocr-only"&&r.sourceLicense==="CC0-1.0"))&&r.imageRights==="link-only"&&/^\d{4}-\d{2}-\d{2}$/.test(r.checked);}catch{return false;}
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
export function withPreviewCatalogue(result,ocr){
 return withCatalogueFromStore(result,ocr,{url:Deno.env.get("SUPABASE_URL"),key:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")});
}
