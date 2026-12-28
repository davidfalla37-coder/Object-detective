import {createAiAccessGate} from "./ai-access-gate.mjs";
import {readGlobalDailyLimit} from "./global-ai-budget.mjs";
import {createAiAccessStore} from "./ai-access-store.mjs";
import {createGooglePlayConfigProvider} from "./google-play-config.mjs";
import {createSupabaseAuthenticator} from "./supabase-authenticator.mjs";
import {verifyPlaySubscription} from "./play-subscription-verification.mjs";

// Staged only. Each route is selected by trusted server configuration, never
// from the posted tier, mode or account. The model callback MUST be in-process
// or private and independently authenticated. Do not proxy to legacy public
// billable functions: they would still permit bypassing the gate.
const routes={
 "free-identify":{mode:"multi-angle-accuracy",pro:false,limit:5},
 "pro-identify":{mode:"multi-angle-accuracy",pro:true,limit:15},
 "free-chat":{mode:"chat",pro:false},
 "pro-chat":{mode:"chat",pro:true}
};
const reply=(status,reason)=>Response.json({error:reason},{status,headers:{"cache-control":"no-store"}});
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const image=x=>typeof x==="string"&&x.length<=20*1024*1024&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
const maxBody=20*1024*1024; // staged transport ceiling; validate real device uploads before activation
async function readJson(request,maxBytes){
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))throw new RangeError("body too large");
 const reader=request.body?.getReader();
 if(!reader)throw Error("empty body");
 let bytes=0;const decoder=new TextDecoder("utf-8",{fatal:true}),parts=[];
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.byteLength;
   if(bytes>maxBytes){await reader.cancel().catch(()=>{});throw new RangeError("body too large");}
   parts.push(decoder.decode(value,{stream:true}));
  }
  parts.push(decoder.decode());
  return JSON.parse(parts.join(""));
 }finally{reader.releaseLock();}
}
// The private route must validate evidence against the actual submitted
// photos before authorization reserves a unit. Only propagate known fields;
// the client-supplied OCR is still untrusted data, not verified model evidence.
const barcodeFormats=new Set(["QR_CODE","EAN_13","EAN_8","UPC_A","UPC_E","CODE_128","CODE_39","CODE_93","CODABAR","ITF","DATA_MATRIX","PDF417","AZTEC","BARCODE"]);
function safeBarcodes(value){
 if(!Array.isArray(value)||value.length>10)return null;
 const safe=[];
 for(const barcode of value){
  if(!object(barcode)||typeof barcode.value!=="string"||
     !/^(?:\d{8}|\d{12,14}|\d{9}[\dX])$/.test(barcode.value)||!barcodeFormats.has(barcode.format))return null;
  safe.push({value:barcode.value,format:barcode.format});
 }
 return safe;
}
function directEvidence(rows,first,last,allowBarcodes=true){
 if(!Array.isArray(rows)||rows.length>last-first+1)return null;
 const seen=new Set(),safe=[];
 for(const row of rows){
  if(!object(row)||!Number.isInteger(row.photoIndex)||row.photoIndex<first||row.photoIndex>last||
     seen.has(row.photoIndex)||typeof row.text!=="string"||row.text.length>1800||Object.hasOwn(row,"originalPhotos"))return null;
  seen.add(row.photoIndex);
  const item={photoIndex:row.photoIndex,text:row.text};
  if(allowBarcodes&&Object.hasOwn(row,"barcodes")){
   const codes=safeBarcodes(row.barcodes);
   if(codes===null)return null;
   item.barcodes=codes;
  }
  safe.push(item);
 }
 return safe;
}
function safeEvidence(rows,photoCount,sheets){
 if(!Array.isArray(rows))return null;
 // No OCR is a supported condition; visual identification still works.
 if(rows.length===0)return [];
 if(photoCount<=5)return directEvidence(rows,0,photoCount-1);
 // The current Pro client prepares one structured row per composite,
 // including empty groups. Do not let a code from another sheet or conflicting
 // legacy text turn into apparent evidence for the wrong original photograph.
 if(rows.length!==sheets)return null;
 const safe=[];
 for(let i=0;i<sheets;i++){
  const row=rows[i],first=i*3,last=Math.min(first+2,photoCount-1);
  if(!object(row)||row.photoIndex!==i||typeof row.text!=="string")return null;
  const originals=directEvidence(row.originalPhotos,first,last,false);
  if(originals===null)return null;
  const text=originals.map(p=>"Photo "+(p.photoIndex+1)+": "+p.text).join("\n").slice(0,5000);
  if(row.text!==text)return null;
  const item={photoIndex:i,originalPhotos:originals,text};
  if(Object.hasOwn(row,"barcodes")){
   const codes=safeBarcodes(row.barcodes);
   if(codes===null)return null;
   item.barcodes=codes;
  }
  safe.push(item);
 }
 return safe;
}
function validate(body,policy){
 if(!object(body)||body.mode!==policy.mode)return null;
 if(policy.mode==="chat"){
  if(typeof body.question!=="string"||!body.question.trim()||body.question.length>700||
     !object(body.context)||!Array.isArray(body.messages)||body.messages.length>8||
     body.messages.some(m=>!object(m)||!["user","assistant"].includes(m.role)||typeof m.content!=="string"||m.content.length>5000))return null;
  return {mode:policy.mode,question:body.question,context:body.context,messages:body.messages.map(m=>({role:m.role,content:m.content}))};
 }
 const {images,photoCount,extractedEvidence}=body;
 if(!Number.isInteger(photoCount)||photoCount<1||photoCount>policy.limit||!Array.isArray(images)||
    images.length!==(photoCount<=5?photoCount:Math.ceil(photoCount/3))||images.some(x=>!image(x)))return null;
 const evidence=extractedEvidence===undefined?undefined:safeEvidence(extractedEvidence,photoCount,images.length);
 if(evidence===null)return null;
 return {mode:policy.mode,images,photoCount,...(evidence===undefined?{}:{extractedEvidence:evidence})};
}
export function createStagedAiHandler({route,authorize,invoke,maxBytes=maxBody}={}){
 const policy=Object.hasOwn(routes,route)?routes[route]:null;
 if(!policy||typeof authorize!=="function"||typeof invoke!=="function"||!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>maxBody)throw Error("AI route not configured");
 return async request=>{
  if(request.method!=="POST")return reply(405,"method_not_allowed");
  const authorization=request.headers.get("authorization");
  if(typeof authorization!=="string"||authorization.length>8192||!/^Bearer [^\s]+$/i.test(authorization))return reply(401,"unauthorized");
  let body;try{body=await readJson(request,maxBytes);}catch(e){return reply(e instanceof RangeError?413:400,e instanceof RangeError?"request_too_large":"invalid_json");}
  const input=validate(body,policy);
  if(!input)return reply(400,"invalid_request");
  try{
   const access=await authorize({authorization,purchaseToken:body.purchaseToken,requiresPro:policy.pro});
   if(access?.allowed!==true)return reply([400,401,403,429,503].includes(access?.status)?access.status:503,access?.reason||"access_unavailable");
   const result=await invoke(input);
   if(!(result instanceof Response))return reply(502,"model_unavailable");
   const headers=new Headers(result.headers);
   headers.set("cache-control","no-store");
   headers.set("x-od-remaining",String(access.remaining));
   return new Response(result.body,{status:result.status,headers});
  }catch{return reply(503,"investigation_unavailable");}
 };
}
// All three independent feature flags must be approved and set server-side.
export function configureStagedAiHandler({env,db,route,invoke,fetchImpl=fetch}={}){
 if(!env||env.OD_BILLING_ENABLED!=="true"||env.OD_AI_LIMITS_APPROVED!=="true"||env.OD_AI_GATE_ENABLED!=="true")throw Error("AI gate disabled");
 const globalDailyLimit=readGlobalDailyLimit(env);
 if(globalDailyLimit===null)throw Error("Daily AI capacity not configured");
 const authorize=createAiAccessGate({enabled:true,limitsApproved:true,globalDailyLimit,
  authenticate:createSupabaseAuthenticator({projectUrl:env.OD_AUTH_URL,publishableKey:env.OD_AUTH_PUBLISHABLE_KEY,fetchImpl}),
  getConfig:createGooglePlayConfigProvider({serviceAccount:JSON.parse(env.OD_PLAY_SERVICE_ACCOUNT_JSON||"{}"),productId:env.OD_PLAY_PRODUCT_ID,fetchImpl}),
  store:createAiAccessStore(db),verify:args=>verifyPlaySubscription({...args,fetchImpl})
 });
 return createStagedAiHandler({route,authorize,invoke});
}
