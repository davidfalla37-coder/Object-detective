import test from 'node:test';import assert from 'node:assert/strict';import {priceRecord,exactImage,recordedPrice} from '../supabase/functions/lookup-barcode-preview/extras.mjs';
const code='5010134923002',now=new Date('2026-12-14T00:00:00Z'),row={id:1,product_code:code,type:'PRODUCT',price_per:'UNIT',price_is_discounted:false,currency:'GBP',date:'2026-11-22',price:'8.47'};
test('price accepts exact code only and preserves currency and observation date',()=>{
 const result=priceRecord({items:[row]},'05010134923002',now);assert.equal(result.amount,8.47);assert.equal(result.currency,'GBP');assert.equal(result.observedDate,'2026-11-22');
 for(const bad of [{product_code:'5010134922500'},{price_per:'KILOGRAM'},{price_is_discounted:true},{price:-1},{price:'0'},{date:'2027-01-01'},{currency:'£'},{id:0}])assert.equal(priceRecord({items:[{...row,...bad}]},code,now),null);
 assert.equal(priceRecord({items:[]},code,now),null);
});
test('images require exact barcode and allowed HTTPS host',()=>{
 const p={code,image_front_url:'https://images.openfoodfacts.org/images/products/example.jpg'};
 assert.ok(exactImage({product:p},code));
 assert.equal(exactImage({product:{...p,code:'5010134922500'}},code),null);
 assert.equal(exactImage({product:{...p,image_front_url:'https://images.openfoodfacts.org.evil.com/a.jpg'}},code),null);
});
test('recorded price is dated and code-specific',()=>{assert.equal(recordedPrice(code).observedDate,'2026-11-22');assert.equal(recordedPrice('9311220004343'),null);});
