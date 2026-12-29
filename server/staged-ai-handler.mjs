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
// Check the encoded image envelope before reserving any investigation. This
// is a bounded structural check, not a decoder or a claim of visual quality.
// Keep accepted original bytes unchanged for identification.
function image(x){
 if(typeof x!=="string"||x.length>20*1024*1024)return false;
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(x);
 if(!match||match[0]!==x||match[2].length%4!==0)return false;
 let bytes;try{bytes=atob(match[2]);}catch{return false;}
 // Reject noncanonical trailing pad bits rather than accepting ambiguous data.
 if(match[2].endsWith("=")){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const pad=match[2].endsWith("==")?2:1;
  if(alphabet.indexOf(match[2][match[2].length-pad-1])&((1<<(pad*2))-1))return false;
 }
 const n=bytes.length,b=i=>bytes.charCodeAt(i);
 const be16=i=>b(i)*256+b(i+1);
 const be32=i=>b(i)*16777216+b(i+1)*65536+b(i+2)*256+b(i+3);
 const le32=i=>b(i)+b(i+1)*256+b(i+2)*65536+b(i+3)*16777216;
 if(match[1]==="jpeg"){
  if(n<16||be16(0)!==0xffd8||be16(n-2)!==0xffd9)return false;
  let p=2,frame=false;
  while(p<n-2){
   if(b(p++)!==0xff)return false;
   while(p<n-2&&b(p)===0xff)p++;
   const marker=b(p++);
   if(marker===0||marker===0xd8||marker===0xd9||p+2>n-2)return false;
   const length=be16(p);
   if(length<2||p+length>n-2)return false;
   // The SOF segment supplies nonzero width/height and component count.
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
    if(length<11||!be16(p+3)||!be16(p+5)||!b(p+7)||length!==8+3*b(p+7))return false;
    frame=true;
   }
   // Stop at the first scan. Entropy decoding is left to the model pipeline.
   if(marker===0xda)return frame&&length>=8&&length===6+2*b(p+2)&&p+length<n-2;
   p+=length;
  }
  return false;
 }
 if(match[1]==="png"){
  if(n<45||bytes.slice(0,8)!=="\x89PNG\r\n\x1a\n"||be32(8)!==13||
     bytes.slice(12,16)!=="IHDR"||!be32(16)||!be32(20))return false;
  let p=8,hasData=false;
  while(p+12<=n){
   const length=be32(p),type=bytes.slice(p+4,p+8);
   if(length>n-p-12)return false;
   if(type==="IDAT"&&length>0)hasData=true;
   if(type==="IEND")return hasData&&length===0&&p+12===n;
   p+=length+12;
  }
  return false;
 }
 // WebP has a RIFF length, WEBP form type, and a VP8/VP8L frame. Reject
 // truncated chunks and bogus payloads rather than treating the MIME as proof.
 if(n<24||bytes.slice(0,4)!=="RIFF"||le32(4)!==n-8||bytes.slice(8,12)!=="WEBP")return false;
 let p=12,hasFrame=false;
 while(p+8<=n){
  const type=bytes.slice(p,p+4),length=le32(p+4),start=p+8;
  if(length>n-start||start+length+(length%2)>n)return false;
  if(type==="VP8 "){
   if(length<10||bytes.slice(start+3,start+6)!=="\x9d\x01\x2a"||
      !((b(start+6)+256*b(start+7))&0x3fff)||
      !((b(start+8)+256*b(start+9))&0x3fff))return false;
   hasFrame=true;
  }
  if(type==="VP8L"){
   if(length<5||b(start)!==0x2f||(b(start+4)&0xe0)!==0)return false;
   hasFrame=true;
  }
  p=start+length+(length%2);
 }
 return hasFrame&&p===n;
}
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
