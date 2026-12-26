import {playAccountId} from "./billing-handler.mjs";
import {verifyPlaySubscription} from "./play-subscription-verification.mjs";
import {validGlobalDailyLimit} from "./global-ai-budget.mjs";

// STAGING ONLY. This gate must wrap every AI handler before any model invocation.
// Request-provided tier, account ID and quota are never trusted. The native
// authenticated purchase/session adapter supplies a token for fresh verification.
// Do not wire this gate into the customer routes until limits and configuration
// are approved, the database is migrated and actual platform checkout is tested.
const denied=(status,reason)=>({allowed:false,status,reason});
export function createAiAccessGate({
 enabled=false, limitsApproved=false, globalDailyLimit, authenticate, getConfig, store,
 verify=verifyPlaySubscription, now=Date.now
}={}){
 if(enabled!==true||limitsApproved!==true||!validGlobalDailyLimit(globalDailyLimit))throw new Error("Paid AI gate disabled or daily capacity not configured");
 if(typeof authenticate!=="function"||typeof getConfig!=="function"||typeof verify!=="function"||
    typeof store?.hasLifetimeGrant!=="function"||typeof store?.reserveAiUnit!=="function"||typeof store?.reserveVerifiedPlayUnit!=="function")throw new Error("AI gate not configured");
 return async function authorize({authorization,purchaseToken,requiresPro=false}={}){
  if(typeof authorization!=="string"||authorization.length>8192||!/^Bearer [^\s]+$/i.test(authorization))return denied(401,"unauthorized");
  if(typeof requiresPro!=="boolean"||purchaseToken!==undefined&&(typeof purchaseToken!=="string"||!purchaseToken.trim()||purchaseToken.length>4096))return denied(400,"invalid_request");
  let user;try{user=await authenticate(authorization.slice(7));}catch{return denied(503,"authentication_unavailable");}
  if(typeof user?.id!=="string"||!user.id||user.id.length>256)return denied(401,"unauthorized");
  const accountId=playAccountId(user.id);
  let tier="free", paidUsage;
  try{
   const grant=await store.hasLifetimeGrant(accountId);
   if(typeof grant!=="boolean")return denied(503,"entitlement_unavailable");
   if(grant)tier="complimentary";
   else if(purchaseToken!==undefined){
    const config=await getConfig();
    if(config?.packageName!=="com.objectdetective.app"||!config.productId||!config.accessToken)return denied(503,"billing_unavailable");
    // Fresh provider response: never accept locally cached expiry, a client
    // assertion or a purchase belonging to a different account.
    const checkedAt=now();
    const result=await verify({packageName:config.packageName,productId:config.productId,accountId,purchaseToken,accessToken:config.accessToken,allowTest:config.allowTest===true,now:checkedAt});
    if(result?.eligible!==true)return denied(result?.reason==="verification_unavailable"?503:403,"purchase_not_verified");
    if(result.needsAcknowledgement!==false||!Number.isFinite(Date.parse(result.expiry))||Date.parse(result.expiry)<=now())return denied(403,"purchase_not_complete");
    const linked=result.linkedPurchaseToken;
    if(linked!==undefined&&(typeof linked!=="string"||!linked.trim()||linked.length>4096||linked===purchaseToken))return denied(403,"purchase_not_verified");
    // Binding and quota reservation are one transaction. A fresh provider
    // response cannot resurrect a locally revoked or differently-owned token.
    paidUsage=await store.reserveVerifiedPlayUnit({accountId,purchaseToken,productId:config.productId,expiry:result.expiry,linkedPurchaseToken:linked,globalDailyLimit});
    if(paidUsage?.entitled===false)return denied(403,"purchase_not_bound");
    if(paidUsage?.entitled!==true)return denied(503,"entitlement_unavailable");
    tier="pro";
   }
   if(requiresPro&&tier==="free")return denied(403,"pro_required");
   // Server sets the boolean; the database reserves one unit atomically to
   // protect against concurrent requests. The current 3/30 schedule is staged.
   const pro=tier!=="free";
   const usage=tier==="pro"?paidUsage:await store.reserveAiUnit(accountId,pro,globalDailyLimit);
   if(usage?.global_exhausted===true)return usage.allowed===false?denied(429,"daily_service_capacity_reached"):denied(503,"usage_unavailable");
   if(usage?.global_exhausted!==false)return denied(503,"usage_unavailable");
   const limit=pro?30:3;
   if(typeof usage?.allowed!=="boolean"||!Number.isInteger(usage.used_units)||usage.used_units<1||usage.used_units>30||usage.limit_units!==limit||
      typeof usage.period_start!=="string"||!/^\d{4}-\d{2}-01$/.test(usage.period_start)||usage.allowed&&usage.used_units>limit)return denied(503,"usage_unavailable");
   if(!usage.allowed)return denied(429,"monthly_limit_reached");
   return {allowed:true,tier,remaining:limit-usage.used_units,periodStart:usage.period_start};
  }catch{return denied(503,"entitlement_or_usage_unavailable");}
 };
}

// Safe orchestration: every approved invocation consumes a reserved unit.
// No compensating refund on a failed response, since upstream may have billed.
export function guardAiOperation({authorize,invoke,requiresPro=false}={}){
 if(typeof authorize!=="function"||typeof invoke!=="function"||typeof requiresPro!=="boolean")throw new Error("AI operation not configured");
 return async ({authorization,purchaseToken,input}={})=>{
  const access=await authorize({authorization,purchaseToken,requiresPro});
  if(!access.allowed)return {access};
  return {access,result:await invoke(input)};
 };
}
