// Manually reviewed factual product identifiers, not copied pictures or medical
// advice. This extension is designed for bulk-reviewed exact-GTIN records.
import {validBarcodeGtin} from "./barcode-provider-evidence.mjs";
const recordRows=[{
  gtin:"5391513952746",
  product:{name:"Dioralyte Blackcurrant",brand:"Dioralyte",type:"Oral electrolyte powder",quantity:"6 sachets"},
  medicine:true,
  reviewedDate:"2026-12-22",
  evidence:[
    {gtin:"5391513952746",quantity:"6 sachets",source:"Savers",group:"A.S. Watson",url:"https://www.savers.co.uk/health-wellbeing/stomach-and-bowel/diarrhoea-treatments/dioralyte-dehydration-diarrhoea-relief-blackcurrant-6s/p/794099"},
    {gtin:"5391513952746",quantity:"6 sachets",source:"Superdrug",group:"A.S. Watson",url:"https://www.superdrug.com/health/digestive-health/diarrhoea-relief/dioralyte-diarrhoea-relief-rehydration-sachet-blackcurrant-6/p/794099"},
    {gtin:"5391513952746",quantity:"6 sachets",source:"Dermacia Pharmacy",group:"Dermacia Pharmacy",url:"https://www.dermaciapharmacy.co.uk/dioralyte-diarrhoea-relief-rehydration-sachet-blackcurrant-6"},
  ],
}];
const canonical=code=>typeof code==="string"&&validBarcodeGtin(code)?code.padStart(14,"0"):"";
const text=v=>typeof v==="string"&&!!v.trim()&&v.length<=180;
export function buildReviewedBarcodeIndex(rows){
  const index=new Map();
  for(const row of rows){
    const key=canonical(row?.gtin),p=row?.product,e=row?.evidence;
    if(!key||!p||!["name","brand","type","quantity"].every(k=>text(p[k]))||!/^\d{4}-\d{2}-\d{2}$/.test(row.reviewedDate||"")||!Array.isArray(e)||e.length<2||index.has(key))throw Error("Invalid or duplicate reviewed barcode record");
    const groups=new Set(),hosts=new Set();
    for(const hit of e){
      if(canonical(hit.gtin)!==key||hit.quantity!==p.quantity||!text(hit.source)||!text(hit.group))throw Error("Conflicting barcode or pack evidence");
      const u=new URL(hit.url);
      if(u.protocol!=="https:"||u.username||u.password||u.port||u.pathname==="/")throw Error("Invalid product evidence URL");
      groups.add(hit.group);hosts.add(u.hostname.toLowerCase().replace(/^www\./,""));
    }
    if(groups.size<2||hosts.size<2)throw Error("Two independent source groups required");
    index.set(key,{found:true,product:{name:p.name,brand:p.brand,type:p.type,quantity:p.quantity},
      source:e[0].source+" (reviewed exact barcode)",sourceUrl:e[0].url,
      corroboratingSources:e.slice(1).map(x=>({name:x.source,url:x.url})),
      disclaimer:row.medicine?"Product identification only. Check the packaging and patient leaflet; a barcode does not verify authenticity or suitability for use.":"Exact code and pack corroborated by independent sources. Check the actual packaging.",
      reviewedDate:row.reviewedDate});
  }
  return index;
}
const index=buildReviewedBarcodeIndex(recordRows);
export function reviewedBarcodeRecord(code){
  const key=canonical(code);
  return key&&index.has(key)?structuredClone(index.get(key)):null;
}

