import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {evaluatePlaySubscription,verifyPlaySubscription} from './play-subscription-verification.mjs';
const productId='object_detective_pro',accountId='fixture',now=Date.parse('2027-01-01T00:00:00Z');
const cases=[['2099',false],['2027-02-29T12:00:00Z',false],['2027-04-31T12:00:00Z',false],['2027-02-01T24:00:00Z',false],['2027-01-01T00:00:00Z',false],['2028-02-29T00:00:00.123456789Z',true],['2027-01-01T01:00:01+01:00',true]];
for(const basePlanId of ['monthly','annual'])for(const [expiryTime,expected] of cases){
 test(basePlanId+' expiry '+expiryTime,()=>{
  const record={subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',externalAccountIdentifiers:{obfuscatedExternalAccountId:accountId},acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',lineItems:[{productId,offerDetails:{basePlanId},expiryTime}]};
  assert.equal(evaluatePlaySubscription(record,{productId,accountId,now}).eligible,expected);
 });
}
// A malformed future date must never extend a valid entitlement on another line.
for(const state of ['ACTIVE','IN_GRACE_PERIOD','CANCELED'])test(state+' ignores invalid future lines without revoking a valid plan',()=>{
 const valid='2027-02-01T00:00:00Z';
 const lines=[{productId,offerDetails:{basePlanId:'monthly'},expiryTime:valid},{productId,offerDetails:{basePlanId:'annual'},expiryTime:'2099-02-29T00:00:00Z'}];
 const record={subscriptionState:'SUBSCRIPTION_STATE_'+state,externalAccountIdentifiers:{obfuscatedExternalAccountId:accountId},acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',lineItems:lines};
 const result=evaluatePlaySubscription(record,{productId,accountId,now});
 assert.equal(result.eligible,true);assert.equal(result.expiry,'2027-02-01T00:00:00.000Z');
 assert.equal(evaluatePlaySubscription({...record,lineItems:[lines[1]]},{productId,accountId,now}).eligible,false);
});
test('the read-only Google verification wrapper rejects a malformed expiry',async()=>{
 const record={subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',externalAccountIdentifiers:{obfuscatedExternalAccountId:accountId},acknowledgementState:'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',lineItems:[{productId,offerDetails:{basePlanId:'annual'},expiryTime:'2099-04-31T00:00:00Z'}]};
 let requests=0;
 const result=await verifyPlaySubscription({packageName:'com.objectdetective.app',productId,accountId,now,purchaseToken:'fixture',accessToken:'fixture',fetchImpl:async(_url,opts)=>{requests++;assert.equal(opts.method,'GET');return {ok:true,json:async()=>record}}});
 assert.equal(requests,1);assert.equal(result.eligible,false);assert.equal(result.reason,'product_missing_or_expired');
});
for(const p of ['index.html','app/src/main/assets/index.html','app/src/main/assets/index-2.html']){
 const html=fs.readFileSync('editions/ios/'+p,'utf8');
 const source=html.slice(html.indexOf("const check=document.getElementById('od-web-status')"),html.indexOf('document.getElementById("od-continue-free").addEventListener'));
 function screen(enabled,reply){
  const events={},check={hidden:true,addEventListener:(k,f)=>events[k]=f},status={};
  const document={getElementById:id=>id==='od-web-status'?check:status,querySelector:()=>enabled,addEventListener:check.addEventListener};
  vm.runInNewContext(source,{location:{protocol:'https:'},window:document,document,Date:class extends Date{static now(){return now}},fetch:reply,AbortController,setTimeout:()=>1,clearTimeout:()=>{}});
  return {events,check,status,document};
 }
 test(p+' default stays hidden and makes no request',async()=>{
  let calls=0;const s=screen(false,()=>calls++);await s.events.click();assert.equal(s.check.hidden,true);assert.equal(calls,0);
 });
 test(p+' opt-in account status and restore instructions',async()=>{
  for(const [code,tier,match] of [[200,'free',/Free access/],[200,'complimentary',/complimentary/],[403,'pro',/Do not buy again/],[401,'pro',/Sign in/],[503,'pro',/Could not verify/]]){
   const s=screen(true,async()=>({status:code,ok:code===200,json:async()=>({tier,validUntil:'2028-01-01T00:00:00Z'})}));
   await s.events.click();assert.match(s.status.textContent,match);
  }
 });
 test(p+' hidden tab ignores a late reply',async()=>{
  let finish;const s=screen(true,()=>new Promise(r=>finish=r));
  const pending=s.events.click();s.document.hidden=true;s.events.visibilitychange();
  finish({status:200,ok:true,json:async()=>({tier:'pro',validUntil:'2028-01-01T00:00:00Z'})});
  await pending;assert.match(s.status.textContent,/Check account access/);
 });
 for(const [validUntil,expected] of cases)test(p+' expiry '+validUntil,async()=>{
  const s=screen(true,async()=>({status:200,ok:true,json:async()=>({tier:'pro',validUntil})}));
  await s.events.click();assert.match(s.status.textContent,expected?/active Pro/:/Could not verify/);
 });
}
