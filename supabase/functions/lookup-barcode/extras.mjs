import {canonicalCode} from "./fallback.mjs";
export function priceRecord(payload,code,now=new Date()){
 const key=canonicalCode(code);if(!key||!Array.isArray(payload?.items))return null;
 const today=now.toISOString().slice(0,10);
 const rows=payload.items.filter(p=>canonicalCode(p?.product_code)===key && p.type==="PRODUCT" && p.price_per==="UNIT" && p.price_is_discounted===false && /^[A-Z]{3}$/.test(p.currency||"") && typeof p.date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.date<=today && Number.isFinite(Date.parse(p.date)) && (typeof p.price==="number"||typeof p.price==="string"&&/^\d+(\.\d+)?$/.test(p.price)) && Number(p.price)>0 && Number(p.price)<1000000 && Number.isSafeInteger(p.id) && p.id>0);
 rows.sort((a,b)=>(Number(b.currency==="GBP")-Number(a.currency==="GBP"))||b.date.localeCompare(a.date));
 const p=rows[0];if(!p)return null;
 return {amount:Number(p.price),currency:p.currency,observedDate:p.date,retailer:String(p.location?.osm_brand||p.location?.osm_name||"").slice(0,100),source:"Open Prices (ODbL)",sourceUrl:"https://prices.openfoodfacts.org/prices/"+p.id};
}
export function exactImage(payload,code){
 const key=canonicalCode(code),p=payload?.product;
 if(!key||canonicalCode(p?.code)!==key)return null;
 try{const u=new URL(p.image_front_url);if(u.protocol!=="https:"||u.hostname!=="images.openfoodfacts.org"||u.port||u.username||u.password)return null;
 return {url:u.href,source:"Open Food Facts contributors (CC BY-SA)",sourceUrl:"https://world.openfoodfacts.org/product/"+encodeURIComponent(p.code)};
 }catch{return null}
}
export function recordedPrice(code){
 if(canonicalCode(code)!=="05010134923002")return null;
 return {amount:8.47,currency:"GBP",observedDate:"2026-11-22",retailer:"Asda",source:"HelloSupermarket (historical listed price)",sourceUrl:"https://www.hellosupermarket.co.uk/product/5010134923002"};
}

