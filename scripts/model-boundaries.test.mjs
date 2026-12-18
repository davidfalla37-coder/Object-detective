import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupCatalogue,withIndexedCatalogue} from '../supabase/functions/_shared/product-catalogue.mjs';
const buds={brand:'Samsung',object:'wireless earbuds'};
const label=text=>[{photoIndex:0,text}];
test('printed model punctuation preserves number labels without accepting negations',()=>{
 for(const text of ['Samsung Model No. SM-R630','Samsung Model No: SM-R630','Samsung SM‑R630','Samsung SM-R630.','Samsung SMR630','Samsung SM R630'])
  assert.equal(lookupCatalogue(buds,label(text))?.modelVerification?.code,'SM-R630',text);
 for(const text of ['no Samsung SM-R630','Samsung no model SM-R630','Samsung replacement SM-R630','Samsung Model No. unclear SM-R630'])
  assert.equal(lookupCatalogue(buds,label(text)),null,text);
});
test('longer part numbers cannot certify a shorter model in either lookup path',async()=>{
 for(const code of ['SM-R630/XYZ','SM-R630-EU','SM-R630.1','SM-R630_A','ABC-SM-R630','SM-R630--XY','SM-R630–2','SM-R6300']){
  const input=label('Samsung '+code);
  assert.equal(lookupCatalogue(buds,input),null,code);
  const indexed=await withIndexedCatalogue(buds,input,{url:'https://example.invalid',key:'mock',fetcher:async()=>Response.json([])});
  assert.equal(indexed.catalogue_match,null,code);
 }
});
