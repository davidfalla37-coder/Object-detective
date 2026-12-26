import {createHash} from "node:crypto";
import {validGlobalDailyLimit} from "./global-ai-budget.mjs";
// Restricted PostgreSQL client; no direct client access. No user photo/text or
// raw purchase token is stored by this adapter.
export function createAiAccessStore(db){
 if(typeof db?.query!=="function")throw new Error("AI access store needs a database");
 const account=id=>{if(typeof id!=="string"||! /^[a-f0-9]{64}$/.test(id))throw Error("Verified account required");return id};
 const tokenHash=token=>{
  if(typeof token!=="string"||!token.trim()||token.length>4096)throw Error("Verified token required");
  return createHash("sha256").update(token,"utf8").digest("hex");
 };
 return {
  async hasLifetimeGrant(id){
   const r=await db.query("select od_billing.has_lifetime_pro_grant($1) as granted",[account(id)]);
   if(typeof r?.rows?.[0]?.granted!=="boolean")throw Error("Grant lookup unavailable");
   return r.rows[0].granted;
  },
  async hasBoundAcknowledgedPurchase({accountId,purchaseToken,productId}={}){
   if(typeof productId!=="string"||!productId.trim()||productId.length>256)throw Error("Product required");
   const r=await db.query("select od_billing.has_bound_acknowledged_purchase($1,$2,$3) as bound",[tokenHash(purchaseToken),account(accountId),productId]);
   if(typeof r?.rows?.[0]?.bound!=="boolean")throw Error("Binding lookup unavailable");
   return r.rows[0].bound;
  },
  async reserveVerifiedPlayUnit({accountId,purchaseToken,productId,expiry,linkedPurchaseToken,globalDailyLimit}={}){
   if(!validGlobalDailyLimit(globalDailyLimit)||typeof productId!=="string"||!productId.trim()||productId.length>256||
      typeof expiry!=="string"||!Number.isFinite(Date.parse(expiry))||linkedPurchaseToken===purchaseToken)throw Error("Verified entitlement required");
   const r=await db.query("select entitled,allowed,used_units,limit_units,period_start::text,global_exhausted from od_billing.reserve_verified_play_ai_unit_capped($1,$2,$3,$4,$5,$6)",
    [tokenHash(purchaseToken),account(accountId),productId,expiry,linkedPurchaseToken===undefined?null:tokenHash(linkedPurchaseToken),globalDailyLimit]);
   if(r?.rows?.length!==1)throw Error("Paid reservation unavailable");
   return r.rows[0];
  },
  async reserveAiUnit(id,pro,globalDailyLimit){
   if(typeof pro!=="boolean"||!validGlobalDailyLimit(globalDailyLimit))throw Error("Verified entitlement required");
   const r=await db.query("select allowed,used_units,limit_units,period_start::text,global_exhausted from od_billing.reserve_ai_unit_capped($1,$2,$3)",[account(id),pro,globalDailyLimit]);
   if(r?.rows?.length!==1)throw Error("Quota reservation unavailable");
   return r.rows[0];
  }
 };
}
