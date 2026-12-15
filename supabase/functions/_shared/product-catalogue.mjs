import { PRODUCTS } from "./product-catalogue-data.mjs";
const norm=v=>String(v??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const contains=(v,p)=>(" "+norm(v)+" ").includes(" "+norm(p)+" ");
const known=v=>!!norm(v)&&! /^(unknown|not confirmed|unconfirmed|none)( |$)/.test(norm(v));
const codeKey=v=>norm(v).replace(/ /g,"");
const codeIndex=new Map();
for(const row of PRODUCTS)for(const code of row.codes){
 const key=codeKey(code);if(codeIndex.has(key))throw Error("duplicate catalogue code: "+code);codeIndex.set(key,row);
}
const types={"wireless earbuds":/\b(?:earbuds?|buds[23]|earphones?)\b/,"remote control":/\bremote\b/,"game controller":/\b(?:controller|gamepad)\b/,"wristwatch":/\b(?:watch|wristwatch)\b/,"electric toothbrush":/\btoothbrush\b/,"bath mixer tap":/\b(?:bath|bathtub)\b.*\b(?:mixer|tap|faucet|filler)\b/};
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
export function lookupCatalogue(result,rawOcr=[]){
 if(!result||result.user_correction||result.user_confirmed_result||isAccessory(result.object)||conflict([result.warning,result.exact_match_evidence,result.identifying_clues].join(" ")))return null;
 const brand=result.brand;
 if(!known(brand))return null;
 const context=norm(result.object);
 const eligible=PRODUCTS.filter(row=>norm(row.brand)===norm(brand)&&types[row.type]?.test(context));
 if(!eligible.length)return null;
 const byPhoto=new Map();
 for(const e of Array.isArray(rawOcr)?rawOcr:[]){
  if(!Number.isInteger(e?.photoIndex)||e.photoIndex<0||e.photoIndex>14||typeof e.text!=="string")continue;
  byPhoto.set(e.photoIndex,(byPhoto.get(e.photoIndex)||"")+" "+e.text.slice(0,1800));
 }
 const observed=PRODUCTS.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code))));
 if(observed.length>1||observed.some(row=>!eligible.includes(row)))return null;
 const printed=eligible.filter(row=>row.codes.some(code=>[...byPhoto.values()].some(text=>codeIn(text,code)&&contains(text,row.brand)&&plainEvidence(text))));
 const model=String(result.model_number||"");
 const reported=known(model)?codeIndex.get(codeKey(model)):null;
 if(printed.length===1&&reported&&reported!==printed[0])return null;
 const named=eligible.filter(row=>row.aliases.some(a=>norm(a)===norm(result.model)));
 // A catalogue record is a candidate, not proof that this photographed item is genuine or exact.
 let row=null,basis="";
 if(printed.length===1){row=printed[0];basis="same-photo brand and catalogue code";}
 else if(["likely","exact"].includes(result.exact_match_status)&&reported&&eligible.includes(reported)&&(!observed.length||observed[0]===reported)){row=reported;basis="reported model code (not independently confirmed)";}
 else if(["likely","exact"].includes(result.exact_match_status)&&named.length===1&&!observed.length){row=named[0];basis="reported model name (not independently confirmed)";}
 else if(!known(model)&&!known(result.model)&&!observed.length){
   const clues=[result.object,result.variant,result.identifying_clues].join(" ");
   const visual=eligible.filter(x=>x.features?.length&&x.features.every(group=>group.some(f=>contains(clues,f)))&&plainEvidence(clues)&&!/\b(?:junior|kids|children|child|io)\b/.test(norm(clues)));
   if(visual.length===1){row=visual[0];basis="reported design features (family lead only)";}
 }
 return row?{id:row.id,brand:row.brand,name:row.name,type:row.type,source:row.source,checked:row.checked,basis,level:"candidate",imageRights:row.imageRights}:null;
}
export function withCatalogue(result,ocr){
 const candidate=lookupCatalogue(result,ocr);
 return {...result,catalogue_match:candidate,catalogue_revision:"2026-12-15.1"};
}
