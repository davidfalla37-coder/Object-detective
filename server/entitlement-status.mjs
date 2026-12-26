import {playAccountId} from "./billing-handler.mjs";
import {verifyPlaySubscription} from "./play-subscription-verification.mjs";
import {createSupabaseAuthenticator} from "./supabase-authenticator.mjs";
import {createGooglePlayConfigProvider} from "./google-play-config.mjs";
import {createAiAccessStore} from "./ai-access-store.mjs";
import {readGlobalDailyLimit} from "./global-ai-budget.mjs";

const reply=(status,body)=>Response.json(body,{status,headers:{"cache-control":"no-store"}});
const error=(status,reason)=>reply(status,{error:reason});
const validToken=t=>typeof t==="string"&&t.length>0&&t.length<=4096&&!/\s|[\u0000-\u001f\u007f]/.test(t);
async function readBody(request){
 const max=8192,length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw new RangeError();
 const reader=request.body?.getReader();
 if(!reader)throw Error();
 let n=0;const decoder=new TextDecoder("utf-8",{fatal:true}),parts=[];
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;
   if(n>max){await reader.cancel().catch(()=>{});throw new RangeError();}
   parts.push(decoder.decode(value,{stream:true}));
  }
  parts.push(decoder.decode());return JSON.parse(parts.join(""));
 }finally{reader.releaseLock();}
}
// The UI lease is a hint only. Every billable AI request still authenticates,
// independently verifies the purchase and atomically reserves usage/capacity.
// This endpoint deliberately neither binds/acknowledges purchases nor reserves
// usage; the existing restore operation must complete binding first.
export function createEntitlementStatusHandler({
 authenticate,getConfig,store,verify=verifyPlaySubscription,now=Date.now
}={}){
 if(typeof authenticate!=="function"||typeof getConfig!=="function"||typeof verify!=="function"||
    typeof store?.hasLifetimeGrant!=="function"||typeof store?.hasBoundAcknowledgedPurchase!=="function")throw Error("Entitlement status unavailable");
 return async request=>{
  if(request.method!=="POST")return error(405,"method_not_allowed");
  const auth=request.headers.get("authorization")||"";
  if(auth.length>8192||!/^Bearer [^\s]+$/i.test(auth))return error(401,"unauthorized");
  let body;try{body=await readBody(request);}catch(e){return error(e instanceof RangeError?413:400,e instanceof RangeError?"request_too_large":"invalid_request");}
  if(!body||typeof body!=="object"||Array.isArray(body)||
    Object.keys(body).some(k=>k!=="purchaseToken")||
    (body.purchaseToken!==undefined&&!validToken(body.purchaseToken)))return error(400,"invalid_request");
  try{
   const user=await authenticate(auth.slice(7));
   if(typeof user?.id!=="string"||!user.id||user.id.length>256)return error(401,"unauthorized");
   const accountId=playAccountId(user.id);
   const grant=await store.hasLifetimeGrant(accountId);
   if(typeof grant!=="boolean")return error(503,"entitlement_unavailable");
   let tier=grant?"complimentary":"free",providerExpiry=Infinity;
   if(!grant&&body.purchaseToken!==undefined){
    const config=await getConfig();
    if(config?.packageName!=="com.objectdetective.app"||!config.productId||!config.accessToken)return error(503,"billing_unavailable");
    const result=await verify({packageName:config.packageName,productId:config.productId,accountId,purchaseToken:body.purchaseToken,
     accessToken:config.accessToken,allowTest:config.allowTest===true,now:now()});
    if(result?.eligible!==true)return error(result?.reason==="verification_unavailable"?503:403,"purchase_not_verified");
    providerExpiry=Date.parse(result.expiry);
    if(result.needsAcknowledgement!==false||!Number.isFinite(providerExpiry)||providerExpiry<=now())return error(403,"purchase_not_complete");
    if(result.linkedPurchaseToken!==undefined&&(!validToken(result.linkedPurchaseToken)||result.linkedPurchaseToken===body.purchaseToken))return error(403,"purchase_not_verified");
    const bound=await store.hasBoundAcknowledgedPurchase({accountId,purchaseToken:body.purchaseToken,productId:config.productId});
    if(bound!==true)return error(bound===false?403:503,bound===false?"restore_required":"entitlement_unavailable");
    tier="pro";
   }
   const checked=now(),validUntil=Math.min(checked+60000,providerExpiry);
   if(!Number.isFinite(checked)||validUntil<=checked)return error(403,"purchase_not_complete");
   return reply(200,{accountId,tier,validUntil:new Date(validUntil).toISOString()});
  }catch{return error(503,"entitlement_unavailable");}
 };
}
export function configureEntitlementStatus({env,db,fetchImpl=fetch}={}){
 if(!env||env.OD_BILLING_ENABLED!=="true"||env.OD_AI_GATE_ENABLED!=="true"||
    env.OD_AI_LIMITS_APPROVED!=="true"||readGlobalDailyLimit(env)===null)throw Error("Entitlement status disabled");
 return createEntitlementStatusHandler({
  authenticate:createSupabaseAuthenticator({projectUrl:env.OD_AUTH_URL,publishableKey:env.OD_AUTH_PUBLISHABLE_KEY,fetchImpl}),
  getConfig:createGooglePlayConfigProvider({serviceAccount:JSON.parse(env.OD_PLAY_SERVICE_ACCOUNT_JSON||"{}"),productId:env.OD_PLAY_PRODUCT_ID,fetchImpl}),
  store:createAiAccessStore(db),verify:args=>verifyPlaySubscription({...args,fetchImpl})
 });
}
