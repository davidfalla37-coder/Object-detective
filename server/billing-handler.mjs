import {createHash} from "node:crypto";
import {completeSubscriptionPurchase} from "./complete-play-subscription.mjs";
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
export const playAccountId=id=>createHash("sha256").update("object-detective-play:"+id,"utf8").digest("hex");
// The trusted authenticate adapter must verify the bearer with the identity provider,
// not decode a client-supplied JWT or accept account identifiers from the request body.
export function createBillingHandler({authenticate,getConfig,store,hasLifetimeGrant,fetchImpl=fetch,checkoutReady=false}={}){
 if(typeof authenticate!=="function"||typeof getConfig!=="function"||!store?.bindVerifiedPurchase||!store?.markAcknowledged)throw new Error("Billing server is not configured");
 return async request=>{
  if(request.method!=="POST")return json({error:"method_not_allowed"},405);
  const authorization=request.headers.get("authorization")||"";
  if(!/^Bearer [^\s]+$/i.test(authorization)||authorization.length>8192)return json({error:"unauthorized"},401);
  let user;try{user=await authenticate(authorization.slice(7))}catch{return json({error:"authentication_unavailable"},503)}
  if(typeof user?.id!=="string"||!user.id||user.id.length>256)return json({error:"unauthorized"},401);
  let body;try{
   if(Number(request.headers.get("content-length")||0)>8192)return json({error:"request_too_large"},413);
   const reader=request.body?.getReader();let size=0;const decoder=new TextDecoder();let text="";
   if(!reader)return json({error:"invalid_request"},400);
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return json({error:"request_too_large"},413)}text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{reader.releaseLock()}
   body=JSON.parse(text);
  }catch{return json({error:"invalid_request"},400)}
  if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"invalid_request"},400);
  const accountId=playAccountId(user.id);
  if(body.action==="configuration"){
   try{
    const grant=await hasLifetimeGrant(accountId);
    if(typeof grant!=="boolean")throw Error();
    if(grant)return json({accountId,productId:"object_detective_pro",checkoutReady:false,complimentary:true});
   }catch{return json({error:"entitlement_unavailable"},503)}
  }
  let config;try{config=await getConfig()}catch{return json({error:"billing_unavailable"},503)}
  if(config?.packageName!=="com.objectdetective.app"||!config.productId||!config.accessToken)return json({error:"billing_unavailable"},503);
  if(body.action==="configuration")return json({accountId,productId:config.productId,checkoutReady:checkoutReady===true});
  if(body.action!=="verify"||typeof body.purchaseToken!=="string"||!body.purchaseToken||body.purchaseToken.length>4096)return json({error:"invalid_request"},400);
  const result=await completeSubscriptionPurchase({accountId,purchaseToken:body.purchaseToken,config,store,fetchImpl});
  return json(result,result.entitled?200:result.reason?.includes("pending")||result.reason==="verification_unavailable"?503:403);
 };
}
