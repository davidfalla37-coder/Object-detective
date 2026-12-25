import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePlaySubscription,verifyPlaySubscription} from './play-subscription-verification.mjs';
const now=Date.parse('2026-12-12T12:00:00Z');
const options={productId:'test-pro',accountId:'opaque-account-fixture',now};
const active={
  subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',
  externalAccountIdentifiers:{obfuscatedExternalAccountId:options.accountId},
  lineItems:[{productId:options.productId,expiryTime:'2027-01-01T00:00:00Z'}],
  acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
};
for(const state of ['ACTIVE','IN_GRACE_PERIOD','CANCELED']){
  test(state+' retains access through valid expiry',()=>assert.equal(evaluatePlaySubscription({...active,subscriptionState:'SUBSCRIPTION_STATE_'+state},options).eligible,true));
}
for(const state of ['PENDING','ON_HOLD','PAUSED','EXPIRED','PENDING_PURCHASE_CANCELED','UNSPECIFIED']){
  test(state+' cannot unlock Pro',()=>assert.equal(evaluatePlaySubscription({...active,subscriptionState:'SUBSCRIPTION_STATE_'+state},options).eligible,false));
}
test('cancelled and expired is denied',()=>assert.equal(evaluatePlaySubscription({...active,subscriptionState:'SUBSCRIPTION_STATE_CANCELED',lineItems:[{productId:options.productId,expiryTime:'2026-12-11T00:00:00Z'}]},options).eligible,false));
test('different product is denied',()=>assert.equal(evaluatePlaySubscription({...active,lineItems:[{productId:'other',expiryTime:'2027-01-01T00:00:00Z'}]},options).eligible,false));
test('incorrect or absent account binding denied',()=>{for(const ids of [{obfuscatedExternalAccountId:'other'},undefined])assert.equal(evaluatePlaySubscription({...active,externalAccountIdentifiers:ids},options).eligible,false)});
test('test purchases excluded from production',()=>assert.equal(evaluatePlaySubscription({...active,testPurchase:{}},options).eligible,false));
test('acknowledgement must be recognized',()=>assert.equal(evaluatePlaySubscription({...active,acknowledgementState:'unknown'},options).eligible,false));
test('valid unacknowledged purchase requires later acknowledgement',()=>assert.equal(evaluatePlaySubscription({...active,acknowledgementState:'ACKNOWLEDGEMENT_STATE_PENDING'},options).needsAcknowledgement,true));
const request={...options,packageName:'com.objectdetective.app',purchaseToken:'fixture-token/with-slash',accessToken:'fixture-oauth'};
test('verification contacts only Google publisher endpoint',async()=>{
  let calls=0;
  const result=await verifyPlaySubscription({...request,fetchImpl:async(url,init)=>{
    calls++;
    assert.equal(url,'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.objectdetective.app/purchases/subscriptionsv2/tokens/fixture-token%2Fwith-slash');
    assert.equal(init.headers.Authorization,'Bearer fixture-oauth');
    assert.equal(init.redirect,'error');
    return {ok:true,json:async()=>active};
  }});
  assert.equal(calls,1);assert.equal(result.eligible,true);
});
test('Google unavailable does not authorize access',async()=>{
  const result=await verifyPlaySubscription({...request,fetchImpl:async()=>{throw Error('fixture outage')}});
  assert.equal(result.eligible,false);assert.equal(result.reason,'verification_unavailable');
});
test('invalid package and absent access token do not call Google',async()=>{
  for(const invalid of [{packageName:'https://example.invalid'},{accessToken:''}]){
    const result=await verifyPlaySubscription({...request,...invalid,fetchImpl:async()=>{throw Error('must not call')}});
    assert.equal(result.reason,'invalid_configuration');
  }
});
test('authoritative linked token is carried only from the verified Google record',async()=>{
  const result=await verifyPlaySubscription({...request,fetchImpl:async()=>({ok:true,json:async()=>({...active,linkedPurchaseToken:'old-token'})})});
  assert.equal(result.eligible,true);assert.equal(result.linkedPurchaseToken,'old-token');
  for(const linkedPurchaseToken of [null,'','  ',{},'x'.repeat(4097),request.purchaseToken]){
    const rejected=await verifyPlaySubscription({...request,fetchImpl:async()=>({ok:true,json:async()=>({...active,linkedPurchaseToken})})});
    assert.equal(rejected.eligible,false);assert.equal(rejected.reason,'invalid_linked_token');
  }
});
