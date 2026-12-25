import test from 'node:test';
import assert from 'node:assert/strict';
import {configureBilling} from './configure-billing.mjs';
test('checkout stays disabled without an explicit trusted server enable flag',()=>{
 const never=()=>{throw Error('must not contact provider or database')};
 for(const env of [undefined,{}, {OD_BILLING_ENABLED:'false'}, {OD_BILLING_ENABLED:'1'}, {OD_BILLING_ENABLED:'TRUE'}]){
   assert.throws(()=>configureBilling({env,db:{query:never},fetchImpl:never}),/Billing disabled/);
 }
});
test('explicit stage enable without trusted credentials fails closed',()=>{
 assert.throws(()=>configureBilling({env:{OD_BILLING_ENABLED:'true'},db:{query(){throw Error('must not query')}},fetchImpl(){throw Error('must not fetch')}}));
});
