import {createAiAccessStore} from "./ai-access-store.mjs";
import {createBillingHandler} from "./billing-handler.mjs";
import {readGlobalDailyLimit} from "./global-ai-budget.mjs";
import {createGooglePlayConfigProvider} from "./google-play-config.mjs";
import {createSupabaseAuthenticator} from "./supabase-authenticator.mjs";
import {createPurchaseStore} from "./purchase-store.mjs";
// Called only by a trusted server process with deployment secrets and private DB connection.
// Do not log env, pass credentials to clients, or enable payments before acceptance testing.
export function configureBilling({env,db,fetchImpl=fetch}={}){
 if(!env||env.OD_BILLING_ENABLED!=="true")throw Error("Billing disabled");
 const account=JSON.parse(env.OD_PLAY_SERVICE_ACCOUNT_JSON||"{}");
 return createBillingHandler({
  hasLifetimeGrant:createAiAccessStore(db).hasLifetimeGrant,
  authenticate:createSupabaseAuthenticator({projectUrl:env.OD_AUTH_URL,publishableKey:env.OD_AUTH_PUBLISHABLE_KEY,fetchImpl}),
  getConfig:createGooglePlayConfigProvider({serviceAccount:account,productId:env.OD_PLAY_PRODUCT_ID,fetchImpl}),
  store:createPurchaseStore(db),fetchImpl,
  checkoutReady:env.OD_CHECKOUT_READY==="true"&&env.OD_AI_GATE_ENABLED==="true"&&env.OD_AI_LIMITS_APPROVED==="true"&&readGlobalDailyLimit(env)!==null
 });
}
