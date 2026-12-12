import {createHash} from "node:crypto";
// Server-only. Supply an authenticated, restricted PostgreSQL client.
const hash=token=>createHash("sha256").update(token,"utf8").digest("hex");
export function createPurchaseStore(db){
 if(typeof db?.query!=="function")throw new Error("Database adapter required");
 const run=async(sql,values)=>{const result=await db.query(sql,values);return result?.rows?.[0]?.ok===true};
 return {
  bindVerifiedPurchase:({accountId,purchaseToken,productId,expiry,acknowledged})=>run("select od_billing.bind_purchase($1,$2,$3,$4,$5) as ok",[hash(purchaseToken),accountId,productId,expiry,acknowledged]),
  markAcknowledged:({accountId,purchaseToken})=>run("select od_billing.mark_acknowledged($1,$2) as ok",[hash(purchaseToken),accountId]),
  revokePurchase:({accountId,purchaseToken})=>run("select od_billing.revoke_purchase($1,$2) as ok",[hash(purchaseToken),accountId])
 };
}
