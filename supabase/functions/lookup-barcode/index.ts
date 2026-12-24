import { validGtin } from "./gtin.ts";
import { catalogueMatch, webMatch } from "./fallback.mjs";
import { priceRecord, exactImage, recordedPrice } from "./extras.mjs";
import { verifiedProductGuru, verifiedCommercialBarcode, validIsbn10, expandVerifiedUpcE } from "./barcode-provider-evidence.mjs";
import { reviewedBarcodeRecord } from "./reviewed-barcode-records.mjs";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

async function fetchJson(url: string, userAgent: string): Promise<{ response: Response | null; data: any }> {
  // A slow catalogue must never prevent the next independent source being tried.
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": userAgent, "Accept": "application/json" },
      redirect: "follow",
      signal: AbortSignal.timeout(6500),
    });
    const data = response.ok ? await response.json().catch(() => null) : null;
    return { response, data };
  } catch (error) {
    console.warn("Barcode catalogue request failed or timed out:", error instanceof Error ? error.message : error);
    return { response: null, data: null };
  }
}



function gtinVariants(code: string): string[] {
  const canonical = code.padStart(14, "0");
  return [...new Set([code, ...[8,12,13,14].map(n => canonical.slice(14-n)).filter(v => v.padStart(14,"0") === canonical)])];
}

function extractGtin(raw: string): string | null {
  const value = raw.trim();
  // GS1 Digital Link URL: /01/{GTIN}; also accept parenthesised and scanner AIM prefixes.
  try {
    if (/^https?:\/\//i.test(value)) {
      const parts = new URL(value).pathname.split("/").filter(Boolean);
      for (let i = 0; i < parts.length - 1; i++) {
        if (parts[i] === "01" && /^\d{14}$/.test(parts[i + 1])) return parts[i + 1];
      }
    }
  } catch { /* Continue with plain-text parsing. */ }
  const cleaned = value.replace(/^\][A-Za-z]\d/, "").replace(/\s/g, "");
  const parenthesised = cleaned.match(/\(01\)(\d{14})/);
  if (parenthesised) return parenthesised[1];
  const gs1 = cleaned.match(/(?:^|[^0-9])01(\d{14})(?:21|10|17|$)/);
  if (gs1) return gs1[1];
  if (/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(cleaned)) return cleaned;
  return null;
}

async function lookupBook(isbn: string) {
  const googleUrl = new URL("https://www.googleapis.com/books/v1/volumes");
  googleUrl.searchParams.set("q", "isbn:" + isbn);
  googleUrl.searchParams.set("maxResults", "5");
  const google = await fetchJson(googleUrl.toString(), "ObjectDetective/1.20 (book barcode lookup)");
  const items = Array.isArray(google.data?.items) ? google.data.items : [];
  for (const item of items) {
    const info = item.volumeInfo || {};
    const identifiers = Array.isArray(info.industryIdentifiers) ? info.industryIdentifiers : [];
    const exact = identifiers.some((entry: any) => String(entry.identifier || "").replace(/[-\s]/g, "") === isbn);
    if (exact && info.title) {
      return {
        found: true,
        product: {
          name: String(info.title),
          brand: String(info.publisher || ""),
          type: "Book",
          quantity: [info.publishedDate, Array.isArray(info.authors) ? info.authors.join(", ") : ""].filter(Boolean).join(" · "),
        },
        source: "Google Books",
        sourceUrl: "https://books.google.com/",
        disclaimer: "Book metadata matched the exact ISBN. Edition details should still be checked.",
      };
    }
  }

  const openLibrary = await fetchJson(
    "https://openlibrary.org/isbn/" + encodeURIComponent(isbn) + ".json",
    "ObjectDetective/1.20 (book barcode lookup)",
  );
  if (openLibrary.response?.ok && openLibrary.data?.title) {
    return {
      found: true,
      product: {
        name: String(openLibrary.data.title),
        brand: Array.isArray(openLibrary.data.publishers) ? openLibrary.data.publishers.join(", ") : "",
        type: "Book",
        quantity: String(openLibrary.data.publish_date || ""),
      },
      source: "Open Library",
      sourceUrl: "https://openlibrary.org/",
      disclaimer: "Book metadata matched the ISBN record. Edition details should still be checked.",
    };
  }
  return null;
}


async function lookupProductGuru(gtin: string, onUnavailable: () => void) {
  const url = "https://myproduct.guru/lookup/" + encodeURIComponent(gtin) + ".json";
  const { response, data } = await fetchJson(url, "ObjectDetective/preview (barcode product lookup)");
  if (!response || (response.status !== 404 && !response.ok) || (response.ok && !data)) onUnavailable();
  return response?.ok ? verifiedProductGuru(data,gtin) : null;
}

// Preserve the pre-existing production-only, optional fallback. No paid provider
// is enabled or credential created here. If no previously configured key is
// present this executes no network request. Never log a key-bearing URL.
async function lookupExistingCommercialCatalogue(gtin: string) {
  const key = Deno.env.get("BARCODE_LOOKUP_API_KEY");
  if(!key)return {match:null,unavailable:false};
  try {
    const url=new URL("https://api.barcodelookup.com/v3/products");
    url.searchParams.set("barcode",gtin);
    url.searchParams.set("formatted","y");
    url.searchParams.set("key",key);
    const response=await fetch(url.toString(),{headers:{"User-Agent":"ObjectDetective/barcode catalogue","Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(3500)});
    if(!response.ok)return {match:null,unavailable:response.status!==404};
    const data=await response.json();
    return {match:verifiedCommercialBarcode(data,gtin),unavailable:false};
  }catch{return {match:null,unavailable:true};}
}

// Source-backed product records. Only exact, checksum-valid GTINs are eligible.
// These records supplement, rather than replace, independent catalogue providers.

// Free trial endpoint only; no account, payment credentials or automatic upgrade.
// Limit requests in this worker and respect the provider's rate-limit responses.
let extraCatalogueNext=0;
async function lookupExtraCatalogue(gtin: string, onUnavailable: () => void) {
  if(Date.now()<extraCatalogueNext){onUnavailable();return null;}
  extraCatalogueNext=Date.now()+10000;
  const url=new URL("https://api.upcitemdb.com/prod/trial/lookup");
  url.searchParams.set("upc",gtin);
  const {response,data}=await fetchJson(url.toString(),"ObjectDetective/preview barcode lookup");
  if(response?.status===429){
    const retry=Number(response.headers.get("Retry-After"));
    extraCatalogueNext=Date.now()+Math.max(60000,Number.isFinite(retry)?retry*1000:0);
  }
  if (!response || (response.status !== 404 && !response.ok) || (response.ok && !data)) onUnavailable();
  return response?.ok?catalogueMatch(data,gtin):null;
}
// Disabled by default. A separately authorised key and explicit activation
// are required. Do not use keyless cloud requests or enable billable search.
async function lookupWebLead(gtin: string) {
  if(Deno.env.get("BARCODE_WEB_SEARCH_ENABLED")!=="true")return null;
  const key=Deno.env.get("BARCODE_WEB_SEARCH_KEY");
  if(!key)return null;
  try {
    const response=await fetch("https://api.firecrawl.dev/v2/search",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({query:'"'+gtin+'" product',limit:5,sources:["web"],country:"GB",safe:true,timeout:5000}),signal:AbortSignal.timeout(5500)});
    return response.ok?webMatch(await response.json(),gtin):null;
  }catch{return null;}
}

const verifiedProducts = new Map([
  ["04062172406932",{"found":true,"product":{"name":"OSRAM LEDriving HL EASY GEN 2 H7/H18","brand":"OSRAM","type":"LED headlight retrofit · 64210DWESY2 · 12 V · 16 W · 6500 K · off-road only","quantity":"2 bulbs"},"source":"OSRAM manufacturer packaging catalogue","sourceUrl":"https://www.osram.com/ecat/LEDriving%20HL%20EASY%20GEN%202%20H7-H18-LEDriving%20HL%20EASY-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_32311385/ZMP_4069390/","disclaimer":"Manufacturer lists this exact packaging EAN. Off-road only; not approved for public-road exterior use. Verify the actual packaging and fitment."}],
  ["04062172406949",{"found":true,"product":{"name":"OSRAM LEDriving HL EASY GEN 2 H7/H18","brand":"OSRAM","type":"LED headlight retrofit · 64210DWESY2 · 12 V · 16 W · 6500 K · off-road only","quantity":"10 bulbs (shipping pack)"},"source":"OSRAM manufacturer packaging catalogue","sourceUrl":"https://www.osram.com/ecat/LEDriving%20HL%20EASY%20GEN%202%20H7-H18-LEDriving%20HL%20EASY-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_32311385/ZMP_4069390/","disclaimer":"Manufacturer lists this exact packaging EAN. Off-road only; not approved for public-road exterior use. Verify the actual packaging and fitment."}],
  ["04062172420341",{"found":true,"product":{"name":"OSRAM LEDriving HLM EASY GEN 2 H7/H18","brand":"OSRAM","type":"LED headlight retrofit · 64210DWESY2 · 12 V · 16 W · 6000 K · off-road only","quantity":"1 bulb"},"source":"OSRAM manufacturer packaging catalogue","sourceUrl":"https://www.osram.com/ecat/LEDriving%20HLM%20EASY%20GEN%202%20H7-H18-LED%20high%20and%20low%20beam%20lamps-Motorcycle%20lighting-Automotive/ae/en/GPS01_35151348/ZMP_4073822/","disclaimer":"Manufacturer lists this exact packaging EAN. Off-road only; not approved for public-road exterior use. Verify the actual packaging and fitment."}],
  ["04062172420358",{"found":true,"product":{"name":"OSRAM LEDriving HLM EASY GEN 2 H7/H18","brand":"OSRAM","type":"LED headlight retrofit · 64210DWESY2 · 12 V · 16 W · 6000 K · off-road only","quantity":"5 bulbs (shipping pack)"},"source":"OSRAM manufacturer packaging catalogue","sourceUrl":"https://www.osram.com/ecat/LEDriving%20HLM%20EASY%20GEN%202%20H7-H18-LED%20high%20and%20low%20beam%20lamps-Motorcycle%20lighting-Automotive/ae/en/GPS01_35151348/ZMP_4073822/","disclaimer":"Manufacturer lists this exact packaging EAN. Off-road only; not approved for public-road exterior use. Verify the actual packaging and fitment."}],
  ["05010134923002", {
    found: true,
    product: {name:"Jam Shed Chilli Jam Spicy Chilli Rosé",brand:"Jam Shed",type:"Spicy chilli rosé",quantity:"750 ml"},
    source:"HelloSupermarket (single-source web catalogue reference)",
    sourceUrl:"https://www.hellosupermarket.co.uk/product/5010134923002",
    disclaimer:"The online product listing associates this exact code with this product. The barcode printed on your bottle has not been independently confirmed.",
  }],
  ["09311220004343", {
    found: true,
    product: {name: "19 Crimes Red Wine", brand: "19 Crimes", type: "Red wine", quantity: "750 ml"},
    source: "Bestway wholesale catalogue (verified reference record)",
    sourceUrl: "https://www.bestwaywholesale.co.uk/product/381697-6",
    disclaimer: "Exact retail EAN listed by Bestway and BB Foodservice. Check the bottle label for vintage, alcohol content and packaging variations.",
  }],
]);
function verifiedProduct(gtin: string) {
  if (!validGtin(gtin)) return null;
  return verifiedProducts.get(gtin.padStart(14, "0")) || reviewedBarcodeRecord(gtin);
}

function firstMatch<T>(requests: Promise<T | null>[]): Promise<T | null> {
  return Promise.any(requests.map(async request => {
    const result = await request;
    if (result === null) throw new Error("No match");
    return result;
  })).catch(() => null);
}


async function lookupExtras(gtin: string, needImage: boolean) {
  const primary=gtinVariants(gtin).find(code=>code.length===13)||gtin;
  const pricesUrl=new URL("https://prices.openfoodfacts.org/api/v1/prices");
  pricesUrl.searchParams.set("product_code",primary);
  pricesUrl.searchParams.set("size","20");
  pricesUrl.searchParams.set("order_by","-date");
  const pricePromise=fetchJson(pricesUrl.toString(),"ObjectDetective/preview price lookup").then(({response,data})=>response?.ok?priceRecord(data,gtin):null);
  const imagePromise=needImage?fetchJson("https://world.openfoodfacts.org/api/v3/product/"+encodeURIComponent(primary)+"?product_type=all&fields=code,image_front_url","ObjectDetective/preview image lookup").then(({response,data})=>response?.ok?exactImage(data,gtin):null):Promise.resolve(null);
  const [observed,image]=await Promise.all([pricePromise,imagePromise]);
  const fallback=recordedPrice(gtin);
  const price=observed && (!fallback||observed.observedDate>=fallback.observedDate)?observed:fallback;
  return {code:gtin,price,image};
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST for barcode lookup." }, 405);

  try {
    const body = await req.json().catch(() => null) as { code?: unknown; format?: unknown; mode?: unknown; needImage?: unknown } | null;
    const rawCode = typeof body?.code === "string" ? body.code.trim() : "";
    const format = typeof body?.format === "string" ? body.format : "";
    if (!rawCode || rawCode.length > 2048) {
      return json({ found: false, message: "No readable code was supplied, or the scanned content was too long." }, 400);
    }

    // UPC-E is an 8-digit compressed UPC, not an EAN-8 GTIN. Expand it before lookup.
    const digitsOnly = rawCode.replace(/\s/g, "").toUpperCase();
    const isUpcE = format.toUpperCase().replace(/_/g,"-").includes("UPC-E");
    const upcA = isUpcE ? expandVerifiedUpcE(digitsOnly) : null;
    if(isUpcE&&!upcA)return json({found:false,code:rawCode,format,message:"Invalid UPC-E barcode checksum or number system. Please rescan."});
    const gtin = upcA || extractGtin(rawCode);

    if (gtin && !validGtin(gtin)) return json({found:false,code:gtin,format,message:"Invalid barcode checksum. Please rescan."});
    if(body?.mode==="extras"){
      if(!gtin)return json({price:null,image:null});
      return json(await lookupExtras(gtin,body.needImage===true));
    }

    // ISBN-13 book barcodes use the 978/979 prefixes. ISBN-10 is accepted if a scanner returns it.
    const isbn = gtin && /^97[89]\d{10}$/.test(gtin) ? gtin :
      (validIsbn10(digitsOnly) ? digitsOnly : null);
    if (isbn) {
      const book = await lookupBook(isbn);
      if (book) return json({...book,code:isbn,format});
    }

    if (!gtin) {
      return json({
        found: false,
        code: rawCode,
        format,
        message: "The code was successfully read, but it is not a recognised retail GTIN or ISBN. It may be a serial number, part number, URL or internal identifier; use the object's label and model details to identify it.",
      });
    }

    const verified = verifiedProduct(gtin);
    if (verified) return json({...verified, code: gtin, format});

    const variants = gtinVariants(gtin);
    let unavailable = false;
    const markUnavailable=()=>{unavailable=true;};
    const openLookup = async (code: string) => {
      const url = new URL("https://world.openfoodfacts.org/api/v3/product/"+encodeURIComponent(code));
      url.searchParams.set("product_type","all");
      url.searchParams.set("fields","code,product_name,product_name_en,brands,product_type,quantity,categories,image_front_url");
      const {response,data}=await fetchJson(url.toString(),"ObjectDetective/preview (barcode lookup)");
      if (!response || (response.status !== 404 && !response.ok) || (response.ok && !data)) markUnavailable();
      const product=data?.product;
      const name=String(product?.product_name_en || product?.product_name || "").trim();
      if (!response?.ok || !name || !product?.code || !variants.includes(String(product.code))) return null;
      return {found:true,product:{name,brand:String(product.brands||""),type:String(product.product_type||product.categories||""),quantity:String(product.quantity||""),imageUrl:typeof product.image_front_url==="string"&&/^https:\/\/images\.openfoodfacts\.org\//i.test(product.image_front_url)?product.image_front_url:""},source:"Open Facts",sourceUrl:new URL(response.url).origin,disclaimer:"Catalogue match; verify against packaging."};
    };
    // Independent open catalogue endpoints also cover records not routed by the all-products endpoint.
    const directLookup = async (host: string, code: string) => {
      const url = new URL("https://" + host + "/api/v2/product/" + encodeURIComponent(code));
      url.searchParams.set("fields","code,product_name,product_name_en,brands,product_type,quantity,categories,image_front_url");
      const {response,data}=await fetchJson(url.toString(),"ObjectDetective/preview (barcode lookup)");
      if (!response || (response.status !== 404 && !response.ok) || (response.ok && !data)) markUnavailable();
      const p=data?.product;
      const name=String(p?.product_name_en || p?.product_name || "").trim();
      if (!response?.ok || !name || !p?.code || !variants.includes(String(p.code))) return null;
      return {found:true,product:{name,brand:String(p.brands||""),type:String(p.product_type||p.categories||""),quantity:String(p.quantity||""),imageUrl:typeof p.image_front_url==="string"&&/^https:\/\/images\.openfoodfacts\.org\//i.test(p.image_front_url)?p.image_front_url:""},source:host,sourceUrl:"https://"+host,disclaimer:"Catalogue match; verify against packaging."};
    };
    const match = await firstMatch([
      ...variants.map(openLookup),
      ...variants.map(code => lookupProductGuru(code,markUnavailable)),
    ]);
    if (match) return json({...match,code:gtin,format});
    // Try the independent food v2 route as well: the v3 all-products route can miss an existing record.
    // Limit fan-out; the original and zero-prefixed alternate are enough for ordinary retail UPC/EAN.
    const foodCodes = variants.filter(code => code.length === 12 || code.length === 13).slice(0,2);
    if (!foodCodes.length) foodCodes.push(gtin);
    const directMatch = await firstMatch([
      lookupExtraCatalogue(gtin,markUnavailable),
      lookupWebLead(gtin),
      ...foodCodes.map(code => directLookup("world.openfoodfacts.org",code)),
      ...["world.openproductsfacts.org","world.openbeautyfacts.org","world.openpetfoodfacts.org"].map(host => directLookup(host,gtin)),
    ]);
    if (directMatch) return json({...directMatch,code:gtin,format});
    const existingCommercial = await lookupExistingCommercialCatalogue(gtin);
    if (existingCommercial.match) return json({...existingCommercial.match,code:gtin,format});
    unavailable ||= existingCommercial.unavailable;
    return json({found:false,code:gtin,format,message:unavailable?"Some catalogues were unavailable. Retry or identify the item using photographs of its packaging and barcode.":"No verified product match was returned. Try photographing the packaging and barcode.",catalogue_unavailable:unavailable});
  } catch (error) {
    console.error("Barcode lookup failed:", error instanceof Error ? error.message : error);
    return json({ error: "The product lookup could not be completed. Please try again." }, 500);
  }
});

