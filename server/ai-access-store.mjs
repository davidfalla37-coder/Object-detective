import {createHash} from "node:crypto";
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
  async reserveVerifiedPlayUnit({accountId,purchaseToken,productId,expiry,linkedPurchaseToken}={}){
   if(typeof productId!=="string"||!productId.trim()||productId.length>256||
      typeof expiry!=="string"||!Number.isFinite(Date.parse(expiry))||linkedPurchaseToken===purchaseToken)throw Error("Verified entitlement required");
   const r=await db.query("select entitled,allowed,used_units,limit_units,period_start::text from od_billing.reserve_verified_play_ai_unit($1,$2,$3,$4,$5)",
    [tokenHash(purchaseToken),account(accountId),productId,expiry,linkedPurchaseToken===undefined?null:tokenHash(linkedPurchaseToken)]);
   if(r?.rows?.length!==1)throw Error("Paid reservation unavailable");
   return r.rows[0];
  },
  async reserveAiUnit(id,pro){
   if(typeof pro!=="boolean")throw Error("Verified entitlement required");
   const r=await db.query("select allowed,used_units,limit_units,period_start::text from od_billing.reserve_ai_unit($1,$2)",[account(id),pro]);
   if(r?.rows?.length!==1)throw Error("Quota reservation unavailable");
   return r.rows[0];
  }
 };
}
