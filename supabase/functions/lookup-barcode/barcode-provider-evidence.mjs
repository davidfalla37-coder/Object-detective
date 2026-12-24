// Provider evidence rules for all scanner clients. No network or paid calls.
const KEYS=["gtin","ean","upc","barcode","gtin13","gtin14","ean13","upcA"];
const clean=v=>typeof v==="string"||typeof v==="number"?String(v).replace(/[-\s]/g,""):"";
export function validBarcodeGtin(code){
  if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code))return false;
  const digits=[...code].map(Number),check=digits.pop();
  const sum=digits.reverse().reduce((s,n,i)=>s+n*(i%2===0?3:1),0);
  return (10-sum%10)%10===check;
}
export function validIsbn10(code){
  if(!/^\d{9}[\dX]$/.test(code))return false;
  return [...code].reduce((s,c,i)=>s+(c==="X"?10:Number(c))*(10-i),0)%11===0;
}
export function expandVerifiedUpcE(value){
  if(!/^[01]\d{7}$/.test(value))return null;
  const [ns,a,b,c,d,e,last,check]=value;
  let body;
  if("012".includes(last))body=ns+a+b+last+"0000"+c+d+e;
  else if(last==="3")body=ns+a+b+c+"00000"+d+e;
  else if(last==="4")body=ns+a+b+c+d+"00000"+e;
  else body=ns+a+b+c+d+e+"0000"+last;
  const upc=body+check;
  return validBarcodeGtin(upc)?upc:null;
}
const pick=(records,keys)=>{
  for(const r of records)for(const k of keys){
    const v=r[k];if(typeof v==="string"&&v.trim())return v.trim();
    if(typeof v==="number"&&Number.isFinite(v))return String(v);
  }
  return "";
};
const norm=v=>String(v).normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g,"");
export function verifiedProductGuru(data,gtin){
  if(!validBarcodeGtin(gtin)||!data||typeof data!=="object"||
    data.found===false||/not[_ ]found/i.test(String(data.status||data.error||"")))return null;
  const records=[],seen=new Set();
  function visit(v,depth){
    if(!v||typeof v!=="object"||depth>3||seen.has(v))return;
    seen.add(v);
    if(Array.isArray(v)){for(const item of v.slice(0,10))visit(item,depth+1);return;}
    records.push(v);
    for(const k of ["product","item","result","data","items","products","results"])visit(v[k],depth+1);
  }
  visit(data,0);
  const expected=gtin.padStart(14,"0"),matches=[];
  for(const record of records){
    if(record.found===false||/not[_ ]found/i.test(String(record.status||record.error||"")))continue;
    const attrs=record.attributes&&typeof record.attributes==="object"&&!Array.isArray(record.attributes)?record.attributes:null;
    const sameRecord=attrs?[record,attrs]:[record];
    const codes=sameRecord.flatMap(r=>KEYS.flatMap(k=>r[k]==null||r[k]===""?[]:[clean(r[k])]));
    // A request echo in an outer envelope is not evidence for a child title.
    // Every explicit barcode on the actual named record must be equivalent.
    if(!codes.length||codes.some(code=>!validBarcodeGtin(code)||code.padStart(14,"0")!==expected))continue;
    const name=pick(sameRecord,["name","title","product_name","productName","display_name","label"]);
    if(!name)continue;
    const brand=pick(sameRecord,["brand","brands","manufacturer","maker","brand_name"]);
    const category=pick(sameRecord,["category","categories","product_type","type","family"]);
    const model=pick(sameRecord,["model","model_number","mpn","manufacturer_part_number"]);
    const score=pick(sameRecord,["certaScore","certa_score","confidence","confidence_score"]);
    matches.push({name,brand,category,model,score});
  }
  if(!matches.length||new Set(matches.map(r=>norm(r.name))).size!==1||new Set(matches.map(r=>norm(r.brand)).filter(Boolean)).size>1||new Set(matches.map(r=>norm(r.model)).filter(Boolean)).size>1)return null;
  const m=matches[0],numericScore=m.score&&Number.isFinite(Number(m.score))?Number(m.score):null;
  return {found:true,product:{name:m.name,brand:m.brand,type:[m.category,m.model&&m.model!==m.name?"Model "+m.model:""].filter(Boolean).join(" · "),quantity:""},
    source:"ProductGuru",sourceUrl:"https://myproduct.guru/p/"+encodeURIComponent(gtin),
    ...(numericScore!==null?{sourceConfidence:numericScore}:{}),
    disclaimer:"Barcode catalogue match from ProductGuru. Compare the brand, model and physical item before relying on it; a barcode match does not prove authenticity."};
}


// Existing production-only provider: use its documented barcode_number, not
// the request echo, first product, image, price, or fuzzy name.
export function verifiedCommercialBarcode(data,gtin){
  if(!validBarcodeGtin(gtin)||!Array.isArray(data?.products))return null;
  const expected=gtin.padStart(14,"0");
  const rows=data.products.slice(0,10).filter(r=>{
    const code=clean(r?.barcode_number);
    return validBarcodeGtin(code)&&code.padStart(14,"0")===expected;
  }).map(r=>({
    name:pick([r],["title","product_name","name"]),
    brand:pick([r],["brand","manufacturer"]),
    model:pick([r],["model","mpn"]),
    category:pick([r],["category"])
  })).filter(r=>r.name);
  if(!rows.length||new Set(rows.map(r=>norm(r.name))).size!==1||
     new Set(rows.map(r=>norm(r.brand)).filter(Boolean)).size>1||
     new Set(rows.map(r=>norm(r.model)).filter(Boolean)).size>1)return null;
  const m=rows[0];
  return {found:true,product:{name:m.name,brand:m.brand,type:[m.category,m.model&&m.model!==m.name?"Model "+m.model:""].filter(Boolean).join(" · "),quantity:""},
    source:"Barcode Lookup",sourceUrl:"https://www.barcodelookup.com/",
    disclaimer:"Commercial catalogue match. Verify the barcode, model and physical item."};
}
