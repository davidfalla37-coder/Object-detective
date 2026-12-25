import test from "node:test";
import assert from "node:assert/strict";
import {completeSubscriptionPurchase as complete} from "./complete-play-subscription.mjs";
const now=Date.parse("2026-12-12T00:00:00Z");
const config={packageName:"com.objectdetective.app",productId:"fixture-pro",accessToken:"fixture-secret"};
const record={subscriptionState:"SUBSCRIPTION_STATE_ACTIVE",externalAccountIdentifiers:{obfuscatedExternalAccountId:"fixture-user"},lineItems:[{productId:config.productId,expiryTime:"2027-01-01T00:00:00Z"}],acknowledgementState:"ACKNOWLEDGEMENT_STATE_PENDING"};
function fixture(overrides={}){
 const order=[];
 const args={now,config,accountId:"fixture-user",purchaseToken:"fixture-token",store:{bindVerifiedPurchase:async()=>{order.push("persist");return true},markAcknowledged:async()=>{order.push("mark");return true}},fetchImpl:async(url,init)=>{if(init.method==="GET"){order.push("verify");return {ok:true,json:async()=>record}}order.push("ack");assert.match(url,/fixture-pro\/tokens\/fixture-token:acknowledge$/);return {ok:true}},...overrides};
 return {args,order};
}
test("verify then bind then acknowledge then grant",async()=>{const {args,order}=fixture();assert.equal((await complete(args)).entitled,true);assert.deepEqual(order,["verify","persist","ack","mark"])});
test("failed token binding prevents acknowledgement",async()=>{const {args,order}=fixture();args.store.bindVerifiedPurchase=async()=>false;assert.equal((await complete(args)).entitled,false);assert.deepEqual(order,["verify"])});
test("pending or mismatched purchase is never granted",async()=>{const {args,order}=fixture({accountId:"another"});assert.equal((await complete(args)).entitled,false);assert.deepEqual(order,["verify"])});
test("acknowledgement outage cannot silently grant access",async()=>{const {args,order}=fixture();const original=args.fetchImpl;args.fetchImpl=async(url,init)=>init.method==="POST"?{ok:false}:original(url,init);assert.equal((await complete(args)).reason,"acknowledgement_pending");assert.deepEqual(order,["verify","persist"])});
test("already acknowledged purchase restores without another acknowledgement",async()=>{const {args,order}=fixture();args.fetchImpl=async()=>({ok:true,json:async()=>({...record,acknowledgementState:"ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"})});assert.equal((await complete(args)).entitled,true);assert.deepEqual(order,["persist","mark"])});
test("missing configuration or storage fails closed",async()=>{assert.equal((await complete({})).entitled,false)});
test("linked replacement must persist atomically before acknowledgement",async()=>{
 const {args,order}=fixture();
 const original=args.fetchImpl;
 args.fetchImpl=async(url,init)=>init.method==="GET"?(order.push("verify"),{ok:true,json:async()=>({...record,linkedPurchaseToken:"verified-old-token"})}):original(url,init);
 args.linkedPurchaseToken="untrusted-client-input";
 args.store.bindVerifiedPurchase=async(data)=>{assert.equal(data.linkedPurchaseToken,"verified-old-token");order.push("persist");return true};
 assert.equal((await complete(args)).entitled,true);assert.deepEqual(order,["verify","persist","ack","mark"]);
 order.length=0;args.store.bindVerifiedPurchase=async()=>false;
 assert.equal((await complete(args)).reason,"purchase_not_bound");assert.deepEqual(order,["verify"]);
});
test("client-supplied linked token is ignored when Google supplies none",async()=>{
 const {args}=fixture();args.linkedPurchaseToken="untrusted-client-input";
 args.store.bindVerifiedPurchase=async(data)=>{assert.equal(data.linkedPurchaseToken,undefined);return true};
 assert.equal((await complete(args)).entitled,true);
});
