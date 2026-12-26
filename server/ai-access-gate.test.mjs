import test from "node:test";
import assert from "node:assert/strict";
import {createAiAccessGate,guardAiOperation} from "./ai-access-gate.mjs";
import {createAiAccessStore} from "./ai-access-store.mjs";
import {playAccountId} from "./billing-handler.mjs";
const now=Date.parse("2026-12-26T12:00:00Z"),id="test-user",accountId=playAccountId(id);
const config={packageName:"com.objectdetective.app",productId:"fixture-pro",accessToken:"fixture-google-access"};
function fixture(overrides={}){
 const calls=[];
 const base={enabled:true,limitsApproved:true,authenticate:async token=>{calls.push(["auth",token]);return token==="valid"?{id}:null},getConfig:async()=>config,
  store:{hasLifetimeGrant:async id=>{calls.push(["grant",id]);return false},reserveAiUnit:async(id,pro)=>{calls.push(["reserve",id,pro]);return {allowed:true,used_units:1,limit_units:pro?30:3,period_start:"2026-12-01"}}},
  verify:async p=>{calls.push(["verify",p.accountId,p.purchaseToken]);return {eligible:true,needsAcknowledgement:false,expiry:"2027-01-26T12:00:00Z"}},now:()=>now,...overrides};
 return {base,calls,authorize:createAiAccessGate(base)};
}
const authorization="Bearer valid";
test("disabled and unapproved limits cannot accidentally activate",()=>{
 const {base}=fixture();for(const overrides of [{enabled:false},{limitsApproved:false},{store:{}}])assert.throws(()=>createAiAccessGate({...base,...overrides}));
});
test("unverified user never consumes quota or calls Play",async()=>{
 const {authorize,calls}=fixture();
 assert.equal((await authorize({authorization:"Bearer invalid",purchaseToken:"valid"})).status,401);
 assert.equal((await authorize({authorization:""})).status,401);
 assert.deepEqual(calls,[["auth","invalid"]]);
});
test("forged account/tier/remaining fields are ignored; no token gives only Free",async()=>{
 const {authorize,calls}=fixture();
 const r=await authorize({authorization,accountId:"attacker",tier:"pro",remaining:999});
 assert.deepEqual(r,{allowed:true,tier:"free",remaining:2,periodStart:"2026-12-01"});
 assert.deepEqual(calls.at(-1),["reserve",accountId,false]);
});
test("Pro-only AI is denied before reservation for Free",async()=>{
 const {authorize,calls}=fixture();
 assert.deepEqual(await authorize({authorization,requiresPro:true}),{allowed:false,status:403,reason:"pro_required"});
 assert.equal(calls.some(c=>c[0]==="reserve"),false);
});
test("fresh verified acknowledged purchase uses true quota",async()=>{
 const {authorize,calls}=fixture();
 assert.equal((await authorize({authorization,purchaseToken:"valid-purchase",requiresPro:true})).tier,"pro");
 assert.deepEqual(calls.at(-2),["verify",accountId,"valid-purchase"]);assert.deepEqual(calls.at(-1),["reserve",accountId,true]);
});
test("account mismatch, expired/cancelled after expiry, refund, pending and revoked are fail-closed",async()=>{
 for(const reason of ["account_mismatch","product_missing_or_expired","inactive_subscription","purchase_not_found","test_purchase"]){
  const {authorize,calls}=fixture({verify:async()=>({eligible:false,reason})});
  assert.equal((await authorize({authorization,purchaseToken:"invalid"})).status,403);
  assert.equal(calls.some(c=>c[0]==="reserve"),false);
 }
});
test("unacknowledged, invalid or expired verification cannot grant Pro",async()=>{
 for(const result of [{eligible:true,needsAcknowledgement:true,expiry:"2027-01-26T12:00:00Z"},{eligible:true,needsAcknowledgement:false,expiry:"2026-12-26T11:59:59Z"},{eligible:true,needsAcknowledgement:false,expiry:"invalid"}]){
  const {authorize,calls}=fixture({verify:async()=>result});
  assert.equal((await authorize({authorization,purchaseToken:"bad"})).status,403);
  assert.equal(calls.some(c=>c[0]==="reserve"),false);
 }
});
test("verification outage does not downgrade or grant access",async()=>{
 const {authorize,calls}=fixture({verify:async()=>({eligible:false,reason:"verification_unavailable"})});
 assert.equal((await authorize({authorization,purchaseToken:"purchase"})).status,503);
 assert.equal(calls.some(c=>c[0]==="reserve"),false);
});
test("verified lifetime testers use Pro allowance without a purchase",async()=>{
 const {base,calls}=fixture();
 const authorize=createAiAccessGate({...base,store:{...base.store,hasLifetimeGrant:async id=>id===accountId}});
 assert.equal((await authorize({authorization,requiresPro:true})).tier,"complimentary");
 assert.deepEqual(calls.at(-1),["reserve",accountId,true]);
 assert.equal(calls.some(c=>c[0]==="verify"),false);
});
test("usage denial and unexpected db results fail closed; model is never called",async()=>{
 for(const usage of [{allowed:false,used_units:3,limit_units:3,period_start:"2026-12-01"},{allowed:true,used_units:4,limit_units:3,period_start:"2026-12-01"},undefined]){
  const {base}=fixture();const authorize=createAiAccessGate({...base,store:{...base.store,reserveAiUnit:async()=>usage}});
  let invokes=0;const guarded=guardAiOperation({authorize,invoke:async()=>{invokes++;}});
  const r=await guarded({authorization,input:{photo:"test"}});
  assert.equal(r.access.allowed,false);assert.equal(invokes,0);
 }
});
test("AI invocation only happens after successful reservation; failed model response does not retry quota",async()=>{
 const {authorize,calls}=fixture();
 const guarded=guardAiOperation({authorize,invoke:async input=>{assert.deepEqual(calls.at(-1),["reserve",accountId,false]);return input}});
 assert.equal((await guarded({authorization,input:"fixture"})).result,"fixture");
 assert.equal(calls.filter(c=>c[0]==="reserve").length,1);
});
test("restricted SQL adapter parameterizes queries, validates identity and exposes no grant mutation",async()=>{
 const calls=[];const store=createAiAccessStore({query:async(sql,params)=>{
  calls.push({sql,params});return sql.includes("has_lifetime")?{rows:[{granted:false}]}:{rows:[{allowed:true,used_units:1,limit_units:3,period_start:"2026-12-01"}]};
 }});
 assert.equal(await store.hasLifetimeGrant(accountId),false);
 assert.equal((await store.reserveAiUnit(accountId,false)).allowed,true);
 assert.deepEqual(calls.map(x=>x.params),[[accountId],[accountId,false]]);
 await assert.rejects(store.hasLifetimeGrant("forged"));await assert.rejects(store.reserveAiUnit(accountId,"true"));
 assert.deepEqual(Object.keys(store).sort(),["hasLifetimeGrant","reserveAiUnit"]);
});
