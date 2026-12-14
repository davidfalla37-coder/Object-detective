import test from 'node:test';import assert from 'node:assert/strict';import {catalogueMatch,webMatch} from '../supabase/functions/lookup-barcode-preview/fallback.mjs';
test('additional catalogue requires exact code, rejects wrong pack and contradictory titles',()=>{
 const item={ean:'5010134923002',title:'Example product',brand:'Example'};
 assert.equal(catalogueMatch({items:[item]},'05010134923002').product.name,'Example product');
 assert.equal(catalogueMatch({items:[{...item,ean:'5010134922500'}]},'5010134923002'),null);
 assert.equal(catalogueMatch({items:[{...item,gtin:'15010134923009'}]},'5010134923002'),null);
 assert.equal(catalogueMatch({items:[item,{...item,title:'Different product'}]},'5010134923002'),null);
 assert.equal(catalogueMatch({items:[{title:'No code'}]},'5010134923002'),null);
});
test('web fallback requires exact code in product URL and matching titles on two hosts',()=>{
 const a={url:'https://retailer.example.com/product/5010134923002',title:'Example Product 75cl'};
 const b={url:'https://retailer.example.org/item/5010134923002',title:'Example Product 75cl'};
 const p=(...web)=>({data:{web}});
 assert.equal(webMatch(p(a,b),'5010134923002').product.name,'Example Product 75cl');
 assert.equal(webMatch(p(a),'5010134923002'),null);
 assert.equal(webMatch(p(a,{...b,title:'Another item'}),'5010134923002'),null);
 assert.equal(webMatch(p(a,{...b,url:'https://retailer.example.org/search?q=5010134923002'}),'5010134923002'),null);
 assert.equal(webMatch(p(a,{...b,url:'https://retailer.example.org/item/5010134922500'}),'5010134923002'),null);
});
