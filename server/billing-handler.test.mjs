import test from "node:test";
import assert from "node:assert/strict";
import {createBillingHandler,playAccountId} from "./billing-handler.mjs";
const config={packageName:"com.objectdetective.app",productId:"fixture-pro",accessToken:"fixture-google-token"};
const user={id:"verified-user"};
function fixture(overrides={}){
 const calls=[];
 const handler=createBillingHandler({hasLifetimeGrant:async()=>false,authenticate:async token=>token==="valid"?user:null,getConfig:async()=>config,store:{bindVerifiedPurchase:async p=>{calls.push(p);return true},markAcknowledged:async()=>true},fetchImpl:async()=>({ok:true,json:async()=>({subscriptionState:"SUBSCRIPTION_STATE_ACTIVE",externalAccountIdentifiers:{obfuscatedExternalAccountId:playAccountId(user.id)},lineItems:[{productId:config.productId,expiryTime:new Date(Date.now()+86400000).toISOString()}],acknowledgementState:"ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"})}),...overrides});
 const request=(body,token="valid")=>handler(new Request("https://example.invalid/billing",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)}));
 return {request,calls};
}
test("configuration derives opaque ID from verified account and never reveals credentials",async()=>{const {request}=fixture();const r=await request({action:"configuration",accountId:"forged",productId:"other"});assert.equal(r.status,200);assert.deepEqual(await r.json(),{accountId:playAccountId(user.id),productId:config.productId,checkoutReady:false})});
test("unauthenticated requests cannot reach configuration or storage",async()=>{const {request,calls}=fixture({getConfig:async()=>{throw Error("must not call")}});assert.equal((await request({action:"verify",purchaseToken:"token"},"invalid")).status,401);assert.equal(calls.length,0)});
test("verified purchase uses server identity and product rather than client claims",async()=>{const {request,calls}=fixture();const r=await request({action:"verify",purchaseToken:"token",accountId:"forged",productId:"other",allowTest:true});assert.equal(r.status,200);assert.equal((await r.json()).entitled,true);assert.equal(calls[0].accountId,playAccountId(user.id));assert.equal(calls[0].productId,config.productId)});
test("oversized request is refused before payment verification",async()=>{const {request,calls}=fixture();assert.equal((await request({action:"verify",purchaseToken:"x".repeat(9000)})).status,413);assert.equal(calls.length,0)});
test("missing Play configuration prevents use",async()=>{const {request}=fixture({getConfig:async()=>({})});assert.equal((await request({action:"configuration"})).status,503)});

test("checkout readiness cannot be asserted by the client; only the trusted configuration enables new purchase",async()=>{
 const paused=fixture(),active=fixture({checkoutReady:true});
 assert.equal((await (await paused.request({action:"configuration",checkoutReady:true})).json()).checkoutReady,false);
 assert.equal((await (await active.request({action:"configuration",checkoutReady:false})).json()).checkoutReady,true);
 // Existing purchases must still be restorable when new purchasing is paused.
 const result=await paused.request({action:"verify",purchaseToken:"existing"});
 assert.equal(result.status,200);assert.equal((await result.json()).entitled,true);
});

test("Lifetime accounts never enter paid checkout or call Google",async()=>{
 let hits=0;
 const {request}=fixture({checkoutReady:true,hasLifetimeGrant:async id=>id===playAccountId(user.id),getConfig:async()=>{hits++;return config}});
 const r=await request({action:"configuration",accountId:"other",complimentary:false});
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{accountId:playAccountId(user.id),productId:"object_detective_pro",checkoutReady:false,complimentary:true});
 assert.equal(hits,0);
});
test("A missing or inconclusive grant lookup never enables purchases",async()=>{
 for(const hasLifetimeGrant of [undefined,async()=>null,async()=>"false",async()=>{throw Error()}]){
  const {request}=fixture({checkoutReady:true,hasLifetimeGrant});
  assert.equal((await request({action:"configuration"})).status,503);
 }
});
