import test from "node:test";
import assert from "node:assert/strict";
import {createEntitlementStatusHandler,configureEntitlementStatus} from "./entitlement-status.mjs";
import {playAccountId} from "./billing-handler.mjs";
import {createAiAccessStore} from "./ai-access-store.mjs";
import {createHash} from "node:crypto";
const fixed=Date.parse("2026-12-26T20:30:00Z");
const account=playAccountId("user-fixture"),expiry=new Date(fixed+86400000).toISOString();
const request=(body={},auth="Bearer fixture")=>new Request("https://fixture.invalid",{method:"POST",headers:{authorization:auth},body:JSON.stringify(body)});
function fixture({grant=false,bound=true,record={eligible:true,needsAcknowledgement:false,expiry},overrides={}}={}){
 const calls=[];
 const handler=createEntitlementStatusHandler({
  authenticate:async token=>{calls.push(["auth",token]);return {id:"user-fixture"}},
  getConfig:async()=>({packageName:"com.objectdetective.app",productId:"pro",accessToken:"server-only"}),
  store:{hasLifetimeGrant:async id=>{calls.push(["grant",id]);return grant},
   hasBoundAcknowledgedPurchase:async p=>{calls.push(["binding",p]);return bound},
   reserveAiUnit:()=>{throw Error("status must not reserve units")},reserveVerifiedPlayUnit:()=>{throw Error("status must not reserve units")}},
  verify:async p=>{calls.push(["verify",p.accountId,p.purchaseToken]);return record},
  now:()=>fixed,...overrides
 });
 return {handler,calls};
}
test("authenticated free status does not spend, reserve or query Google",async()=>{
 const {handler,calls}=fixture();
 const r=await handler(request());
 assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");
 assert.deepEqual(await r.json(),{accountId:account,tier:"free",validUntil:new Date(fixed+60000).toISOString()});
 assert.deepEqual(calls,[["auth","fixture"],["grant",account]]);
});
test("lifetime grant is confirmed without payment or quota reservation",async()=>{
 const {handler,calls}=fixture({grant:true});
 assert.equal((await (await handler(request({purchaseToken:"irrelevant"}))).json()).tier,"complimentary");
 assert.equal(calls.length,2);
});
test("paid status verifies provider and local binding, then issues a short lease",async()=>{
 const {handler,calls}=fixture({record:{eligible:true,needsAcknowledgement:false,expiry:new Date(fixed+30000).toISOString()}});
 const r=await handler(request({purchaseToken:"purchase-fixture"}));
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{accountId:account,tier:"pro",validUntil:new Date(fixed+30000).toISOString()});
 assert.deepEqual(calls.slice(-2),[["verify",account,"purchase-fixture"],["binding",{accountId:account,purchaseToken:"purchase-fixture",productId:"pro"}]]);
});
test("refund, expiry, pending acknowledgement, wrong product/account and provider failure deny status",async()=>{
 for(const record of [
  {eligible:false,reason:"inactive_subscription"},{eligible:false,reason:"account_mismatch"},{eligible:false,reason:"product_missing_or_expired"},
  {eligible:true,needsAcknowledgement:true,expiry},{eligible:true,needsAcknowledgement:false,expiry:new Date(fixed).toISOString()},
  {eligible:true,needsAcknowledgement:false,expiry,linkedPurchaseToken:"purchase-fixture"},
  {eligible:false,reason:"verification_unavailable"}
 ]){
  const {handler,calls}=fixture({record});const r=await handler(request({purchaseToken:"purchase-fixture"}));
  assert.equal(r.status,record.reason==="verification_unavailable"?503:403);
  assert.ok(!calls.some(c=>c[0]==="binding"));
 }
});
test("unbound, revoked or unacknowledged token requires restoration, lookup failure closes access",async()=>{
 for(const [bound,expected] of [[false,403],[null,503]]){
  const {handler}=fixture({bound});const r=await handler(request({purchaseToken:"fixture-token"}));assert.equal(r.status,expected);
 }
});
test("forged account, tier, route, invalid auth and oversize request cannot query provider",async()=>{
 const {handler,calls}=fixture();
 for(const body of [{tier:"pro"},{accountId:account},{purchaseToken:" "},{purchaseToken:"x".repeat(4097)},[],null])
  assert.equal((await handler(request(body))).status,400);
 assert.equal((await handler(request({},""))).status,401);
 assert.equal((await handler(request({purchaseToken:"a".repeat(9000)}))).status,413);
 assert.equal((await handler(new Request("https://fixture.invalid"))).status,405);
 assert.equal(calls.length,0);
});
test("binding read uses hash, exact account/product and never reserves or trusts a failed query",async()=>{
 const queries=[];const store=createAiAccessStore({query:async(sql,args)=>{queries.push([sql,args]);return {rows:[{bound:true}]}}});
 assert.equal(await store.hasBoundAcknowledgedPurchase({accountId:account,purchaseToken:"raw-fixture",productId:"pro"}),true);
 assert.deepEqual(queries,[["select od_billing.has_bound_acknowledged_purchase($1,$2,$3) as bound",
  [createHash("sha256").update("raw-fixture").digest("hex"),account,"pro"]]]);
 const broken=createAiAccessStore({query:async()=>({rows:[]})});
 await assert.rejects(broken.hasBoundAcknowledgedPurchase({accountId:account,purchaseToken:"fixture",productId:"pro"}));
});
test("deployment refuses incomplete flags or invalid cap",()=>{
 for(const env of [{},{OD_BILLING_ENABLED:"true",OD_AI_GATE_ENABLED:"true",OD_AI_LIMITS_APPROVED:"true"},
  {OD_BILLING_ENABLED:"true",OD_AI_GATE_ENABLED:"true",OD_AI_LIMITS_APPROVED:"true",OD_AI_GLOBAL_DAILY_LIMIT:"0"}])
  assert.throws(()=>configureEntitlementStatus({env}),/disabled/);
});
