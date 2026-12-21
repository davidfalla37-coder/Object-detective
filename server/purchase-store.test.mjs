import test from "node:test";
import assert from "node:assert/strict";
import {createPurchaseStore} from "./purchase-store.mjs";
test("only a hashed token reaches parameterized database calls",async()=>{
 const calls=[];const store=createPurchaseStore({query:async(sql,values)=>{calls.push({sql,values});return {rows:[{ok:true}]}}});
 const data={accountId:"opaque-account",purchaseToken:"secret-token",productId:"pro",expiry:"2027-01-01T00:00:00Z",acknowledged:false};
 assert.equal(await store.bindVerifiedPurchase(data),true);assert.equal(await store.markAcknowledged(data),true);assert.equal(await store.revokePurchase(data),true);
 for(const call of calls){assert.match(call.values[0],/^[a-f0-9]{64}$/);assert.equal(call.values[0],calls[0].values[0]);assert.ok(!JSON.stringify(call).includes("secret-token"));assert.match(call.sql,/\$1/)}
});
test("database rejection never becomes successful entitlement",async()=>{const store=createPurchaseStore({query:async()=>({rows:[{ok:false}]})});assert.equal(await store.markAcknowledged({accountId:"other",purchaseToken:"secret-token"}),false)});
test("replacement atomically binds new and retires old token without storing raw tokens",async()=>{
 const calls=[];const store=createPurchaseStore({query:async(sql,values)=>{calls.push({sql,values});return {rows:[{ok:true}]}}});
 const data={accountId:"opaque-account",purchaseToken:"new-secret-token",linkedPurchaseToken:"old-secret-token",productId:"pro",expiry:"2027-01-01T00:00:00Z",acknowledged:false};
 assert.equal(await store.bindVerifiedPurchase(data),true);
 assert.equal(calls.length,1);assert.match(calls[0].sql,/bind_purchase_with_linked\(\$1,\$2,\$3,\$4,\$5,\$6\)/);
 assert.match(calls[0].values[0],/^[0-9a-f]{64}$/);assert.match(calls[0].values[5],/^[0-9a-f]{64}$/);assert.notEqual(calls[0].values[5],calls[0].values[0]);assert.doesNotMatch(JSON.stringify(calls),/secret-token/);
 for(const bad of [data.purchaseToken,null,"",{}])assert.equal(await store.bindVerifiedPurchase({...data,linkedPurchaseToken:bad}),false);
 assert.equal(calls.length,1);
});
