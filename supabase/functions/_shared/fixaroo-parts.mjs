// Preview-only adapter for the documented Fixaroo parts search.
// This module is not an HTTP endpoint. Call only behind authenticated server-side
// access, commercial-use approval and an atomic shared quota reservation.
const ENDPOINT="https://platform.fixaroo.co/v1/parts/search";
const safeText=(v,n=160)=>typeof v==="string"&&v.trim().length<=n&&!/[\u0000-\u001f\u007f]/.test(v)?v.trim():"";
const cleanCode=v=>safeText(v,80);
const canonical=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const allowedType=new Set(["keyword","part_number","oem"]);
function safePart(row,query,kind,brand){
 if(!row||typeof row!=="object")return null;
 const name=safeText(row.name),maker=safeText(row.brand,80),part=cleanCode(row.part_number);
 if(!name||!maker||!part)return null;
 if(brand&&canonical(maker)!==canonical(brand))return null;
 const oem=Array.isArray(row.oem_numbers)?[...new Set(row.oem_numbers.map(cleanCode).filter(Boolean))].slice(0,20):[];
 const exact=kind==="part_number"?canonical(part)===canonical(query):kind==="oem"?oem.some(x=>canonical(x)===canonical(query)):false;
 if(kind!=="keyword"&&!exact)return null;
 return {name,brand:maker,part_number:part,oem_numbers:oem,category:safeText(row.category,80),source:"Fixaroo",match_level:exact?"code_candidate":"search_candidate",fitment:"unverified",new_price:null,image_url:null};
}
export async function searchFixarooParts({query,kind="part_number",brand=""}={},deps={}){
 const out=status=>({status,parts:[],fitment:"unverified"});
 if(deps.enabled!==true)return out("disabled");
 const key=typeof deps.key==="string"?deps.key.trim():"";
 if(!key||typeof deps.reserveQuota!=="function")return out("not_configured");
 const q=safeText(query,100),b=safeText(brand,80);
 if(!allowedType.has(kind)||!q||q.length<3||brand&&!b)return out("invalid_query");
 // No VINs, number plates, photo/OCR blobs, personal details or free-form prose.
 if(kind!=="keyword"&&!/^[A-Za-z0-9][A-Za-z0-9 ._/-]{2,79}$/.test(q))return out("invalid_query");
 if(kind==="keyword"&&!/^[A-Za-z0-9][A-Za-z0-9 -]{2,59}$/.test(q))return out("invalid_query");
 // Require the upstream caller to supply only an identified part name or code,
 // never a direct copy of user-provided free-form text or registration.
 try{if(await deps.reserveQuota()!==true)return out("quota_exhausted");}catch{return out("quota_unavailable");}
 const u=new URL(ENDPOINT);u.searchParams.set("q",q);u.searchParams.set("per_page","10");
 if(b)u.searchParams.set("brand",b);
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),5000);
 try{
   const response=await (deps.fetch??fetch)(u.href,{headers:{"X-API-Key":key,"Accept":"application/json"},signal:c.signal,redirect:"error",cache:"no-store"});
   if(response.status===401)return out("unauthorized");
   if(response.status===403)return out("not_entitled");
   if(response.status===429)return out("rate_limited");
   if(!response.ok)return out("unavailable");
   const body=await response.json();
   if(!Array.isArray(body?.data))return out("invalid_response");
   const seen=new Set(),parts=[];
   for(const row of body.data.slice(0,10)){
     const p=safePart(row,q,kind,b);if(!p)continue;
     const id=canonical(p.brand)+"|"+canonical(p.part_number);
     if(!seen.has(id)){seen.add(id);parts.push(p);}
   }
   return {status:parts.length?"ok":"no_match",parts,fitment:"unverified"};
 }catch{return out("unavailable");}finally{clearTimeout(timer);}
}
