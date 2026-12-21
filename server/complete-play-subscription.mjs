import {verifyPlaySubscription} from "./play-subscription-verification.mjs";
// All parameters except the purchase token come from authenticated server context.
// The persistence adapter must enforce a unique token owner and atomic entitlement update.
// Do not expose this function directly as a public, unauthenticated endpoint.
const denied=reason=>({entitled:false,reason});
export async function completeSubscriptionPurchase({accountId,purchaseToken,config,store,fetchImpl=fetch,now=Date.now()}={}){
  if(!config||config.packageName!=="com.objectdetective.app"||!config.productId||!config.accessToken||typeof accountId!=="string"||!accountId||!store?.bindVerifiedPurchase||!store?.markAcknowledged)return denied("not_configured");
  const verified=await verifyPlaySubscription({packageName:config.packageName,productId:config.productId,accountId,purchaseToken,accessToken:config.accessToken,allowTest:config.allowTest===true,now,fetchImpl});
  if(!verified.eligible)return denied(verified.reason);
  try{
    const persisted=await store.bindVerifiedPurchase({accountId,purchaseToken,productId:config.productId,expiry:verified.expiry,acknowledged:!verified.needsAcknowledgement,...(verified.linkedPurchaseToken===undefined?{}:{linkedPurchaseToken:verified.linkedPurchaseToken})});
    if(persisted!==true)return denied("purchase_not_bound");
    if(verified.needsAcknowledgement){
      const base="https://androidpublisher.googleapis.com/androidpublisher/v3/applications/";
      const url=base+encodeURIComponent(config.packageName)+"/purchases/subscriptions/"+encodeURIComponent(config.productId)+"/tokens/"+encodeURIComponent(purchaseToken)+":acknowledge";
      const response=await fetchImpl(url,{method:"POST",headers:{Authorization:"Bearer "+config.accessToken,"Content-Type":"application/json"},body:"{}",redirect:"error",signal:AbortSignal.timeout(8000)});
      if(!response.ok)return denied("acknowledgement_pending");
    }
    if(await store.markAcknowledged({accountId,purchaseToken})!==true)return denied("entitlement_pending");
    return {entitled:true,expiry:verified.expiry};
  }catch{return denied("completion_pending")}
}
