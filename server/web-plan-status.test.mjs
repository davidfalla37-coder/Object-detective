import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebPlanStatus} from './web-plan-status.mjs';
import {createEntitlementStatusHandler} from './entitlement-status.mjs';
import {playAccountId} from './billing-handler.mjs';
const origin='https://fixture.invalid';
const accountId=playAccountId('person');
const now=()=>100000;
function fixture({grant=false,paid=false,bound=true,expired=false,wrong=false}={}){
 const entitlementStatus=createEntitlementStatusHandler({now,authenticate:async token=>token==='session'?{id:'person'}:null,
 getConfig:async()=>({packageName:'com.objectdetective.app',productId:'object_detective_pro',accessToken:'fixture'}),
 store:{hasLifetimeGrant:async()=>grant,hasBoundAcknowledgedPurchase:async()=>bound},
 verify:async({purchaseToken})=>({eligible:purchaseToken==='paid',needsAcknowledgement:false,expiry:new Date(expired?90000:200000).toISOString()})});
 return createWebPlanStatus({origin,now,entitlementStatus,resolveSession:async cookie=>cookie==='sid=a'?{accountId:wrong?'other':accountId,bearer:'session',expiresAt:145000,purchaseToken:paid?'paid':undefined}:null});
}
function request(extra={},body){return new Request(origin+'/api/plan/status',{method:'POST',headers:{origin,cookie:'sid=a',...extra},body})}
for(const [opts,tier] of [[{},'free'],[{paid:true},'pro'],[{grant:true},'complimentary']]){
 test('web status '+tier+' never sends credentials',async()=>{
 const r=await fixture(opts)(request());assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{tier,validUntil:new Date(145000).toISOString()});
 assert.match(r.headers.get('cache-control'),/no-store/);
 });
}
test('cross account, expired, unbound, logged out, forged tier and origin fail closed',async()=>{
 for(const opt of [{wrong:true},{paid:true,expired:true},{paid:true,bound:false}])assert.notEqual((await fixture(opt)(request())).status,200);
 for(const req of [request({cookie:''}),request({origin:'https://other.invalid'}),request({},'{"tier":"pro"}'),request({authorization:'Bearer user'})])assert.notEqual((await fixture()(req)).status,200);
});
import {evaluatePlaySubscription} from './play-subscription-verification.mjs';
test('only the two registered Object Detective base plans qualify',()=>{
 const productId='object_detective_pro';
 for(const id of ['monthly','annual','other',undefined]){
 const value=evaluatePlaySubscription({externalAccountIdentifiers:{obfuscatedExternalAccountId:accountId},subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',lineItems:[{productId,offerDetails:{basePlanId:id},expiryTime:new Date(200000).toISOString()}]},{accountId,productId,now:now()});
 assert.equal(value.eligible,id==='monthly'||id==='annual');
 }
});
