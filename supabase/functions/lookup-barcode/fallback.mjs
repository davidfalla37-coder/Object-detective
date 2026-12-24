// Additional catalogue and opt-in web-search evidence. No AI inference.
export function canonicalCode(value) {
  return typeof value==="string" && /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) ? value.padStart(14,"0") : "";
}
export function catalogueMatch(payload, code) {
  const canonical=canonicalCode(code);
  if(!canonical || !Array.isArray(payload?.items)) return null;
  const clean=v=>typeof v==="string"?v.trim().slice(0,200):"";
  const matches=payload.items.filter(item=>{
    const codes=[item?.ean,item?.upc,item?.gtin].map(canonicalCode).filter(Boolean);
    return codes.length && codes.every(x=>x===canonical) && clean(item.title);
  });
  if(!matches.length || new Set(matches.map(x=>clean(x.title).toLowerCase())).size!==1)return null;
  const p=matches[0];
  return {found:true,product:{name:clean(p.title),brand:clean(p.brand),type:clean(p.category),quantity:clean(p.size)},source:"UPCitemdb (catalogue match)",sourceUrl:"https://www.upcitemdb.com/",disclaimer:"Exact code returned by the catalogue. Verify against the physical packaging."};
}
// Web snippets are leads, not verified records. Only HTTPS product URLs containing
// the full code are accepted, and agreement between distinct hosts is required.
export function webMatch(payload,code) {
  if(!canonicalCode(code)||!Array.isArray(payload?.data?.web))return null;
  const hits=[];
  for(const row of payload.data.web.slice(0,10)){
    try{
      const url=new URL(row.url);
      if(url.protocol!=="https:"||url.username||url.password||url.port||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname))continue;
      if(!url.pathname.split(/[^0-9]+/).some(x=>canonicalCode(x)===canonicalCode(code)))continue;
      const title=typeof row.title==="string"?row.title.split(/\s+[-–|:]\s+/)[0].trim().slice(0,160):"";
      if(title.length<8||/\b(barcode lookup|search results|verify barcode|gtin lookup)\b/i.test(title))continue;
      const normalized=title.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      const host=url.hostname.replace(/^www\./,"");
      hits.push({title,normalized,host,url:url.href});
    }catch{}
  }
  for(const hit of hits){
    const agreeing=hits.filter(x=>x.normalized===hit.normalized);
    if(new Set(agreeing.map(x=>x.host)).size<2)continue;
    // Reject conflicting product titles carrying the same code.
    if(hits.some(x=>x.normalized!==hit.normalized))return null;
    return {found:true,product:{name:hit.title,brand:"",type:"",quantity:""},source:"Web search lead (verify on packaging)",sourceUrl:hit.url,disclaimer:"Two search results agree, but the product has not been independently verified."};
  }
  return null;
}

