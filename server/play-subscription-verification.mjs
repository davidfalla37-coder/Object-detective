// Server-side only. Never bundle this module or OAuth credentials in the Android app.
// This verifies evidence from Google Play. It does NOT grant access or acknowledge payment.
// The caller must authenticate the account, bind tokens uniquely, persist entitlement,
// revoke linked tokens, acknowledge through Google after persistence, and revalidate lifecycle.
const BASE='https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';
const ACCESS_STATES=new Set(['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED']);
const DENIED=reason=>({eligible:false,reason,expiry:null,needsAcknowledgement:false});
// Date.parse alone can silently roll an impossible date into the next month.
function subscriptionExpiry(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value))return NaN;
  const date=value.slice(0,10);
  const midnight=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(midnight.getTime())||midnight.toISOString().slice(0,10)!==date)return NaN;
  return Date.parse(value);
}
export function evaluatePlaySubscription(record,{productId,accountId,now=Date.now(),allowTest=false}={}){
  if(typeof productId!=='string'||!productId||typeof accountId!=='string'||!accountId||!Number.isFinite(now))return DENIED('invalid_configuration');
  if(!record||typeof record!=='object')return DENIED('missing_record');
  if(record.testPurchase!==undefined&&!allowTest)return DENIED('test_purchase');
  if(record.externalAccountIdentifiers?.obfuscatedExternalAccountId!==accountId)return DENIED('account_mismatch');
  if(!ACCESS_STATES.has(record.subscriptionState))return DENIED('inactive_subscription');
  if(!Array.isArray(record.lineItems))return DENIED('missing_line_items');
  const expiries=record.lineItems.filter(i=>i?.productId===productId&&
    (productId!=='object_detective_pro'||['monthly','annual'].includes(i.offerDetails?.basePlanId))&&typeof i.expiryTime==='string').map(i=>subscriptionExpiry(i.expiryTime)).filter(n=>Number.isFinite(n)&&n>now);
  if(!expiries.length)return DENIED('product_missing_or_expired');
  const ack=record.acknowledgementState;
  if(!['ACKNOWLEDGEMENT_STATE_PENDING','ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'].includes(ack))return DENIED('unknown_acknowledgement_state');
  const linked=record.linkedPurchaseToken;
  if(linked!==undefined&&(typeof linked!=='string'||!linked.trim()||linked.length>4096))return DENIED('invalid_linked_token');
  return {eligible:true,reason:'verified_play_record',expiry:new Date(Math.max(...expiries)).toISOString(),needsAcknowledgement:ack==='ACKNOWLEDGEMENT_STATE_PENDING',...(linked===undefined?{}:{linkedPurchaseToken:linked})};
}
export async function verifyPlaySubscription({packageName,productId,accountId,purchaseToken,accessToken,allowTest=false,now=Date.now(),fetchImpl=fetch}={}){
  if(!/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName||'')||typeof purchaseToken!=='string'||!purchaseToken||purchaseToken.length>4096||typeof accessToken!=='string'||!accessToken||!productId||!accountId)return DENIED('invalid_configuration');
  try{
    const endpoint=BASE+encodeURIComponent(packageName)+'/purchases/subscriptionsv2/tokens/'+encodeURIComponent(purchaseToken);
    const response=await fetchImpl(endpoint,{method:'GET',headers:{Authorization:'Bearer '+accessToken,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!response.ok)return DENIED(response.status===404||response.status===410?'purchase_not_found':'verification_unavailable');
    const verified=evaluatePlaySubscription(await response.json(),{productId,accountId,now,allowTest});
    if(verified.linkedPurchaseToken===purchaseToken)return DENIED('invalid_linked_token');
    return verified;
  }catch{return DENIED('verification_unavailable')}
}
